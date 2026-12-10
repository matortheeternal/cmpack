import { unzipSync } from 'fflate';
import semver from 'semver';

export const maxPackageSize = 300 * 1024 * 1024;
const manifests = {
    'module.json': { type: 'cardpart', folder: 'cardparts' },
    'exporter.json': { type: 'exporter', folder: 'exporters' },
    'template.json': { type: 'template', folder: 'templates' },
    'game.json': { type: 'game', folder: 'games' },
    'cardskin.json': { type: 'cardskin', folder: 'cardskins' }
};
const validId = value =>
    typeof value === 'string' &&
    value.length <= 180 &&
    /^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/.test(value);

class ArchiveInventory {
    paths = new Set();
    expanded = 0;

    track(file) {
        if (this.paths.has(file.name)) throw new Error('Duplicate archive entry.');
        this.paths.add(file.name);
        this.expanded += file.originalSize;
        if (this.paths.size > 10000 || this.expanded > maxPackageSize)
            throw new Error('Package exceeds archive expansion limits.');
    }

    readManifests(bytes) {
        if (!bytes.length || bytes.length > maxPackageSize)
            throw new Error('Package must be between 1 byte and 300 MiB.');
        return unzipSync(bytes, {
            filter: file => {
                this.track(file);
                return isManifest(file);
            }
        });
    }
}

function isManifest(file) {
    const filename = file.name.split('/').at(-1);
    if (!Object.hasOwn(manifests, filename)) return false;
    if (file.originalSize > 1024 * 1024)
        throw new Error('Manifest exceeds 1 MiB.');
    return true;
}

function readManifest(files) {
    const candidates = Object.keys(files);
    if (candidates.length !== 1)
        throw new Error(
            'Publish exactly one extension per package; bundles are not supported.'
        );
    const path = candidates[0];
    const filename = path.split('/').at(-1);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(files[path]);
    const metadata = JSON.parse(text);
    return { path, filename, metadata, ...manifests[filename] };
}

function validateIdentity(metadata) {
    if (!metadata || !validId(metadata.id))
        throw new Error('Manifest has an invalid extension ID.');
    if (metadata.gameId !== undefined && !validId(metadata.gameId))
        throw new Error('Manifest has an invalid gameId.');
}

function normalizeVersion(value) {
    if (typeof value !== 'string')
        throw new Error('Manifest version must be a string.');
    const version = /^\d+\.\d+$/.test(value) ? value + '.0' : value;
    const normalized = semver.valid(version);
    if (!normalized || version !== normalized)
        throw new Error(
            'Manifest version must be semver (legacy major.minor is also accepted).'
        );
    return version;
}

function validateDirectory({ metadata, folder, filename, path }, paths) {
    const prefix = metadata.gameId ? metadata.gameId + '/' : '';
    const root = `${prefix}${folder}/${metadata.id}/`;
    if (path !== root + filename || [...paths].some(name => !name.startsWith(root)))
        throw new Error('Archive files must use the canonical extension directory.');
}

export default function inspectPackage(bytes) {
    const inventory = new ArchiveInventory();
    const manifest = readManifest(inventory.readManifests(bytes));
    validateIdentity(manifest.metadata);
    const version = normalizeVersion(manifest.metadata.version);
    validateDirectory(manifest, inventory.paths);
    return { extensionId: manifest.metadata.id, type: manifest.type, version };
}
