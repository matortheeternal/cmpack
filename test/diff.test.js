import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import diff, { formatDiffReport } from '../src/diff.js';
import { fetchCatalog } from '../src/registry/RegistryClient.js';
import { cli, root, setEnvironment, workspace } from './helpers.js';

const execFileAsync = promisify(execFile);

async function cliAsync(cwd, ...args) {
    try {
        const { stdout, stderr } = await execFileAsync(
            process.execPath,
            [path.join(root, 'bin/cmpack.js'), ...args],
            { cwd, encoding: 'utf8', env: process.env }
        );
        return { status: 0, stdout, stderr };
    } catch (error) {
        return { status: error.code ?? 1, stdout: error.stdout ?? '', stderr: error.stderr ?? '' };
    }
}

function git(cwd, ...args) {
    return execFileSync('git', args, {
        cwd,
        encoding: 'utf8',
        env: {
            ...process.env,
            GIT_AUTHOR_NAME: 'Test Author',
            GIT_AUTHOR_EMAIL: 'test@example.com',
            GIT_COMMITTER_NAME: 'Test Author',
            GIT_COMMITTER_EMAIL: 'test@example.com'
        }
    }).trim();
}

function writeFiles(root, files) {
    for (const [relativePath, content] of Object.entries(files)) {
        const fullPath = path.join(root, relativePath);
        fs.mkdirSync(path.dirname(fullPath), { recursive: true });
        fs.writeFileSync(fullPath, content);
    }
}

function initRepo(cwd, files) {
    git(cwd, 'init', '-b', 'main');
    writeFiles(cwd, files);
    git(cwd, 'add', '.');
    git(cwd, 'commit', '-m', 'Initial commit');
    return git(cwd, 'rev-parse', 'HEAD');
}

function createSampleRepo(t) {
    const cwd = workspace(t);
    const initial = initRepo(cwd, {
        'extensions/games/magic/game.json': JSON.stringify({ id: 'magic', version: '0.1.0' }),
        'extensions/games/magic/main.js': 'export default 1;\n',
        'extensions/templates/classic/template.json': JSON.stringify({ id: 'classic', version: '1.0.0' }),
        'extensions/templates/classic/style.css': 'body {}\n',
        'extensions/cardparts/foil/module.json': JSON.stringify({ id: 'foil', version: '0.3.0' }),
        'extensions/cardparts/foil/index.js': 'export const foil = true;\n'
    });
    git(cwd, 'tag', 'v0.1.0');
    return { cwd, initial };
}

test('diff reports changed extensions since latest tag and explicit --since ref', async t => {
    const { cwd, initial } = createSampleRepo(t);
    writeFiles(cwd, {
        'extensions/games/magic/game.json': JSON.stringify({ id: 'magic', version: '0.2.0' }),
        'extensions/games/magic/main.js': 'export default 2;\n'
    });
    git(cwd, 'add', '.');
    git(cwd, 'commit', '-m', 'Bump magic game');
    writeFiles(cwd, {
        'extensions/games/magic/extra.js': 'export const extra = 1;\n'
    });
    git(cwd, 'add', '.');
    git(cwd, 'commit', '-m', 'Add extra helper');

    t.mock.method(process, 'cwd', () => cwd);
    const logs = t.mock.method(console, 'log', () => {});

    const report = await diff([path.join(cwd, 'extensions')]);
    assert.equal(report.baseline.ref, 'v0.1.0');
    assert.equal(report.baseline.commit, initial);
    assert.equal(report.totalExtensions, 3);
    assert.equal(report.changed.length, 1);
    assert.equal(report.changed[0].id, 'magic');
    assert.equal(report.changed[0].type, 'game');
    assert.equal(report.changed[0].version, '0.2.0');
    assert.equal(report.changed[0].dirty, false);
    assert.deepEqual(
        report.changed[0].commits.map(c => c.message),
        ['Add extra helper', 'Bump magic game']
    );

    const output = logs.mock.calls.at(-1).arguments[0];
    assert.match(output, /Changes since v0\.1\.0 \([0-9a-f]{7}\):/);
    assert.match(output, /game\/magic \(0\.2\.0\)/);
    assert.match(output, /Add extra helper/);
    assert.match(output, /Bump magic game/);
    assert.match(output, /1 of 3 extensions changed\./);

    // Explicit commit SHA baseline prints just the short SHA in the header.
    const bySha = await diff([path.join(cwd, 'extensions')], { since: initial.slice(0, 7) });
    assert.equal(bySha.changed.length, 1);
    const shaOutput = logs.mock.calls.at(-1).arguments[0];
    assert.match(shaOutput, new RegExp(`^Changes since ${initial.slice(0, 7)}:`));
});

