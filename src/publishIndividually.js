import { setTimeout } from 'node:timers/promises';
import pack from './pack.js';
import publish, { readPackage } from './publish.js';

export default async function publishIndividually(paths, options = {}) {
    if (options.idempotencyKey)
        throw new Error('--idempotency-key applies to one archive; pass a .cmpkg file instead of a source folder.');
    const archives = pack(paths, { ...options, individual: true });
    // Validate every archive before creating any remote submissions.
    for (const filename of archives) readPackage(filename);
    let submitted = 0;
    let released = 0;
    for (const filename of archives) {
        // Each new package uses three signed requests; stay below 120 per minute.
        if (submitted + released) await setTimeout(1600);
        console.log(`Publishing ${filename}`);
        try {
            await publish(filename, options);
            submitted++;
        } catch (error) {
            if (error.code === 'duplicate_version') {
                console.log(`Already released: ${filename}; skipping immutable version. Bump its version to publish changes.`);
                released++;
                continue;
            }
            throw new Error(
                `${filename}: ${error.message} `
                + `Processed ${submitted + released} of ${archives.length} archives. `
                + 'Rerun the same command to resume; keep the existing archives.'
            );
        }
    }
    console.log(`Finished: ${submitted} submitted or already pending/approved; ${released} previously released versions skipped.`);
    return { submitted, released };
}
