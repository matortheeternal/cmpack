#!/usr/bin/env node

import fs from 'node:fs';
import { cac } from 'cac';
import pkg from '../package.json' with { type: 'json' };

import pack from '../src/pack.js';
import diff from '../src/diff.js';
import createExtension, { extensionTypes } from '../src/createExtension.js';
import requestAccess from '../src/requestAccess.js';
import publish from '../src/publish.js';
import publishIndividually from '../src/publishIndividually.js';

const cli = cac('cmpack');

function addPackOptions(command) {
    return command
        .option('-o, --output <path>', 'Output directory (archive basename with --bundle)')
        .option('--bundle', 'Create one combined archive (pack only)')
        .option('-f, --force', 'Overwrite existing archives');
}

async function packCommand(paths, options) {
    await pack(paths.length ? paths : ['.'], { ...options, individual: !options.bundle });
}

// Default command: pack
addPackOptions(cli.command('[...paths]', 'Create a .cmpkg archive for each extension'))
    .option('--dry-run', 'List the files each archive would contain without writing it')
    .action(packCommand);

// Explicit pack command
addPackOptions(cli.command('pack [...paths]', 'Create a .cmpkg archive for each extension'))
    .option('--dry-run', 'List the files each archive would contain without writing it')
    .action(packCommand);

// Show extension changes from git history
cli.command('diff [...paths]', 'Show extension changes since a git ref')
    .option('--since <ref>', 'Git ref to compare from (default: latest reachable tag)')
    .option('--check [origin]', 'Compare local versions against the registry catalog')
    .option('--json', 'Output report as JSON')
    .option('--include-merges', 'Include merge commits')
    .action(async (paths, options) => {
        let targetPaths = paths;
        let check = options.check;
        if (typeof check === 'string' && !check.includes('://') && fs.existsSync(check)) {
            targetPaths = [check, ...paths];
            check = true;
        }
        await diff(targetPaths.length ? targetPaths : ['.'], { ...options, check });
    });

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
    addPackOptions(cli.command('publish [source]', 'Submit an archive or discover and submit extensions separately'))
)
    .option(
        '--idempotency-key <key>',
        'Explicit retry identity for a replacement submission'
    )
    .action(async (source, options) => {
        if (options.bundle)
            throw new Error('The registry accepts one extension per archive. Use pack --bundle for local bundles.');
        if (source?.endsWith('.cmpkg')) {
            await publish(source, options);
            return;
        }
        await publishIndividually([source ?? '.'], options);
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
