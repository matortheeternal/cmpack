import readline from 'node:readline';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const fixtures = path.join(root, 'test/fixtures/pack');
export function workspace(t) {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'cmpack-test-'));
    t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
    return cwd;
}
export function cli(cwd, ...args) {
    const result = spawnSync(process.execPath, [path.join(root, 'bin/cmpack.js'), ...args], {
        cwd, encoding: 'utf8', env: process.env
    });
    if (result.error) throw result.error;
    return result;
}

export function setEnvironment(t, name, value) {
    const previous = process.env[name];
    t.after(() => {
        if (previous === undefined) { delete process.env[name]; return; }
        process.env[name] = previous;
    });
    if (value === undefined) { delete process.env[name]; return; }
    process.env[name] = value;
}

export function confirmApplications(t) {
    t.mock.method(readline, 'createInterface', () => ({
        async *[Symbol.asyncIterator]() {
            yield '';
            yield 'yes';
        },
        close() {}
    }));
}
