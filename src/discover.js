import fs from 'node:fs';
import path from 'node:path';

export const extensionMetadataFilenames = {
    'module.json': 'cardparts',
    'exporter.json': 'exporters',
    'game.json': 'games',
    'template.json': 'templates',
    'cardskin.json': 'cardskins'
};

function verifyPathsExist(paths) {
    for (const inputPath of paths) {
        if (!fs.existsSync(inputPath))
            throw new Error(`Path does not exist: ${inputPath}`);
    }
}

function isFolder(folderPath) {
    const stats = fs.lstatSync(folderPath);
    return stats.isDirectory();
}

function isExtension(filePath) {
    const filename = path.basename(filePath);
    return Object.hasOwn(extensionMetadataFilenames, filename);
}

function loadExtensionMetadata(filePath) {
    const text = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(text);
}

function trackExtension(filePath) {
    const metadata = loadExtensionMetadata(filePath);
    if (!metadata.id) throw new Error(`Extension at "${filePath}" has no ID`);
    const filename = path.basename(filePath);
    const extensionFolder = extensionMetadataFilenames[filename];
    return { metadata, filePath, extensionFolder };
}

// Folders skipped while discovering extensions: dependencies, VCS data, and
// hidden build output (e.g. Electron Forge's dist/.fr-* staging folders),
// which can hold stale copies of extensions. Explicitly passed paths are
// always searched.
function isIgnoredFolderName(name) {
    return name === 'node_modules' || name.startsWith('.');
}

function getExtensionsInFolder(folderPath) {
    const localPaths = fs.readdirSync(folderPath);
    for (const localPath of localPaths) {
        const fileOrFolderPath = path.join(folderPath, localPath);
        if (isExtension(fileOrFolderPath))
            return [trackExtension(fileOrFolderPath)];
    }
    return localPaths.map(localPath => {
        const fileOrFolderPath = path.join(folderPath, localPath);
        return !isIgnoredFolderName(localPath) && isFolder(fileOrFolderPath)
            ? getExtensionsInFolder(fileOrFolderPath)
            : [];
    }).flat().filter(Boolean);
}

function getExtensionsFromPath(fileOrFolderPath) {
    if (isExtension(fileOrFolderPath))
        return trackExtension(fileOrFolderPath);
    if (isFolder(fileOrFolderPath))
        return getExtensionsInFolder(fileOrFolderPath);
    console.warn('No extensions found at ', fileOrFolderPath);
}

export function displayPath(filePath) {
    const relative = path.relative(process.cwd(), filePath);
    return relative && !relative.startsWith('..') && !path.isAbsolute(relative)
        ? relative
        : filePath;
}

export function isExcludedPath(localPath) {
    const parts = localPath.split('/');
    return parts.some(part => part === 'node_modules' || part.startsWith('.'))
        || localPath.endsWith('.cmpkg');
}

function validateUniqueExtensions(extensions) {
    const seenPaths = new Map();
    for (const extension of extensions) {
        const id = extension.metadata.id;
        if (seenPaths.has(id)) {
            throw new Error(
                `Duplicate extension id "${id}" found in `
                + `${displayPath(seenPaths.get(id))} and ${displayPath(extension.filePath)}.`
            );
        }
        seenPaths.set(id, extension.filePath);
    }
}

export function discoverExtensions(paths) {
    verifyPathsExist(paths);
    const extensions = paths.map(getExtensionsFromPath).flat().filter(Boolean);
    if (!extensions.length)
        throw new Error('No extensions found at ' + paths.join(', '));
    validateUniqueExtensions(extensions);
    return extensions;
}
