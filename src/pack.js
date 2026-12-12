import fs from 'node:fs';
import path from 'node:path';
import { zipSync } from 'fflate';
import sanitize from 'sanitize-filename';

const WINDOWS_RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;
const TRAILING_DOT_OR_SPACE = /[. ]$/;
const UNSAFE_PATH_CHARS = /[<>:"|?*\x00-\x1f\x7f]/;

const extensionMetadataFilenames = {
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

function displayPath(filePath) {
    const relative = path.relative(process.cwd(), filePath);
    return relative && !relative.startsWith('..') && !path.isAbsolute(relative)
        ? relative
        : filePath;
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

function isExcludedPath(localPath) {
    const parts = localPath.split('/');
    return parts.some(part => part === 'node_modules' || part.startsWith('.'))
        || localPath.endsWith('.cmpkg');
}

function normalizeFilePattern(pattern, extension) {
    if (typeof pattern !== 'string' || !pattern.trim())
        throw new Error(`Extension "${extension.metadata.id}" has an invalid "files" entry: ${JSON.stringify(pattern)}`);
    const normalized = path.posix.normalize(pattern.trim().replaceAll('\\', '/')).replace(/\/+$/, '');
    if (path.posix.isAbsolute(normalized) || normalized === '..' || normalized.startsWith('../'))
        throw new Error(`Extension "${extension.metadata.id}" has a "files" entry outside its folder: ${pattern}`);
    return normalized;
}

function getFilePatterns(extension) {
    const { files } = extension.metadata;
    if (files === undefined) return null;
    if (!Array.isArray(files))
        throw new Error(`Extension "${extension.metadata.id}" has a "files" value that is not an array`);
    return files.map(pattern => ({ pattern, normalized: normalizeFilePattern(pattern, extension) }));
}

function matchesFilePattern(localPath, pattern) {
    if (pattern === '.') return true;
    return localPath === pattern
        || localPath.startsWith(pattern + '/')
        || path.posix.matchesGlob(localPath, pattern);
}

function getExtensionFiles(extension) {
    const sourceRoot = path.dirname(extension.filePath);
    const metadataPath = path.basename(extension.filePath);
    const patterns = getFilePatterns(extension);
    const candidates = fs.readdirSync(sourceRoot, { recursive: true })
        .map(localPath => localPath.split(path.sep).join('/'))
        .filter(localPath => !isExcludedPath(localPath))
        .filter(localPath => fs.lstatSync(path.join(sourceRoot, localPath)).isFile());
    if (!patterns) return candidates.sort();
    for (const { pattern, normalized } of patterns) {
        if (!candidates.some(localPath => matchesFilePattern(localPath, normalized)))
            console.warn(`Warning: "files" entry "${pattern}" in ${extension.filePath} matched no files.`);
    }
    return candidates
        .filter(localPath => localPath === metadataPath
            || patterns.some(({ normalized }) => matchesFilePattern(localPath, normalized)))
        .sort();
}

function addExtensionEntries(entries, extension) {
    const sourceRoot = path.dirname(extension.filePath);
    const targetRoot = getCanonicalExtensionPath(extension);
    for (const localPath of getExtensionFiles(extension)) {
        const sourcePath = path.join(sourceRoot, ...localPath.split('/'));
        entries[path.posix.join(targetRoot, localPath)] = new Uint8Array(fs.readFileSync(sourcePath));
    }
}

function formatSize(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MiB`;
}

function validatePathSegment(segment, entryPath) {
    if (WINDOWS_RESERVED_NAME.test(segment))
        throw new Error(`Archive path "${entryPath}" uses Windows reserved name "${segment}".`);
    if (TRAILING_DOT_OR_SPACE.test(segment))
        throw new Error(`Archive path "${entryPath}" has a trailing dot or space in "${segment}".`);
    if (UNSAFE_PATH_CHARS.test(segment))
        throw new Error(`Archive path "${entryPath}" contains a cross-platform unsafe character in "${segment}".`);
}

function validateArchivePaths(entryPaths) {
    const seenFiles = new Map();
    const seenDirs = new Map();
    for (const entryPath of entryPaths) {
        const lower = entryPath.toLowerCase();
        const existingFile = seenFiles.get(lower);
        if (existingFile && existingFile !== entryPath)
            throw new Error(`Case-conflicting archive paths: "${existingFile}" and "${entryPath}".`);
        seenFiles.set(lower, entryPath);

        const segments = entryPath.split('/');
        for (const segment of segments) validatePathSegment(segment, entryPath);

        let prefix = '';
        for (let i = 0; i < segments.length - 1; i++) {
            prefix = prefix ? `${prefix}/${segments[i]}` : segments[i];
            const lowerDir = prefix.toLowerCase();
            const existingDir = seenDirs.get(lowerDir);
            if (existingDir && existingDir !== prefix) {
                throw new Error(
                    `Case-conflicting archive directories: "${existingDir}" and "${prefix}" (from "${entryPath}").`
                );
            }
            seenDirs.set(lowerDir, prefix);
        }
    }
}

function printDryRun(filename, extensions) {
    const planned = [];
    for (const extension of extensions) {
        const sourceRoot = path.dirname(extension.filePath);
        const targetRoot = getCanonicalExtensionPath(extension);
        for (const localPath of getExtensionFiles(extension)) {
            planned.push({
                entryPath: path.posix.join(targetRoot, localPath),
                sourcePath: path.join(sourceRoot, ...localPath.split('/'))
            });
        }
    }
    validateArchivePaths(planned.map(item => item.entryPath));
    console.log(`Would package archive ${filename}`);
    let total = 0;
    for (const { entryPath, sourcePath } of planned) {
        const size = fs.statSync(sourcePath).size;
        total += size;
        console.log(`  ${formatSize(size).padStart(10)}  ${entryPath}`);
    }
    console.log(`  ${planned.length} files, ${formatSize(total)} uncompressed`);
}

function createArchive(outputFileName, extensions) {
    const entries = {};
    for (const extension of extensions) addExtensionEntries(entries, extension);
    validateArchivePaths(Object.keys(entries));
    const archive = zipSync(entries, { level: 6 });
    fs.writeFileSync(outputFileName, archive);
}

function packIndividually(extensions, options) {
    const directory = path.resolve(options.output ?? '.');
    const filenames = extensions.map(extension =>
        path.join(directory, getExtensionArchiveName(extension)));
    if (new Set(filenames.map(name => name.toLowerCase())).size !== filenames.length)
        throw new Error('Extension IDs produce colliding archive filenames. Rename the IDs before packaging.');
    if (options.dryRun) {
        for (const [index, extension] of extensions.entries()) printDryRun(filenames[index], [extension]);
        return filenames;
    }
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
    if (options.dryRun) {
        printDryRun(filename, extensions);
        return filename;
    }
    if (fs.existsSync(filename) && !options.force)
        throw new Error(`Archive ${filename} exists. Use --force to overwrite.`);
    createArchive(filename, extensions);
    console.log(`Packaged archive ${filename}`);
    return filename;
}
