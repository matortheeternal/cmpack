import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { cli, root, workspace } from './helpers.js';
import ExtensionBuilder from '../src/extensions/ExtensionBuilder.js';

for (const type of ['game', 'template', 'cardpart', 'exporter']) {
    test(`new ${type} copies every template byte and preserves existing files`, t => {
        const cwd = workspace(t);
        const expected = new Map();
        for (const name of ['card-magician.d.ts', 'jsconfig.json'])
            expected.set(name, fs.readFileSync(path.join(root, 'templates', name)));
        for (const name of fs.readdirSync(path.join(root, 'templates', type)))
            expected.set(name, fs.readFileSync(path.join(root, 'templates', type, name)));
        let result = cli(cwd, 'new', type);
        assert.equal(result.status, 0, result.stderr);
        assert.deepEqual(fs.readdirSync(cwd).sort(), [...expected.keys()].sort());
        for (const [name, bytes] of expected) assert.deepEqual(fs.readFileSync(path.join(cwd, name)), bytes);
        const preserved = [...expected.keys()][0];
        fs.writeFileSync(path.join(cwd, preserved), 'user content');
        fs.writeFileSync(path.join(cwd, 'unrelated.txt'), 'keep');
        const restored = [...expected.keys()][1];
        fs.unlinkSync(path.join(cwd, restored));
        result = cli(cwd, 'new', type);
        assert.equal(result.status, 0, result.stderr);
        assert.equal(fs.readFileSync(path.join(cwd, preserved), 'utf8'), 'user content');
        assert.equal(fs.readFileSync(path.join(cwd, 'unrelated.txt'), 'utf8'), 'keep');
        assert.deepEqual(fs.readFileSync(path.join(cwd, restored)), expected.get(restored));
    });
}
test('new rejects unknown and missing types without creating files', t => {
    const cwd = workspace(t);
    for (const args of [['new', 'unknown'], ['new']]) {
        const result = cli(cwd, ...args);
        assert.equal(result.status, 1);
        assert.match(result.stderr, /Unknown extension type|missing required args/i);
        assert.deepEqual(fs.readdirSync(cwd), []);
    }
});
test('base extension builder requires a name implementation', () => {
    assert.throws(() => new ExtensionBuilder().name, /Not implemented/);
});
