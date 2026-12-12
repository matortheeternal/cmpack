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
        assert.match(result.stdout, /Packaged archive .*game-sample-game-1.2.3.cmpkg/);
        assertArchive(path.join(cwd, 'game-sample-game-1.2.3.cmpkg'), [sources[0]]);
    }
});
test('CLI accepts multiple paths with an explicit output basename', t => {
    const cwd = workspace(t);
    const result = cli(cwd, 'pack', path.join(fixtures, 'bundle/game'),
        path.join(fixtures, 'bundle/exporter'), '--bundle', '--output', 'Bundle');
    assert.equal(result.status, 0, result.stderr);
    assertArchive(path.join(cwd, 'Bundle.cmpkg'), [sources[0], sources[2]]);
});
test('CLI output, overwrite protection, and force work for both aliases', t => {
    const cwd = workspace(t);
    const input = path.join(fixtures, 'bundle/game');
    const output = path.join(cwd, 'custom.cmpkg');
    fs.writeFileSync(output, 'existing');
    let result = cli(cwd, 'pack', input, '--bundle', '--output', output.slice(0, -6));
    assert.equal(result.status, 1);
    assert.match(result.stderr, /exists.*--force/);
    assert.equal(fs.readFileSync(output, 'utf8'), 'existing');
    result = cli(cwd, 'pack', input, '--bundle', '-o', output.slice(0, -6), '-f');
    assert.equal(result.status, 0, result.stderr);
    assertArchive(output, [sources[0]]);
    result = cli(cwd, input, '--bundle', '--output', output.slice(0, -6), '--force');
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
    const result = cli(cwd, 'pack', path.join(fixtures, 'bundle/game'), '--bundle', '-o', path.join(cwd, 'missing/out.cmpkg'));
    assert.equal(result.status, 1);
    assert.match(result.stderr, /ENOENT/);
    assert.doesNotMatch(result.stdout, /Packaged archive/);
});
test('explicit output supports metadata without a name or version', t => {
    const output = path.join(workspace(t), 'fallback.cmpkg');
    pack([path.join(fixtures, 'unnamed')], { output: output.slice(0, -6) });
    assertArchive(output, [['unnamed', 'games/unnamed']]);
});


test('individual packing discovers every type, reuses archives, and force rebuilds current bytes', t => {
    const cwd = workspace(t);
    const source = path.join(cwd, 'source');
    fs.cpSync(path.join(fixtures, 'bundle'), source, { recursive: true });
    const output = path.join(cwd, 'packages');
    const settings = { individual: true, output };
    const files = pack([source], settings);
    assert.equal(files.length, 4);
    for (const filename of files) assert.equal(Object.keys(entries(filename)).filter(p => /\/(module|template|game|exporter)\.json$/.test(p)).length, 1);
    const game = files.find(p => path.basename(p).startsWith('game-'));
    const before = fs.readFileSync(game);
    fs.writeFileSync(path.join(source, 'game/main.js'), 'export default "updated";');
    assert.deepEqual(pack([source], settings), files);
    assert.deepEqual(fs.readFileSync(game), before);
    pack([source], { ...settings, force: true });
    assert.equal(new TextDecoder().decode(entries(game)['games/sample-game/main.js']), 'export default "updated";');
});

test('individual CLI aliases use cwd/output directories and exclude their own previous archive on rebuild', t => {
    const cwd = workspace(t);
    fs.cpSync(path.join(fixtures, 'bundle/game'), cwd, { recursive: true });
    for (const args of [['pack'], ['--force']]) {
        const result = cli(cwd, ...args);
        assert.equal(result.status, 0, result.stderr);
        const archive = path.join(cwd, 'game-sample-game-1.2.3.cmpkg');
        assertArchive(archive, [sources[0]]);
    }
    const result = cli(cwd, 'pack', path.join(fixtures, 'bundle'), '-o', 'packages');
    assert.equal(result.status, 0, result.stderr);
    assert.equal(fs.readdirSync(path.join(cwd, 'packages')).length, 4);
});

test('individual packing rejects sanitized filename collisions before creating any archives', t => {
    const cwd = workspace(t);
    const inputs = ['first', 'second'].map((name, i) => {
        const directory = path.join(cwd, name);
        fs.mkdirSync(directory);
        const file = path.join(directory, 'game.json');
        fs.writeFileSync(file, JSON.stringify({ id: i ? 'a-b' : 'a/b', version: '0.1' }));
        return file;
    });
    const output = path.join(cwd, 'packages');
    assert.throws(() => pack(inputs, { individual: true, output }), /colliding archive filenames/);
    assert.equal(fs.existsSync(output), false);
});

