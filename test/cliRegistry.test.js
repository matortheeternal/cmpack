import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { workspace, root, fixtures, cli, setEnvironment } from './helpers.js';

test('CLI prompts for an application, checks approval, and publishes existing or freshly packed archives', async t => {
    const cwd = workspace(t);
    const applications = path.join(cwd, 'applications.jsonl');
    const server = spawn(process.execPath, [
        path.join(root, 'test/fixtures/registryServer.js')
    ], { env: { ...process.env, CMPACK_TEST_APPLICATIONS: applications } });
    t.after(async () => {
        const exited = once(server, 'exit');
        server.kill();
        await exited;
    });
    const registry = await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.stdout.once('data', bytes => resolve(bytes.toString().trim()));
    });
    const keyDir = path.join(cwd, 'identity');
    setEnvironment(t, 'CMPACK_REGISTRY', registry);
    setEnvironment(t, 'CMPACK_KEY_DIR', keyDir);
    let result = spawnSync(
        process.execPath,
        [path.join(root, 'bin/cmpack.js'), 'request-access'],
        {
            cwd,
            input: 'Rejected author\nwrong@example.org\nWrong plans\nno\nCLI Author\n\nGame extensions\nyes\n',
            encoding: 'utf8',
            env: process.env
        }
    );
    assert.equal(result.status, 0, result.stderr);
    assert.match(
        result.stdout,
        /Display name: .*Contact email.*Describe.*Access request: request-1/s
    );
    const submitted = fs.readFileSync(applications, 'utf8').trim().split('\n').map(JSON.parse);
    assert.equal(submitted.length, 1);
    assert.equal(submitted[0].displayName, 'CLI Author');
    assert.equal(submitted[0].description, 'Game extensions');
    assert.equal(submitted[0].email, undefined);
    const cancelled = spawnSync(process.execPath,
        [path.join(root, 'bin/cmpack.js'), 'request-access'],
        { cwd, input: 'Unconfirmed\n\nNever submit\n', encoding: 'utf8', env: process.env });
    assert.equal(cancelled.status, 1);
    assert.match(cancelled.stderr, /cancelled/);
    assert.equal(fs.readFileSync(applications, 'utf8').trim().split('\n').length, 1);
    result = spawnSync(process.execPath, [
        path.join(root, 'bin/cmpack.js'),
        'request-access',
        '--name',
        'CLI Author',
        '--description',
        'Game extensions',
        '--registry',
        registry,
        '--key-dir',
        keyDir
    ], { cwd, input: '\nyes\n', encoding: 'utf8', env: process.env });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /approved/);
    assert.match(result.stdout, /Review notes: Welcome/);
    assert.doesNotMatch(result.stdout, /An administrator will review/);
    fs.cpSync(path.join(fixtures, 'bundle/game'), cwd, { recursive: true });
    result = cli(cwd, 'publish');
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Packaged archive .*game-sample-game-1.2.3.cmpkg/);
    assert.match(
        result.stdout,
        /Submission: submission-1.*pending review/s
    );
    result = cli(cwd, 'publish', 'game-sample-game-1.2.3.cmpkg');
    assert.equal(result.status, 0, result.stderr);
    assert.doesNotMatch(result.stdout, /Packaged archive/);
    for (const flag of ['--yes', '-y']) {
        result = cli(cwd, 'request-access', flag, '--name', 'Flags author',
            '--description', 'Templates');
        assert.equal(result.status, 1);
        assert.match(result.stderr, /Unknown option/);
    }
    assert.equal(fs.readFileSync(applications, 'utf8').trim().split('\n').length, 2);
});
