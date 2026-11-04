#!/usr/bin/env node

import { cac } from 'cac';
import pkg from '../package.json' with { type: 'json' };

import pack from '../src/pack.js';
import createExtension, { extensionTypes } from '../src/createExtension.js';
import requestAccess from '../src/requestAccess.js';
import publish from '../src/publish.js';

const cli = cac('cmpack');

function addPackOptions(command) {
    return command
        .option('-o, --output <path>', 'Output archive path')
        .option('-f, --force', 'Overwrite existing archives');
}

async function packCommand(paths, options) {
    await pack(paths.length ? paths : ['.'], options);
}

// Default command: pack
addPackOptions(cli.command('[...paths]', 'Pack modules into a .cmpkg archive'))
    .action(packCommand);

// Explicit pack command
addPackOptions(cli.command('pack [...paths]', 'Pack modules into a .cmpkg archive'))
    .action(packCommand);

// Create an extension
cli.command(
    'new <type>',
    `Create a new extension (${extensionTypes.join(', ')})`
).action(async (type) => {
    if (!extensionTypes.includes(type))
        throw new Error(`Unknown extension type: ${type}`);
    await createExtension(type);
});

function addRegistryOptions(command) {
    return command
        .option('--registry <origin>', 'Registry origin (or CMPACK_REGISTRY)')
        .option('--key-dir <directory>', 'Publishing key directory (or CMPACK_KEY_DIR)');
}

addRegistryOptions(cli.command('request-access', 'Request publishing access'))
    .option('--name <name>', 'Publisher display name')
    .option('--email <email>', 'Optional contact email')
    .option('--description <text>', 'Extensions you intend to publish')
    .action(requestAccess);

addRegistryOptions(
    addPackOptions(cli.command('publish [archive]', 'Submit a .cmpkg for review'))
)
    .option(
        '--idempotency-key <key>',
        'Explicit retry identity for a replacement submission'
    )
    .action(async (archive, options) => {
        const archivePath = archive ?? (await pack(['.'], options));
        await publish(archivePath, options);
    });

cli.help();
cli.version(pkg.version);

try {
    cli.parse(process.argv, { run: false });
    await cli.runMatchedCommand();
} catch (error) {
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
}