test('diff reports no changes cleanly for single and multiple extensions', async t => {
    const { cwd } = createSampleRepo(t);
    t.mock.method(process, 'cwd', () => cwd);
    const logs = t.mock.method(console, 'log', () => {});

    const allReport = await diff([path.join(cwd, 'extensions')]);
    assert.equal(allReport.changed.length, 0);
    assert.match(
        logs.mock.calls.at(-1).arguments[0],
        /No extension changes found \(3 extensions checked\)\./
    );

    const singleReport = await diff([path.join(cwd, 'extensions/games/magic/game.json')]);
    assert.equal(singleReport.totalExtensions, 1);
    assert.match(
        logs.mock.calls.at(-1).arguments[0],
        /No extension changes found \(1 extension checked\)\./
    );
});

test('diff detects uncommitted changes while ignoring excluded files and supports root extensions', async t => {
    const { cwd } = createSampleRepo(t);
    t.mock.method(process, 'cwd', () => cwd);
    const logs = t.mock.method(console, 'log', () => {});

    // Excluded files should not mark an extension dirty.
    writeFiles(cwd, {
        'extensions/games/magic/old.cmpkg': 'archive',
        'extensions/games/magic/.DS_Store': 'junk',
        'extensions/games/magic/node_modules/dep/index.js': 'dep'
    });
    const clean = await diff([path.join(cwd, 'extensions')]);
    assert.equal(clean.changed.length, 0);

    // Real uncommitted edit + staged rename should mark extensions dirty.
    writeFiles(cwd, {
        'extensions/templates/classic/style.css': 'body { color: red; }\n'
    });
    git(cwd, 'mv', 'extensions/cardparts/foil/index.js', 'extensions/cardparts/foil/foil.js');

    const dirtyReport = await diff([path.join(cwd, 'extensions')]);
    assert.deepEqual(dirtyReport.changed.map(item => item.id), ['foil', 'classic']);
    assert.ok(dirtyReport.changed.every(item => item.dirty));
    const output = logs.mock.calls.at(-1).arguments[0];
    assert.match(output, /\(uncommitted changes\)/);
    assert.match(output, /2 of 3 extensions changed\./);

    // Extension located directly at the git repository root.
    const rootRepo = workspace(t);
    initRepo(rootRepo, {
        'game.json': JSON.stringify({ id: 'root-game' }),
        'main.js': 'export default 1;\n'
    });
    git(rootRepo, 'tag', 'v1.0.0');
    writeFiles(rootRepo, { 'main.js': 'export default 2;\n' });
    t.mock.method(process, 'cwd', () => rootRepo);
    const rootReport = await diff([rootRepo]);
    assert.equal(rootReport.changed.length, 1);
    assert.equal(rootReport.changed[0].version, null);
    assert.equal(rootReport.changed[0].dirty, true);
    assert.match(logs.mock.calls.at(-1).arguments[0], /game\/root-game \(unversioned\)/);
});

test('diff excludes merge commits by default and includes them with --include-merges', async t => {
    const { cwd } = createSampleRepo(t);
    git(cwd, 'checkout', '-b', 'feature');
    writeFiles(cwd, { 'extensions/games/magic/feature.js': 'export default "feature";\n' });
    git(cwd, 'add', '.');
    git(cwd, 'commit', '-m', 'Feature change');
    git(cwd, 'checkout', 'main');
    writeFiles(cwd, { 'extensions/games/magic/main.js': 'export default "main";\n' });
    git(cwd, 'add', '.');
    git(cwd, 'commit', '-m', 'Main change');
    git(cwd, 'merge', '--no-ff', 'feature', '-m', 'Merge feature branch');

    t.mock.method(process, 'cwd', () => cwd);
    t.mock.method(console, 'log', () => {});

    const withoutMerges = await diff([path.join(cwd, 'extensions')]);
    assert.deepEqual(
        withoutMerges.changed[0].commits.map(c => c.message).sort(),
        ['Feature change', 'Main change']
    );

    const withMerges = await diff([path.join(cwd, 'extensions')], { includeMerges: true });
    assert.ok(withMerges.changed[0].commits.some(c => c.message === 'Merge feature branch'));
});

