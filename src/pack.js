import fs from 'node:fs';
import path from 'node:path';
import { zipSync } from 'fflate';
import sanitize from 'sanitize-filename';

const extensionMetadataFilenames = {
    'module.json': 'cardparts',
    'exporter.json': 'exporters',
    'game.json': 'games',
    'template.json': 'templates'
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

function getExtensionsInFolder(folderPath) {
    const localPaths = fs.readdirSync(folderPath);
    for (const localPath of localPaths) {
        const fileOrFolderPath = path.join(folderPath, localPath);
        if (isExtension(fileOrFolderPath))
            return [trackExtension(fileOrFolderPath)];
    }
    return localPaths.map(localPath => {
        const fileOrFolderPath = path.join(folderPath, localPath);
        return isFolder(fileOrFolderPath)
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

function validateUniqueExtensions(extensions) {
    const seenIds = new Set();
    for (const extension of extensions) {
        const id = extension.metadata.id;
        if (seenIds.has(id))
            throw new Error(`Duplicate extension id "${id}" found.`);
        seenIds.add(id);
    }
}

function getExtensionArchiveName(extension, options) {
    const name = extension?.metadata?.name || options.name;
    const version = extension?.metadata?.version || options.packageVersion;
    if (!name)
        throw new Error(`You must provide a name with --name`);
    if (!version)
        throw new Error(`You must provide a version with --package-version`);
    return sanitize(`${name}-${version}.cmpkg`, { replacement: '-' });
}

function getOutputFilename(extensions, options) {
    const singleExtension = extensions.length === 1 ? extensions[0] : null;
    return getExtensionArchiveName(singleExtension, options);
}

function getCanonicalExtensionPath(extension) {
    const pathParts = [extension.extensionFolder, ...extension.metadata.id.split('/')];
    if (extension.metadata.gameId) pathParts.unshift(extension.metadata.gameId);
    return path.posix.join(...pathParts);
}

function getExtensionFiles(sourcePath) {
    return fs.readdirSync(sourcePath, { recursive: true })
        .filter(localPath => fs.lstatSync(path.join(sourcePath, localPath)).isFile());
}

function createArchive(outputFileName, extensions) {
    const entries = {};
    for (const extension of extensions) {
        const extensionSourcePath = path.dirname(extension.filePath);
        const extensionTargetPath = getCanonicalExtensionPath(extension);
        const extensionFiles = getExtensionFiles(extensionSourcePath);
        for (const localPath of extensionFiles) {
            const sourcePath = path.join(extensionSourcePath, localPath);
            const targetPath = path.posix.join(
                extensionTargetPath,
                ...localPath.split(path.sep)
            );
            const buffer = fs.readFileSync(sourcePath);
            entries[targetPath] = new Uint8Array(buffer);
        }
    }
    const archive = zipSync(entries, { level: 6 });
    fs.writeFileSync(outputFileName, archive);
}

export default function pack(paths, options = {}) {
    verifyPathsExist(paths);
    const extensions = paths.map(getExtensionsFromPath).flat().filter(Boolean);
    if (!extensions.length)
        throw new Error('No extensions found at ' + paths.join(", "));
    validateUniqueExtensions(extensions);
    const filename = options.output || getOutputFilename(extensions, options);
    if (fs.existsSync(filename) && !options.force)
        throw new Error(`Archive ${filename} exists. Use --force to overwrite.`);
    createArchive(filename, extensions);
    console.log(`Packaged archive ${filename}`);
    return filename;
}
