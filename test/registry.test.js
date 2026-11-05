import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { zipSync } from 'fflate';
import { verifySignature, webcrypto } from 'http-message-sig';
import RegistryClient, { createRegistryClient } from '../src/registry/RegistryClient.js';
import { loadPublishingKey } from '../src/registry/publishingKey.js';
import inspectPackage, { maxPackageSize } from '../src/registry/inspectPackage.js';
import requestAccess from '../src/requestAccess.js';
import publish from '../src/publish.js';
import { workspace, setEnvironment, root, confirmApplications } from './helpers.js';

const origin = 'https://registry.example';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
function archive(
    metadata = { id: 'demo', version: '0.1' },
    extra = {},
    root = 'games/demo'
) {
    return zipSync({
        [`${root}/game.json`]: new TextEncoder().encode(JSON.stringify(metadata)),
        [`${root}/main.js`]: new TextEncoder().encode('export default {};'),
        ...extra
    });
}
function file(t, bytes = archive()) {
    const directory = workspace(t);
    const filename = path.join(directory, 'extension.cmpkg');
    fs.writeFileSync(filename, bytes);
    return filename;
}
function options(t) {
    return { registry: origin, keyDir: path.join(workspace(t), 'keys') };
}
function quiet(t) {
    t.mock.method(console, 'log', () => {});
}
function responder(t, handler) {
    return t.mock.method(globalThis, 'fetch', async (request, init) => {
        assert.equal(request.redirect, 'error');
        assert.ok(init.signal instanceof AbortSignal);
        return handler(request);
    });
}
async function verify(request, publicKey) {
    const bytes = Buffer.from(publicKey, 'base64');
    const key = await crypto.subtle.importKey('raw', bytes, 'Ed25519', false, ['verify']);
    const verified = await verifySignature(request, {
        label: 'sig1',
        policy: {
            algorithms: ['ed25519'],
            requiredComponents: [
                '@method',
                '@target-uri',
                'content-digest',
                'content-type',
                'idempotency-key'
            ],
            requiredParameters: ['created', 'expires', 'nonce', 'keyid', 'alg'],
            maxAge: 300
        },
        resolveVerifier: () => webcrypto.verifier(key)
    });
    assert.equal(verified.parameters.keyid, digest(bytes));
    const body = Buffer.from(await request.clone().arrayBuffer());
    assert.equal(
        request.headers.get('content-digest'),
        `sha-256=:${createHash('sha256').update(body).digest('base64')}:`
    );
    return verified;
}

test('proof-backed application, status polling, and publishing share the protected key', async t => {
    confirmApplications(t);
    quiet(t);
    const settings = options(t);
    const requests = [];
    let publicKey;
    responder(t, async request => {
        requests.push(request.clone());
        const url = new URL(request.url);
        if (url.pathname === '/v1/access-requests') {
            const body = await request.clone().json();
            publicKey = body.publicKey;
            assert.deepEqual(Object.keys(body).sort(), [
                'description',
                'displayName',
                'publicKey'
            ]);
            assert.equal(body.displayName, 'Author');
            await verify(request, publicKey);
            return Response.json(
                { id: 'application-id', state: requests.length === 1 ? 'pending' : 'approved', notes: requests.length === 1 ? null : 'Welcome' },
                { status: 201 }
            );
        }
        await verify(request, publicKey);
        if (url.pathname === '/v1/submissions') {
            const body = await request.clone().json();
            assert.equal(body.version, '0.1.0');
            assert.equal(body.extensionId, 'demo');
            return Response.json(
                {
                    id: 'submission-id',
                    state: 'awaiting_upload',
                    uploadPath: '/v1/submissions/submission-id/artifact'
                },
                { status: 201 }
            );
        }
        if (request.method === 'PUT') return Response.json({ uploaded: true });
        return Response.json({ id: 'submission-id', state: 'pending_review' });
    });
    const application = await requestAccess({
        ...settings,
        name: ' Author ',
        description: 'Game extensions',
        email: ''
    });
    assert.equal(application.state, 'pending');
    assert.equal((await requestAccess({ ...settings, name: 'Author', description: 'Game extensions', email: '' })).state, 'approved');
    const filename = file(t);
    assert.equal((await publish(filename, settings)).state, 'pending_review');
    const key = await loadPublishingKey(settings.keyDir);
    assert.equal(key.publicKey, publicKey);
    assert.equal(fs.statSync(settings.keyDir).mode & 0o777, 0o700);
    assert.equal(fs.statSync(key.path).mode & 0o777, 0o600);
    const nonces = requests.map(
        r => r.headers.get('signature-input').match(/;nonce="([^"]+)"/)[1]
    );
    assert.equal(new Set(nonces).size, requests.length);
    assert.equal(
        digest(Buffer.from(await requests.find(r => r.method === 'PUT').arrayBuffer())),
        digest(fs.readFileSync(filename))
    );
    assert.match(
        requests
            .find(r => new URL(r.url).pathname === '/v1/submissions')
            .headers.get('idempotency-key'),
        /^publish-[a-f0-9]{64}$/
    );
});

