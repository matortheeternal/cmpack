import applicationPrompt from './registry/applicationPrompt.js';
import { createRegistryClient } from './registry/RegistryClient.js';

export default async function requestAccess(options = {}) {
    const details = await applicationPrompt(options);
    const client = await createRegistryClient(options);
    const application = await client.request('/v1/access-requests', {
        method: 'POST',
        body: { ...details, publicKey: client.key.publicKey }
    });
    console.log(`Access request: ${application.id}`);
    console.log(`Status: ${application.state}`);
    if (application.notes) console.log(`Review notes: ${application.notes}`);
    if (application.state === 'pending')
        console.log('An administrator will review your application.');
    return application;
}
