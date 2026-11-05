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

function getExtensionArchiveName(extension) {
    const type = extension.extensionFolder.slice(0, -1);
    const name = extension.metadata?.id;
    const version = extension.metadata?.version;
    return sanitize(`${type}-${name}-${version}.cmpkg`, { replacement: '-' });
}

function getOutputFilename(extensions, options) {
    if (options.output) return options.output + '.cmpkg';
    if (extensions.length !== 1) {
        throw new Error(
            'When packaging more than one extension you must provide '
            + 'an output path with --output'
        );
    }
    return getExtensionArchiveName(extensions[0]);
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

function addExtensionEntries(entries, extension, outputFileName) {
    const sourceRoot = path.dirname(extension.filePath);
    const targetRoot = getCanonicalExtensionPath(extension);
    for (const localPath of getExtensionFiles(sourceRoot)) {
        const sourcePath = path.join(sourceRoot, localPath);
        if (path.resolve(sourcePath) === path.resolve(outputFileName)) continue;
        const targetPath = path.posix.join(targetRoot, ...localPath.split(path.sep));
        entries[targetPath] = new Uint8Array(fs.readFileSync(sourcePath));
    }
}

function createArchive(outputFileName, extensions) {
    const entries = {};
    for (const extension of extensions) addExtensionEntries(entries, extension, outputFileName);
    const archive = zipSync(entries, { level: 6 });
    fs.writeFileSync(outputFileName, archive);
}

function packIndividually(extensions, options) {
    const directory = path.resolve(options.output ?? '.');
    const filenames = extensions.map(extension =>
        path.join(directory, getExtensionArchiveName(extension)));
    if (new Set(filenames).size !== filenames.length)
        throw new Error('Extension IDs produce colliding archive filenames. Rename the IDs before packaging.');
    fs.mkdirSync(directory, { recursive: true });
    for (const [index, extension] of extensions.entries()) {
        const filename = filenames[index];
        if (fs.existsSync(filename) && !options.force) {
            console.log(`Reusing archive ${filename}; use --force to rebuild changed sources.`);
            continue;
        }
        createArchive(filename, [extension]);
        console.log(`Packaged archive ${filename}`);
    }
    return filenames;
}

export default function pack(paths, options = {}) {
    verifyPathsExist(paths);
    const extensions = paths.map(getExtensionsFromPath).flat().filter(Boolean);
    if (!extensions.length)
        throw new Error('No extensions found at ' + paths.join(", "));
    validateUniqueExtensions(extensions);
    if (options.individual) return packIndividually(extensions, options);
    const filename = getOutputFilename(extensions, options);
    if (fs.existsSync(filename) && !options.force)
        throw new Error(`Archive ${filename} exists. Use --force to overwrite.`);
    createArchive(filename, extensions);
    console.log(`Packaged archive ${filename}`);
    return filename;
}
