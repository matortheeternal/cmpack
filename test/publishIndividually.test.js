import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import pack from '../src/pack.js';
import publishIndividually from '../src/publishIndividually.js';
import { fixtures, workspace, cli } from './helpers.js';

function settings(t) {
    const directory = workspace(t);
    return { output: path.join(directory, 'packages'), keyDir: path.join(directory, 'keys') };
}

test('bulk publishing uploads separate packages, skips immutable releases, and resumes existing submissions', async t => {
    t.mock.method(console, 'log', () => {});
    const options = settings(t);
    const slots = new Map();
    let uploads = 0;
    t.mock.method(globalThis, 'fetch', async request => {
        const pathname = new URL(request.url).pathname;
        if (pathname === '/v1/submissions') {
            const body = await request.json();
            if (body.extensionId === 'sample-game')
                return Response.json({ error: { code: 'duplicate_version' } }, { status: 409 });
            const id = request.headers.get('idempotency-key');
            if (!slots.has(id)) slots.set(id, { id, state: 'awaiting_upload', uploadPath: `/v1/submissions/${id}/artifact` });
            return Response.json(slots.get(id));
        }
        const id = pathname.split('/')[3];
        if (pathname.endsWith('/artifact')) {
            uploads++;
            return Response.json({ uploaded: true });
        }
        slots.get(id).state = 'pending_review';
        return Response.json(slots.get(id));
    });
    assert.deepEqual(await publishIndividually([path.join(fixtures, 'bundle')], options), { submitted: 3, released: 1 });
    assert.equal(uploads, 3);
    assert.equal(slots.size, 3);
    assert.deepEqual(await publishIndividually([path.join(fixtures, 'bundle')], options), { submitted: 3, released: 1 });
    assert.equal(uploads, 3);
    assert.equal(slots.size, 3);
});

test('bulk validates every cached package before network writes and rejects a shared retry identity', async t => {
    t.mock.method(console, 'log', () => {});
    const options = settings(t);
    const source = path.join(fixtures, 'bundle');
    const files = pack([source], { ...options, individual: true });
    fs.writeFileSync(files.at(-1), 'corrupt archive');
    let calls = 0;
    t.mock.method(globalThis, 'fetch', () => { calls++; throw new Error('Unexpected network request'); });
    await assert.rejects(() => publishIndividually([source], options), /zip|archive|central|signature/i);
    assert.equal(calls, 0);
    await assert.rejects(() => publishIndividually([source], { ...options, idempotencyKey: 'shared-identity' }), /pass a .cmpkg file/);
});

test('bulk stops on quota errors and tells the user which archive failed and how to resume', async t => {
    t.mock.method(console, 'log', () => {});
    t.mock.method(globalThis, 'fetch', async () => Response.json({ error: { code: 'submission_quota', message: 'At most 100 submissions may be outstanding' } }, { status: 429 }));
    await assert.rejects(() => publishIndividually([path.join(fixtures, 'bundle')], settings(t)), /submission_quota:.*Processed 0 of 4.*Rerun the same command/s);
});

test('publish discovers cwd or a supplied directory before attempting any uploads', t => {
    const cwd = workspace(t);
    fs.cpSync(path.join(fixtures, 'bundle/game'), cwd, { recursive: true });
    for (const args of [[], [path.join(fixtures, 'bundle')]]) {
        const result = cli(cwd, 'publish', ...args, '--idempotency-key', 'shared-identity');
        assert.equal(result.status, 1);
        assert.match(result.stderr, /pass a .cmpkg file/);
    }
});


test('publish rejects --bundle before making any registry requests', t => {
    const result = cli(workspace(t), 'publish', '--bundle');
    assert.equal(result.status, 1);
    assert.match(result.stderr, /one extension per archive.*pack --bundle/);
});
