import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { unzipSync } from 'fflate';
import pack from '../src/pack.js';
import { cli, fixtures, workspace } from './helpers.js';

function entries(filename) { return unzipSync(fs.readFileSync(filename)); }
function assertArchive(filename, sources) {
    const actual = entries(filename);
    const expected = {};
    for (const [source, target] of sources) {
        const folder = path.join(fixtures, source);
        for (const name of fs.readdirSync(folder, { recursive: true })) {
            const file = path.join(folder, name);
            if (fs.statSync(file).isFile()) expected[`${target}/${name.split(path.sep).join('/')}`] = fs.readFileSync(file);
        }
    }
    assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort());
    for (const [name, bytes] of Object.entries(expected)) assert.deepEqual(Buffer.from(actual[name]), bytes, name);
}
const sources = [
    ['bundle/game', 'games/sample-game'],
    ['bundle/cardpart', 'sample-game/cardparts/author/frame'],
    ['bundle/exporter', 'exporters/sample-exporter'],
    ['bundle/template', 'sample-game/templates/sample-template']
];
test('pack recursively discovers all types and preserves nested text and binary files', t => {
    const cwd = workspace(t);
    const output = path.join(cwd, 'bundle.cmpkg');
    assert.equal(pack([path.join(fixtures, 'bundle')], { output: output.slice(0, -6) }), output);
    assertArchive(output, sources);
});
for (const [source, target] of sources) {
    test(`pack accepts ${source} directory and metadata path`, t => {
        const cwd = workspace(t);
        const folder = path.join(fixtures, source);
        const metadata = fs.readdirSync(folder).find(name => name.endsWith('.json'));
        for (const input of [folder, path.join(folder, metadata)]) {
            const output = path.join(cwd, 'single.cmpkg');
            pack([input], { output: output.slice(0, -6), force: true });
            assertArchive(output, [[source, target]]);
        }
    });
}
test('CLI explicit and default pack use cwd and metadata for naming', t => {
    for (const args of [[], ['pack']]) {
        const cwd = workspace(t);
        fs.cpSync(path.join(fixtures, 'bundle/game'), cwd, { recursive: true });
        const result = cli(cwd, ...args);
        assert.equal(result.status, 0, result.stderr);
        assert.match(result.stdout, /Packaged archive game-sample-game-1.2.3.cmpkg/);
        assertArchive(path.join(cwd, 'game-sample-game-1.2.3.cmpkg'), [sources[0]]);
    }
});
test('CLI accepts multiple paths with an explicit output basename', t => {
    const cwd = workspace(t);
    const result = cli(cwd, 'pack', path.join(fixtures, 'bundle/game'),
        path.join(fixtures, 'bundle/exporter'), '--output', 'Bundle');
    assert.equal(result.status, 0, result.stderr);
    assertArchive(path.join(cwd, 'Bundle.cmpkg'), [sources[0], sources[2]]);
});
test('CLI output, overwrite protection, and force work for both aliases', t => {
    const cwd = workspace(t);
    const input = path.join(fixtures, 'bundle/game');
    const output = path.join(cwd, 'custom.cmpkg');
    fs.writeFileSync(output, 'existing');
    let result = cli(cwd, 'pack', input, '--output', output.slice(0, -6));
    assert.equal(result.status, 1);
    assert.match(result.stderr, /exists.*--force/);
    assert.equal(fs.readFileSync(output, 'utf8'), 'existing');
    result = cli(cwd, 'pack', input, '-o', output.slice(0, -6), '-f');
    assert.equal(result.status, 0, result.stderr);
    assertArchive(output, [sources[0]]);
    result = cli(cwd, input, '--output', output.slice(0, -6), '--force');
    assert.equal(result.status, 0, result.stderr);
});
const errors = [
    [['missing'], {}, /Path does not exist/],
    [['plain'], {}, /No extensions found/],
    [['plain/readme.txt'], {}, /No extensions found/],
    [['invalid/malformed'], {}, /JSON|position|property/i],
    [['invalid/missing-id'], {}, /has no ID/],
    [['bundle/game', 'invalid/duplicate'], {}, /Duplicate extension id/],
    [['bundle/game', 'bundle/exporter'], {}, /provide.*output path.*--output/s]
];
for (const [inputs, options, message] of errors) {
    test(`pack rejects ${inputs.join(', ')} with ${JSON.stringify(options)}`, () => {
        assert.throws(() => pack(inputs.map(input => path.join(fixtures, input)), options), message);
    });
}
test('pack rejects an empty path list', () => assert.throws(() => pack([]), /No extensions found/));
test('CLI reports write failures with nonzero status and no success message', t => {
    const cwd = workspace(t);
    const result = cli(cwd, 'pack', path.join(fixtures, 'bundle/game'), '-o', path.join(cwd, 'missing/out.cmpkg'));
    assert.equal(result.status, 1);
    assert.match(result.stderr, /ENOENT/);
    assert.doesNotMatch(result.stdout, /Packaged archive/);
});
test('explicit output supports metadata without a name or version', t => {
    const output = path.join(workspace(t), 'fallback.cmpkg');
    pack([path.join(fixtures, 'unnamed')], { output: output.slice(0, -6) });
    assertArchive(output, [['unnamed', 'games/unnamed']]);
});