test('diff --check compares local versions against paginated public registry catalog', async t => {
    const { cwd } = createSampleRepo(t);
    writeFiles(cwd, {
        'extensions/games/magic/game.json': JSON.stringify({ id: 'magic', version: '0.2.0' }),
        'extensions/templates/classic/style.css': 'body { color: blue; }\n',
        'extensions/cardparts/foil/index.js': 'export const foil = false;\n'
    });
    git(cwd, 'add', '.');
    git(cwd, 'commit', '-m', 'Update all three extensions');

    const requests = [];
    const fetcher = async url => {
        requests.push(url);
        if (url.includes('offset=0')) {
            return new Response(JSON.stringify({
                extensions: [
                    { id: 'magic', metadata: { version: '0.1.0' }, updated: '2026-01-01T00:00:00Z' }
                ],
                nextOffset: 100
            }), { status: 200, headers: { 'content-type': 'application/json' } });
        }
        return new Response(JSON.stringify({
            extensions: [
                { id: 'classic', metadata: { version: '1.0.0' }, updated: '2026-01-02T00:00:00Z' },
                { id: 'no-version', metadata: {} }
            ],
            nextOffset: null
        }), { status: 200, headers: { 'content-type': 'application/json' } });
    };

    t.mock.method(process, 'cwd', () => cwd);
    const logs = t.mock.method(console, 'log', () => {});

    const report = await diff([path.join(cwd, 'extensions')], {
        check: 'https://registry.example',
        fetcher
    });

    assert.equal(requests.length, 2);
    assert.equal(report.registry, 'https://registry.example');
    const byId = Object.fromEntries(report.changed.map(item => [item.id, item]));
    assert.equal(byId.magic.registryVersion, '0.1.0');
    assert.equal(byId.classic.registryVersion, '1.0.0');
    assert.equal(byId.foil.registryVersion, null);

    const output = logs.mock.calls.at(-1).arguments[0];
    assert.match(output, /game\/magic \(0\.2\.0, registry: 0\.1\.0\)/);
    assert.match(output, /template\/classic \(1\.0\.0, registry: 1\.0\.0 - version unchanged\)/);
    assert.match(output, /cardpart\/foil \(0\.3\.0, unpublished\)/);

    // JSON output preserves structured fields.
    await diff([path.join(cwd, 'extensions')], {
        check: 'https://registry.example',
        json: true,
        fetcher
    });
    const parsed = JSON.parse(logs.mock.calls.at(-1).arguments[0]);
    assert.equal(parsed.registry, 'https://registry.example');
    assert.equal(parsed.changed.length, 3);
});

test('fetchCatalog uses env/default origin and reports network errors', async t => {
    setEnvironment(t, 'CMPACK_REGISTRY', 'http://127.0.0.1:4000');
    const { origin, catalog } = await fetchCatalog(undefined, async () =>
        new Response(JSON.stringify({}), { status: 200 })
    );
    assert.equal(origin, 'http://127.0.0.1:4000');
    assert.equal(catalog.size, 0);

    await assert.rejects(
        () => fetchCatalog('https://unreachable.example', async () => { throw new Error('ECONNREFUSED'); }),
        /Could not reach https:\/\/unreachable\.example/
    );
});

test('diff fails clearly for non-git repos, missing tags, invalid refs, and external paths', async t => {
    const nonGit = workspace(t);
    writeFiles(nonGit, { 'game.json': JSON.stringify({ id: 'standalone', version: '1.0.0' }) });
    await assert.rejects(() => diff([nonGit]), /Not a git repository/);

    const untagged = workspace(t);
    initRepo(untagged, { 'game.json': JSON.stringify({ id: 'untagged', version: '1.0.0' }) });
    await assert.rejects(() => diff([untagged]), /No git tags found/);
    await assert.rejects(() => diff([untagged], { since: 'nonexistent-ref' }), /Invalid git ref: nonexistent-ref/);

    const { cwd } = createSampleRepo(t);
    await assert.rejects(
        () => diff([path.join(cwd, 'extensions/games/magic'), nonGit]),
        /outside the git repository/
    );
});

test('CLI diff supports positional paths, --check with or without URL, and --json', async t => {
    const { cwd } = createSampleRepo(t);
    writeFiles(cwd, {
        'extensions/games/magic/game.json': JSON.stringify({ id: 'magic', version: '0.2.0' })
    });
    git(cwd, 'add', '.');
    git(cwd, 'commit', '-m', 'Update magic');

    const server = http.createServer((req, res) => {
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({
            extensions: [{ id: 'magic', metadata: { version: '0.1.0' } }],
            nextOffset: null
        }));
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(() => new Promise(resolve => server.close(resolve)));
    const registryUrl = `http://127.0.0.1:${server.address().port}`;

    // Basic CLI diff from cwd
    let result = cli(cwd, 'diff');
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /game\/magic \(0\.2\.0\)/);

    // --check followed by a local directory path disambiguates path from URL
    setEnvironment(t, 'CMPACK_REGISTRY', registryUrl);
    result = await cliAsync(cwd, 'diff', '--check', 'extensions', '--json');
    assert.equal(result.status, 0, result.stderr);
    const json = JSON.parse(result.stdout);
    assert.equal(json.registry, registryUrl);
    assert.equal(json.changed[0].registryVersion, '0.1.0');

    // --check with explicit URL argument
    result = await cliAsync(cwd, 'diff', '--check', registryUrl, '--since', 'v0.1.0');
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /game\/magic \(0\.2\.0, registry: 0\.1\.0\)/);
});

test('formatDiffReport handles singular extension summary', () => {
    const text = formatDiffReport({
        baseline: { ref: 'v1.0.0', commit: 'abcdef1234567' },
        totalExtensions: 1,
        changed: [{
            id: 'solo',
            type: 'game',
            version: '1.0.0',
            path: '.',
            dirty: false,
            commits: [{ sha: '1234567', message: 'Solo change' }]
        }]
    });
    assert.match(text, /1 of 1 extension changed\./);
});
