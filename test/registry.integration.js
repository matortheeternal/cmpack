import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { zipSync } from 'fflate';
import requestAccess from '../src/requestAccess.js';
import publish from '../src/publish.js';
import publishIndividually from '../src/publishIndividually.js';
import { fixtures } from './helpers.js';
import { loadPublishingKey } from '../src/registry/publishingKey.js';
import { sha256 } from '../src/registry/signRequest.js';
import { workspace, confirmApplications } from './helpers.js';

const source = path.resolve(process.env.CM_REGISTRY_SOURCE ?? '../cm-registry');
const { createApp, Database, FileStorage } = await import(
    pathToFileURL(path.join(source, 'src/index.js'))
);

test('cmpack integrates with the actual cm-registry approval, publication, ownership and revocation endpoints', async t => {
    confirmApplications(t);
    const directory = workspace(t);
    const db = new Database();
    t.after(() => db.close());
    const token = 'integration-administrator-token-32-characters';
    const app = createApp({
        db,
        storage: new FileStorage(path.join(directory, 'artifacts')),
        adminToken: token,
        allowLocalHTTP: true
    });
    const origin = 'https://localhost';
    const settings = { registry: origin, keyDir: path.join(directory, 'keys') };
    t.mock.method(globalThis, 'fetch', request => app.fetch(request));
    const admin = async (route, body) => {
        const response = await app.fetch(
            new Request(origin + '/v1/admin/' + route, {
                method: 'POST',
                headers: {
                    authorization: 'Bearer ' + token,
                    'content-type': 'application/json'
                },
                body: JSON.stringify(body)
            })
        );
        assert.equal(response.status, 200, await response.clone().text());
        return response.json();
    };
    const application = await requestAccess({
        ...settings,
        name: 'Integration author',
        email: 'author@example.org',
        description: 'Games and card templates'
    });
    assert.equal((await requestAccess({ ...settings, name: 'Author', description: 'Game extensions', email: '' })).state, 'pending');
    const filename = path.join(directory, 'extension.cmpkg');
    const bytes = zipSync({
        'games/demo/game.json': new TextEncoder().encode(
            JSON.stringify({ id: 'demo', version: '0.1' })
        ),
        'games/demo/main.js': new TextEncoder().encode('export default {};')
    });
    fs.writeFileSync(filename, bytes);
    await assert.rejects(() => publish(filename, settings), /access_pending/);
    const { publisherId } = await admin(
        'access-requests/' + application.id + '/approve',
        {}
    );
    assert.equal((await requestAccess({ ...settings, name: 'Author', description: 'Game extensions', email: '' })).state, 'approved');
    const submission = await publish(filename, settings);
    assert.equal(submission.state, 'pending_review');
    assert.equal(
        (await app.request(origin + '/v1/packages/' + submission.id)).status,
        404
    );
    await admin('submissions/' + submission.id + '/approve', {
        reviewedHash: sha256(bytes)
    });
    const downloaded = await app.request(origin + '/v1/packages/' + submission.id);
    assert.equal(downloaded.status, 200);
    assert.equal(sha256(Buffer.from(await downloaded.arrayBuffer())), sha256(bytes));
    assert.equal((await publish(filename, settings)).state, 'approved');
    await assert.rejects(
        () => publish(filename, { ...settings, idempotencyKey: 'duplicate-release' }),
        /duplicate_version/
    );

    const bulk = await publishIndividually([path.join(fixtures, 'bundle')], {
        ...settings, output: path.join(directory, 'packages')
    });
    assert.deepEqual(bulk, { submitted: 4, released: 0 });
    // Bulk packages remain private until the administrator approves each one.
    assert.equal((await app.request(origin + '/v1/extensions/sample-game/versions/1.2.3')).status, 404);

    const other = { registry: origin, keyDir: path.join(directory, 'other') };
    const otherApplication = await requestAccess({
        ...other,
        name: 'Other author',
        description: 'Games',
        email: ''
    });
    await admin('access-requests/' + otherApplication.id + '/approve', {});
    await assert.rejects(() => publish(filename, other), /ownership/);
    await admin('publishers/' + publisherId, { state: 'suspended' });
    await assert.rejects(() => publish(filename, settings), /publisher_suspended/);
    await admin('publishers/' + publisherId, { state: 'active' });
    const key = await loadPublishingKey(settings.keyDir);
    await admin('keys/' + key.fingerprint + '/revoke', {});
    await assert.rejects(() => publish(filename, settings), /key_revoked/);
});
