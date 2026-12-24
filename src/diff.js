import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { discoverExtensions, displayPath, isExcludedPath } from './discover.js';
import { fetchCatalog } from './registry/RegistryClient.js';

function runGit(cwd, args) {
    return execFileSync('git', args, {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe']
    });
}

function getRepoRoot(startDir) {
    try {
        const root = runGit(startDir, ['rev-parse', '--show-toplevel']).trim();
        return fs.realpathSync(root);
    } catch {
        throw new Error('Not a git repository (or git is not available).');
    }
}

function resolveBaseline(repoRoot, since) {
    if (since) {
        try {
            const commit = runGit(repoRoot, ['rev-parse', '--verify', `${since}^{commit}`]).trim();
            return { ref: since, commit };
        } catch {
            throw new Error(`Invalid git ref: ${since}`);
        }
    }
    let tag;
    try {
        tag = runGit(repoRoot, ['describe', '--tags', '--abbrev=0']).trim();
    } catch {
        throw new Error('No git tags found. Pass --since <ref> to specify a baseline commit or tag.');
    }
    const commit = runGit(repoRoot, ['rev-parse', '--verify', `${tag}^{commit}`]).trim();
    return { ref: tag, commit };
}

function getExtensionCommits(repoRoot, baselineCommit, relDir, includeMerges) {
    const args = ['log'];
    if (!includeMerges) args.push('--no-merges');
    args.push('--format=%h%x1f%s', `${baselineCommit}..HEAD`, '--', relDir);
    const output = runGit(repoRoot, args).trim();
    if (!output) return [];
    return output.split('\n').map(line => {
        const separator = line.indexOf('\x1f');
        return {
            sha: line.slice(0, separator),
            message: line.slice(separator + 1)
        };
    });
}

function hasUncommittedChanges(repoRoot, relDir) {
    const output = runGit(repoRoot, ['status', '--porcelain=v1', '-uall', '-z', '--', relDir]);
    if (!output) return false;
    const tokens = output.split('\0').filter(Boolean);
    for (let i = 0; i < tokens.length; i++) {
        const entry = tokens[i];
        const status = entry.slice(0, 2);
        const filePath = entry.slice(3);
        if (status.includes('R') || status.includes('C')) i++;
        const localPath = relDir === '.'
            ? filePath
            : filePath.startsWith(relDir + '/')
                ? filePath.slice(relDir.length + 1)
                : filePath;
        if (!isExcludedPath(localPath)) return true;
    }
    return false;
}

function toRepoRelativeDir(repoRoot, extension) {
    const dir = fs.realpathSync(path.dirname(path.resolve(extension.filePath)));
    const relative = path.relative(repoRoot, dir);
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
        throw new Error(
            `Extension "${extension.metadata.id}" at ${displayPath(extension.filePath)} is outside the git repository.`
        );
    }
    return relative ? relative.split(path.sep).join('/') : '.';
}

function formatVersionInfo(item, checkedRegistry) {
    const local = item.version ?? 'unversioned';
    if (!checkedRegistry) return `(${local})`;
    if (item.registryVersion === null) return `(${local}, unpublished)`;
    if (item.registryVersion === item.version)
        return `(${local}, registry: ${item.registryVersion} - version unchanged)`;
    return `(${local}, registry: ${item.registryVersion})`;
}

export function formatDiffReport(report) {
    const shortCommit = report.baseline.commit.slice(0, 7);
    const header = report.baseline.ref === report.baseline.commit || report.baseline.ref === shortCommit
        ? `Changes since ${shortCommit}:`
        : `Changes since ${report.baseline.ref} (${shortCommit}):`;
    const lines = [header, ''];
    const checkedRegistry = report.registry !== undefined;

    if (!report.changed.length) {
        const noun = report.totalExtensions === 1 ? 'extension' : 'extensions';
        lines.push(`No extension changes found (${report.totalExtensions} ${noun} checked).`);
        return lines.join('\n');
    }

    for (const item of report.changed) {
        const versionInfo = formatVersionInfo(item, checkedRegistry);
        lines.push(`${item.type}/${item.id} ${versionInfo}  ${item.path}`);
        for (const commit of item.commits) {
            lines.push(`  ${commit.sha} ${commit.message}`);
        }
        if (item.dirty) {
            lines.push('  (uncommitted changes)');
        }
        lines.push('');
    }

    const noun = report.totalExtensions === 1 ? 'extension' : 'extensions';
    lines.push(`${report.changed.length} of ${report.totalExtensions} ${noun} changed.`);
    return lines.join('\n');
}

export default async function diff(paths, options = {}) {
    const extensions = discoverExtensions(paths);
    const firstDir = fs.realpathSync(path.dirname(path.resolve(extensions[0].filePath)));
    const repoRoot = getRepoRoot(firstDir);
    const baseline = resolveBaseline(repoRoot, options.since);

    let catalog = null;
    let registry = undefined;
    if (options.check) {
        const originOption = typeof options.check === 'string' ? options.check : undefined;
        const result = await fetchCatalog(originOption, options.fetcher);
        catalog = result.catalog;
        registry = result.origin;
    }

    const changed = [];
    for (const extension of extensions) {
        const relDir = toRepoRelativeDir(repoRoot, extension);
        const commits = getExtensionCommits(repoRoot, baseline.commit, relDir, Boolean(options.includeMerges));
        const dirty = hasUncommittedChanges(repoRoot, relDir);
        if (!commits.length && !dirty) continue;

        const item = {
            id: extension.metadata.id,
            type: extension.extensionFolder.slice(0, -1),
            version: extension.metadata.version ?? null,
            path: displayPath(path.dirname(extension.filePath)),
            dirty,
            commits
        };
        if (catalog) {
            item.registryVersion = catalog.get(extension.metadata.id)?.version ?? null;
        }
        changed.push(item);
    }

    changed.sort((a, b) => a.path.localeCompare(b.path) || a.id.localeCompare(b.id));

    const report = {
        baseline,
        ...(registry ? { registry } : {}),
        totalExtensions: extensions.length,
        changed
    };

    console.log(options.json ? JSON.stringify(report, null, 2) : formatDiffReport(report));
    return report;
}
