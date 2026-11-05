import fs from 'node:fs';
import inspectPackage, { maxPackageSize } from './registry/inspectPackage.js';
import { createRegistryClient } from './registry/RegistryClient.js';
import { sha256 } from './registry/signRequest.js';

export function readPackage(archivePath) {
    if (fs.statSync(archivePath).size > maxPackageSize)
        throw new Error('Package exceeds 300 MiB.');
    const bytes = new Uint8Array(fs.readFileSync(archivePath));
    return { bytes, metadata: inspectPackage(bytes), digest: sha256(bytes) };
}

function reserveSubmission(client, { bytes, metadata, digest }, options) {
    return client.request('/v1/submissions', {
        method: 'POST',
        idempotencyKey: options.idempotencyKey ?? `publish-${digest}`,
        body: { ...metadata, sha256: digest, size: bytes.length }
    });
}

function validateUploadPath(slot) {
    if (slot.state !== 'awaiting_upload')
        throw new Error(`Submission is ${slot.state}.`);
    const uploadPath = `/v1/submissions/${encodeURIComponent(slot.id)}/artifact`;
    if (slot.uploadPath !== uploadPath)
        throw new Error('Registry returned an invalid upload path.');
    return uploadPath;
}

async function uploadSubmission(client, slot, bytes) {
    const uploadPath = validateUploadPath(slot);
    try {
        await client.request(uploadPath, { method: 'PUT', body: bytes });
        const submission = await client.request(
            `/v1/submissions/${encodeURIComponent(slot.id)}/finalize`,
            { method: 'POST', body: {} }
        );
        console.log(`The package has been submitted and is pending review.`);
        return submission;
    } catch (error) {
        throw new Error(
            `Submission ${slot.id}: ${error.message} `
            + 'Publish again to resume your submission.'
        );
    }
}

export default async function publish(archivePath, options = {}) {
    const archive = readPackage(archivePath);
    const client = await createRegistryClient(options);
    const slot = await reserveSubmission(client, archive, options);
    console.log(`Submission: ${slot.id}`);
    if (['pending_review', 'approved'].includes(slot.state)) {
        console.log(`Status: ${slot.state}`);
        return slot;
    }
    return uploadSubmission(client, slot, archive.bytes);
}
