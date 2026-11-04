import { createHash } from 'node:crypto';
import { createSignature, appendSignature, webcrypto } from 'http-message-sig';

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export async function signRequest(request, key, idempotencyKey) {
    const body = await request.clone().arrayBuffer();
    const digest = createHash('sha256').update(Buffer.from(body)).digest('base64');
    const headers = new Headers(request.headers);
    headers.set('content-digest', `sha-256=:${digest}:`);
    headers.set('idempotency-key', idempotencyKey);
    request = new Request(request, { headers });
    const created = Math.floor(Date.now() / 1000);
    const signature = await createSignature(request, {
        label: 'sig1',
        components: [
            '@method',
            '@target-uri',
            'content-digest',
            'content-type',
            'idempotency-key'
        ],
        parameters: {
            created,
            expires: created + 300,
            nonce: crypto.randomUUID(),
            keyid: key.fingerprint,
            alg: 'ed25519'
        },
        signer: webcrypto.signer(key.privateKey)
    });
    return new Request(request, { headers: appendSignature(headers, signature) });
}