function promptApplication(options, input = '') {
    return spawnSync(process.execPath, [
        path.join(root, 'test/fixtures/applicationPrompt.js'),
        JSON.stringify(options)
    ], { input, encoding: 'utf8', timeout: 10000 });
}

function promptedDetails(result) {
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout.split('RESULT:')[1]);
}

test('prompt validates fields, prints details and requires explicit confirmation', () => {
    const result = promptApplication({},
        '\nAuthor\nbad-email\n\n\nGame extensions\nmaybe\n\nyEs\n');
    assert.deepEqual(promptedDetails(result), {
        displayName: 'Author', description: 'Game extensions'
    });
    assert.match(result.stdout, /display name.*Display name:/s);
    assert.match(result.stdout, /valid contact email.*Contact email/s);
    assert.match(result.stdout, /description.*Describe the extensions/s);
    assert.match(result.stdout,
        /Name: Author.*Email: \(not provided\).*Description: Game extensions.*correct/s);
    assert.match(result.stdout, /Enter yes or no/);
});

test('declining discards supplied fields and collects a new application', () => {
    const result = promptApplication({ name: 'Old', email: 'old@example.org',
        description: 'Old plans' }, 'NO\nNew\nnew@example.org\nNew plans\ny\n');
    assert.deepEqual(promptedDetails(result), {
        displayName: 'New', email: 'new@example.org', description: 'New plans'
    });
    assert.match(result.stdout, /Name: Old.*details again.*Name: New/s);
    const blankEmail = promptApplication({}, 'A\na@example.org\nD\nn\nB\n\nE\nyes\n');
    assert.deepEqual(promptedDetails(blankEmail), { displayName: 'B', description: 'E' });
});

test('EOF while collecting or confirming cancels without returning an application', () => {
    for (const input of ['', 'A\n\nD\n', 'A\n\nD\nno\n']) {
        const result = promptApplication({}, input);
        assert.equal(result.status, 1);
        assert.match(result.stderr, /cancelled/);
        assert.doesNotMatch(result.stdout, /RESULT:/);
    }
});

test('supplied fields are validated and always require confirmation', () => {
    for (const [options, error] of [
        [{ name: ' ' }, /display name/],
        [{ name: 'A', email: 'bad', description: 'D' }, /valid contact email/],
        [{ name: 'A', email: '', description: '' }, /description/]
    ]) {
        const result = promptApplication(options);
        assert.equal(result.status, 1);
        assert.match(result.stderr, error);
    }
    const options = { name: ' A ', email: 'a@example.org', description: 'D' };
    const result = promptApplication(options, 'yes\n');
    assert.deepEqual(promptedDetails(result), {
        displayName: 'A', email: 'a@example.org', description: 'D'
    });
    assert.match(result.stdout, /correct\?/);
    const cancelled = promptApplication(options);
    assert.equal(cancelled.status, 1);
    assert.match(cancelled.stderr, /cancelled/);
});

test('registry errors are actionable and malformed/network responses fail without publishing success', async t => {
    const key = await loadPublishingKey(options(t).keyDir);
    for (const value of [
        'http://example.org',
        'ftp://localhost',
        'https://example.org/path',
        'https://u:p@example.org',
        'https://example.org?x=1',
        'https://example.org#hash'
    ])
        assert.throws(() => new RegistryClient(value, key), /HTTPS|origin/);
    const local = new RegistryClient('http://localhost:8787', key);
    assert.equal(local.origin, 'http://localhost:8787');
    const client = new RegistryClient(origin, key, async () =>
        Response.json({ error: { code: 'access_pending' } }, { status: 403 })
    );
    await assert.rejects(
        () => client.request('/v1/submissions'),
        /awaiting administrator approval/
    );
    client.fetch = async () =>
        Response.json(
            { error: { code: 'custom', message: 'Specific problem' } },
            { status: 409 }
        );
    await assert.rejects(
        () => client.request('/v1/submissions'),
        /custom: Specific problem/
    );
    client.fetch = async () => Response.json({}, { status: 500 });
    await assert.rejects(
        () => client.request('/v1/submissions'),
        /registry_error: Registry request failed/
    );
    client.fetch = async () => new Response('not JSON', { status: 502 });
    await assert.rejects(() => client.request('/v1/submissions'), /invalid JSON.*502/);
    client.fetch = async () => {
        throw new Error('offline');
    };
    await assert.rejects(
        () => client.request('/v1/submissions'),
        /Could not reach.*preserved/
    );
});