function writeTree(root, files) {
    for (const [name, content] of Object.entries(files)) {
        const file = path.join(root, name);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, content);
    }
}
function builtGame(cwd, metadata = {}) {
    const source = path.join(cwd, 'built');
    writeTree(source, {
        'game.json': JSON.stringify({ id: 'built', version: '1.0.0', ...metadata }),
        'main.js': 'bundle',
        'main.js.map': 'map',
        'theme.css': 'css',
        'assets/icon.png': 'png',
        'assets/nested/frame.svg': 'svg',
        'assets/.DS_Store': 'junk',
        'src/main.js': 'source',
        'src/lib/node_modules/dep/index.js': 'nested dependency',
        'node_modules/dep/index.js': 'dependency',
        '.eslintcache': 'cache',
        '.git/HEAD': 'ref',
        'package.json': '{}',
        'old.cmpkg': 'archive'
    });
    return source;
}
function packedNames(cwd, source) {
    const output = path.join(cwd, 'out.cmpkg');
    pack([source], { output: output.slice(0, -6), force: true });
    return Object.keys(entries(output)).map(name => name.replace(/^games\/built\//, '')).sort();
}

test('pack always excludes node_modules, dotfiles, dot-folders, and archives', t => {
    const cwd = workspace(t);
    assert.deepEqual(packedNames(cwd, builtGame(cwd)), [
        'assets/icon.png', 'assets/nested/frame.svg', 'game.json', 'main.js', 'main.js.map',
        'package.json', 'src/main.js', 'theme.css'
    ]);
});

test('"files" limits packaged files, always keeps metadata, and cannot re-include excluded paths', t => {
    const cwd = workspace(t);
    const warnings = t.mock.method(console, 'warn', () => {});
    const source = builtGame(cwd, {
        files: ['main.js', './assets/', '*.css', 'node_modules', '.eslintcache', 'missing/**']
    });
    assert.deepEqual(packedNames(cwd, source), [
        'assets/icon.png', 'assets/nested/frame.svg', 'game.json', 'main.js', 'theme.css'
    ]);
    const messages = warnings.mock.calls.map(call => call.arguments.join(' '));
    assert.equal(messages.length, 3);
    for (const pattern of ['node_modules', '.eslintcache', 'missing/**'])
        assert.ok(messages.some(message => message.includes(`"${pattern}"`) && /matched no files/.test(message)), pattern);
});

test('"files" supports globs across folders and "." for everything', t => {
    const cwd = workspace(t);
    assert.deepEqual(packedNames(cwd, builtGame(cwd, { files: ['**/*.svg', 'assets\\icon.png'] })), [
        'assets/icon.png', 'assets/nested/frame.svg', 'game.json'
    ]);
    assert.deepEqual(packedNames(cwd, builtGame(cwd, { files: ['.'] })),
        packedNames(cwd, builtGame(cwd)));
});

const invalidFiles = [
    ['main.js', /not an array/],
    [[42], /invalid "files" entry: 42/],
    [['  '], /invalid "files" entry/],
    [['/etc/passwd'], /outside its folder/],
    [['../shared'], /outside its folder/],
    [['assets/../../shared'], /outside its folder/]
];
for (const [files, message] of invalidFiles) {
    test(`pack rejects "files" value ${JSON.stringify(files)}`, t => {
        const cwd = workspace(t);
        assert.throws(() => packedNames(cwd, builtGame(cwd, { files })), message);
    });
}

test('discovery skips node_modules and hidden folders but still searches explicit hidden paths', t => {
    const cwd = workspace(t);
    const game = fs.readFileSync(path.join(fixtures, 'bundle/game/game.json'));
    const stale = JSON.stringify({ id: 'sample-game', version: '0.0' });
    writeTree(cwd, {
        'extensions/games/sample/game.json': game,
        // Stale build output and dependencies that would otherwise collide.
        'dist/.fr-build/extensions/games/sample/game.json': stale,
        'dist/.fr-build/extensions/games/old/game.json': stale,
        'node_modules/pkg/game.json': stale,
        'extensions/node_modules/pkg/game.json': stale,
        '.git/game.json': stale
    });
    const output = path.join(cwd, 'packages');
    const files = pack([cwd], { individual: true, output });
    assert.deepEqual(files, [path.join(output, 'game-sample-game-1.2.3.cmpkg')]);
    assert.throws(() => pack([path.join(cwd, 'dist/.fr-build')], { individual: true, output }),
        /Duplicate extension id/);
});

test('duplicate id errors name both conflicting metadata files', t => {
    const cwd = workspace(t);
    writeTree(cwd, {
        'a/module.json': JSON.stringify({ id: 'game/Name', version: '1.0.0' }),
        'b/module.json': JSON.stringify({ id: 'game/Name', version: '0.0' })
    });
    t.mock.method(process, 'cwd', () => cwd);
    assert.throws(() => pack([cwd], { individual: true, dryRun: true }), {
        message: `Duplicate extension id "game/Name" found in ${path.join('a', 'module.json')} `
            + `and ${path.join('b', 'module.json')}.`
    });
    const outside = path.join(fixtures, 'invalid/duplicate/game.json');
    assert.throws(() => pack([path.join(fixtures, 'bundle/game'), outside]),
        { message: new RegExp(`found in .*game\\.json and ${outside.replace(/[.\\/]/g, '\\$&')}\\.$`) });
});

test('dry run lists entries and sizes without writing archives in either mode', t => {
    const cwd = workspace(t);
    const source = builtGame(cwd, { files: ['main.js', 'assets/'] });
    fs.writeFileSync(path.join(source, 'assets/large.bin'), Buffer.alloc(1536 * 1024));
    fs.writeFileSync(path.join(source, 'main.js'), Buffer.alloc(2048));
    const logs = t.mock.method(console, 'log', () => {});
    const output = path.join(cwd, 'packages');
    const [filename] = pack([source], { individual: true, output, dryRun: true });
    assert.equal(filename, path.join(output, 'game-built-1.0.0.cmpkg'));
    assert.equal(fs.existsSync(output), false);
    const bundle = path.join(cwd, 'bundle');
    assert.equal(pack([source], { output: bundle, dryRun: true }), bundle + '.cmpkg');
    assert.equal(fs.existsSync(bundle + '.cmpkg'), false);
    const text = logs.mock.calls.map(call => call.arguments.join(' ')).join('\n');
    assert.match(text, new RegExp(`Would package archive ${filename.replaceAll('\\', '\\\\')}`));
    assert.match(text, /Would package archive .*bundle\.cmpkg/);
    assert.match(text, /3 B {2}games\/built\/assets\/icon\.png/);
    assert.match(text, /2\.0 KiB {2}games\/built\/main\.js/);
    assert.match(text, /1\.5 MiB {2}games\/built\/assets\/large\.bin/);
    assert.match(text, /5 files, 1\.5 MiB uncompressed/);
    assert.doesNotMatch(text, /src\/main\.js|node_modules/);
});

test('CLI --dry-run works for both aliases and writes nothing', t => {
    const cwd = workspace(t);
    const source = builtGame(cwd, { files: ['main.js'] });
    for (const args of [['pack', source, '--dry-run'], [source, '--dry-run']]) {
        const result = cli(cwd, ...args);
        assert.equal(result.status, 0, result.stderr);
        assert.match(result.stdout, /Would package archive .*game-built-1\.0\.0\.cmpkg/);
        assert.match(result.stdout, /2 files, 58 B uncompressed/);
        assert.equal(fs.existsSync(path.join(cwd, 'game-built-1.0.0.cmpkg')), false);
    }
});

test('pack places cardskins in their game\'s cardskins folder', t => {
    const cwd = workspace(t);
    const output = path.join(cwd, 'cardskin.cmpkg');
    pack([path.join(fixtures, 'cardskin')], { output: output.slice(0, -6) });
    assertArchive(output, [['cardskin', 'sample-game/cardskins/sample-cardskin']]);
});

test('pack rejects case-conflicting files, directories, archive names, and unsafe segments', t => {
    const cwd = workspace(t);
    const fileConflict = path.join(cwd, 'file-conflict');
    writeTree(fileConflict, {
        'module.json': JSON.stringify({ id: 'magic/Color', gameId: 'magic', version: '1.0.0' }),
        'src/ColoredAsset.js': 'export default class {}',
        'src/coloredAsset.js': 'export default function() {}'
    });
    assert.throws(
        () => pack([fileConflict], { output: path.join(cwd, 'file-conflict') }),
        /Case-conflicting archive paths/
    );
    assert.throws(
        () => pack([fileConflict], { output: path.join(cwd, 'file-conflict'), dryRun: true }),
        /Case-conflicting archive paths/
    );

    const dirConflict = path.join(cwd, 'dir-conflict');
    writeTree(dirConflict, {
        'module.json': JSON.stringify({ id: 'magic/Dir', gameId: 'magic', version: '1.0.0' }),
        'Assets/a.png': 'a',
        'assets/b.png': 'b'
    });
    assert.throws(
        () => pack([dirConflict], { output: path.join(cwd, 'dir-conflict') }),
        /Case-conflicting archive directories/
    );

    const unsafeFile = path.join(cwd, 'unsafe-file');
    writeTree(unsafeFile, {
        'module.json': JSON.stringify({ id: 'magic/Unsafe', gameId: 'magic', version: '1.0.0' }),
        'src/NUL.txt': 'bad'
    });
    assert.throws(
        () => pack([unsafeFile], { output: path.join(cwd, 'unsafe-file') }),
        /Windows reserved name/
    );

    const caseNames = ['first', 'second'].map((name, i) => {
        const directory = path.join(cwd, `case-${name}`);
        fs.mkdirSync(directory);
        const file = path.join(directory, 'game.json');
        fs.writeFileSync(file, JSON.stringify({ id: i ? 'demo' : 'Demo', version: '1.0.0' }));
        return file;
    });
    assert.throws(
        () => pack(caseNames, { individual: true, output: path.join(cwd, 'case-out') }),
        /colliding archive filenames/
    );
});
