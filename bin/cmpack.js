#!/usr/bin/env node

import { cac } from 'cac';
import pkg from '../package.json' with { type: 'json' };

import pack from '../src/pack.js';
import createExtension, { extensionTypes } from '../src/createExtension.js';
import publish from '../src/publish.js';

const cli = cac('cmpack');

function addPackOptions(command) {
    return command
        .option('--name <name>', 'Package name')
        .option('--package-version <version>', 'Package version')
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
cli.command('new <type>', `Create a new extension (${extensionTypes.join(', ')})`)
    .action(async (type) => {
        if (!extensionTypes.includes(type))
            throw new Error(`Unknown extension type: ${type}`);
        await createExtension(type);
    });

// Publish a package
addPackOptions(cli.command('publish [archive]', 'Publish a .cmpkg archive'))
    .action(async (archive, options) => {
        const archivePath = archive ?? await pack(['.'], options);
        await publish(archivePath);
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