test('publishing resumes interrupted uploads, recognizes previous review/publication, and keeps explicit retry identity', async t => {
    quiet(t);
    const settings = options(t);
    const filename = file(t);
    let state = 'awaiting_upload';
    let failUpload = true;
    const retryKeys = [];
    responder(t, async request => {
        if (new URL(request.url).pathname === '/v1/submissions') {
            retryKeys.push(request.headers.get('idempotency-key'));
            return Response.json({
                id: 'slot',
                state,
                uploadPath: '/v1/submissions/slot/artifact'
            });
        }
        if (failUpload)
            return Response.json({ error: { code: 'upload_expired' } }, { status: 410 });
        return Response.json({ id: 'slot', state: 'pending_review' });
    });
    await assert.rejects(
        () => publish(filename, settings),
        /Submission slot:.*upload slot expired.*retry/s
    );
    failUpload = false;
    assert.equal((await publish(filename, settings)).state, 'pending_review');
    assert.equal(retryKeys[0], retryKeys[1]);
    for (const reviewed of ['pending_review', 'approved']) {
        state = reviewed;
        assert.equal((await publish(filename, settings)).state, reviewed);
    }
    state = 'rejected';
    await assert.rejects(
        () => publish(filename, { ...settings, idempotencyKey: 'replacement-slot' }),
        /Submission is rejected/
    );
    assert.equal(retryKeys.at(-1), 'replacement-slot');
    responder(t, () =>
        Response.json({
            id: 'slot',
            state: 'awaiting_upload',
            uploadPath: 'https://attacker.example/upload'
        })
    );
    await assert.rejects(() => publish(filename, settings), /invalid upload path/);
    await assert.rejects(() => publish('/missing-package', settings), /ENOENT/);
    const huge = file(t, Buffer.alloc(1));
    fs.truncateSync(huge, maxPackageSize + 1);
    await assert.rejects(() => publish(huge, settings), /exceeds 300 MiB/);
});

test('package metadata matches registry IDs, types and legacy semver; malformed and bundled inputs fail locally', () => {
    assert.deepEqual(inspectPackage(archive()), {
        extensionId: 'demo',
        type: 'game',
        version: '0.1.0'
    });
    const template = zipSync({
        'magic/templates/author/frame/template.json': new TextEncoder().encode(
            JSON.stringify({
                id: 'author/frame',
                gameId: 'magic',
                version: '1.0.0-beta.1'
            })
        )
    });
    assert.deepEqual(inspectPackage(template), {
        extensionId: 'author/frame',
        type: 'template',
        version: '1.0.0-beta.1'
    });
    for (const bytes of [Buffer.alloc(0), { length: maxPackageSize + 1 }])
        assert.throws(() => inspectPackage(bytes), /between/);
    for (const metadata of [
        null,
        { id: '../demo', version: '1.0.0' },
        { id: 'demo', gameId: '../bad', version: '1.0.0' },
        { id: 'demo', version: 1 },
        { id: 'demo', version: 'v1.0.0' },
        { id: 'demo', version: 'bad' }
    ])
        assert.throws(() => inspectPackage(archive(metadata)), /Manifest/);
    assert.throws(
        () => inspectPackage(archive(undefined, { 'elsewhere/file': new Uint8Array() })),
        /canonical/
    );
    assert.throws(
        () => inspectPackage(archive(undefined, {}, 'wrong/root')),
        /canonical/
    );
    assert.throws(
        () => inspectPackage(zipSync({ 'plain.txt': new Uint8Array() })),
        /exactly one/
    );
    assert.throws(
        () =>
            inspectPackage(
                archive(undefined, {
                    'games/other/game.json': new TextEncoder().encode('{}')
                })
            ),
        /exactly one/
    );
    assert.throws(
        () =>
            inspectPackage(
                archive({
                    id: 'demo',
                    version: '1.0.0',
                    description: 'x'.repeat(1024 * 1024 + 1)
                })
            ),
        /1 MiB/
    );
    const overLimit = Buffer.from(archive());
    const end = overLimit.length - 22;
    const directory = overLimit.readUInt32LE(end + 16);
    // Real ZIP header rejection without allocating or decoding a 300 MiB payload.
    overLimit.writeUInt32LE(maxPackageSize + 1, directory + 24);
    assert.throws(() => inspectPackage(overLimit), /expansion/);
    const duplicate = Buffer.from(
        zipSync({
            'games/demo/game.json': new TextEncoder().encode('{}'),
            'games/demo/aaaa': new Uint8Array(),
            'games/demo/bbbb': new Uint8Array()
        })
    );
    let offset = 0;
    while ((offset = duplicate.indexOf('games/demo/bbbb', offset)) !== -1) {
        duplicate.write('games/demo/aaaa', offset);
        offset += 15;
    }
    assert.throws(() => inspectPackage(duplicate), /Duplicate/);
});

test('package preflight accepts 10,000 entries and a 1 MiB manifest, and rejects the next entry', () => {
    const entries = {};
    for (let index = 0; index < 9998; index++)
        entries[`games/demo/assets/${index}`] = new Uint8Array();
    assert.equal(inspectPackage(archive(undefined, entries)).extensionId, 'demo');
    entries['games/demo/one-too-many'] = new Uint8Array();
    assert.throws(() => inspectPackage(archive(undefined, entries)), /expansion/);

    const metadata = { id: 'demo', version: '1.0.0', padding: '' };
    metadata.padding = 'x'.repeat(
        1024 * 1024 - Buffer.byteLength(JSON.stringify(metadata))
    );
    assert.equal(inspectPackage(archive(metadata)).extensionId, 'demo');
});

test('key storage refuses symlinks, corrupt files, mismatched pairs and write failures; handles creation races', async t => {
    const directory = workspace(t);
    const a = await loadPublishingKey(path.join(directory, 'a'));
    const b = await loadPublishingKey(path.join(directory, 'b'));
    fs.mkdirSync(path.join(directory, 'link-file'));
    fs.symlinkSync(a.path, path.join(directory, 'link-file/publishing-key.json'));
    await assert.rejects(
        () => loadPublishingKey(path.join(directory, 'link-file')),
        /regular file/
    );
    fs.symlinkSync(path.join(directory, 'a'), path.join(directory, 'link-dir'));
    await assert.rejects(
        () => loadPublishingKey(path.join(directory, 'link-dir')),
        /real directory/
    );
    const saved = JSON.parse(fs.readFileSync(a.path));
    const other = JSON.parse(fs.readFileSync(b.path));
    fs.writeFileSync(a.path, JSON.stringify({ ...saved, publicKey: other.publicKey }));
    await assert.rejects(() => loadPublishingKey(path.dirname(a.path)), /does not match/);
    fs.writeFileSync(a.path, 'corrupt JSON');
    await assert.rejects(() => loadPublishingKey(path.dirname(a.path)), SyntaxError);
    const write = fs.writeFileSync;
    const failing = t.mock.method(fs, 'writeFileSync', () => {
        const error = new Error('Disk full');
        error.code = 'ENOSPC';
        throw error;
    });
    await assert.rejects(
        () => loadPublishingKey(path.join(directory, 'full')),
        /Disk full/
    );
    failing.mock.restore();
    t.mock.method(fs, 'writeFileSync', (filename, content, opts) => {
        write(filename, JSON.stringify(saved), opts);
        const error = new Error('Created concurrently');
        error.code = 'EEXIST';
        throw error;
    });
    const raced = await loadPublishingKey(path.join(directory, 'race'));
    assert.equal(raced.fingerprint, a.fingerprint);
});

test('registry factory supports environment overrides and the production default; status without notes', async t => {
    confirmApplications(t);
    quiet(t);
    const directory = workspace(t);
    setEnvironment(t, 'CMPACK_KEY_DIR', directory);
    setEnvironment(t, 'CMPACK_REGISTRY', origin);
    assert.equal((await createRegistryClient({})).origin, origin);
    setEnvironment(t, 'CMPACK_REGISTRY', undefined);
    assert.equal((await createRegistryClient({})).origin, 'https://cm-registry.fly.dev');
    t.mock.method(os, 'homedir', () => directory);
    setEnvironment(t, 'CMPACK_KEY_DIR', undefined);
    assert.match((await createRegistryClient({})).key.path, /\.config\/cmpack/);
    responder(t, () => Response.json({ id: 'id', state: 'pending' }));
    assert.equal((await requestAccess({ name: 'Author', description: 'Games', email: '' })).state, 'pending');
    await assert.rejects(() => requestAccess({ name: ' ', email: '' }), /display name/);
});
