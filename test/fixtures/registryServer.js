// HTTP contract fixture. Full cm-registry integration is exercised separately.
import http from 'node:http';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { verifySignature, webcrypto } from 'http-message-sig';
const keys = new Map();
const nonces = new Set();
const server = http.createServer(async (incoming, outgoing) => {
    try {
        const chunks = [];
        for await (const chunk of incoming) chunks.push(chunk);
        const body = Buffer.concat(chunks);
        const origin = `http://127.0.0.1:${server.address().port}`;
        const request = new Request(origin + incoming.url, {
            method: incoming.method,
            headers: incoming.headers,
            ...(['GET', 'HEAD'].includes(incoming.method) ? {} : { body })
        });
        let details;
        if (incoming.url === '/v1/access-requests') {
            details = JSON.parse(body);
            const raw = Buffer.from(details.publicKey, 'base64');
            details.existing = keys.has(createHash('sha256').update(raw).digest('hex'));
            keys.set(createHash('sha256').update(raw).digest('hex'), raw);
        }
        const signature = await verifySignature(request, {
            label: 'sig1',
            policy: {
                algorithms: ['ed25519'],
                requiredComponents: [
                    '@method',
                    '@target-uri',
                    'content-digest',
                    'content-type',
                    'idempotency-key'
                ],
                requiredParameters: ['created', 'expires', 'nonce', 'keyid', 'alg'],
                maxAge: 300
            },
            resolveVerifier: async candidate =>
                webcrypto.verifier(
                    await crypto.subtle.importKey(
                        'raw',
                        keys.get(candidate.parameters.keyid),
                        'Ed25519',
                        false,
                        ['verify']
                    )
                )
        });
        const nonce = signature.parameters.nonce;
        if (nonces.has(nonce)) throw new Error('Replay');
        nonces.add(nonce);
        if (
            request.headers.get('content-digest')
            !== `sha-256=:${createHash('sha256').update(body).digest('base64')}:`
        )
            throw new Error('Wrong digest');
        if (details && process.env.CMPACK_TEST_APPLICATIONS)
            fs.appendFileSync(process.env.CMPACK_TEST_APPLICATIONS, JSON.stringify(details) + '\n');
        outgoing.setHeader('content-type', 'application/json');
        const results = {
            '/v1/access-requests': { id: 'request-1', state: details?.existing ? 'approved' : 'pending', notes: details?.existing ? 'Welcome' : null },
            '/v1/submissions': {
                id: 'submission-1',
                state: 'awaiting_upload',
                uploadPath: '/v1/submissions/submission-1/artifact'
            },
            '/v1/submissions/submission-1/artifact': { uploaded: true },
            '/v1/submissions/submission-1/finalize': {
                id: 'submission-1',
                state: 'pending_review'
            }
        };
        outgoing.end(JSON.stringify(results[incoming.url]));
    } catch (error) {
        outgoing.writeHead(401, { 'content-type': 'application/json' });
        outgoing.end(
            JSON.stringify({ error: { code: 'signature', message: error.message } })
        );
    }
});
server.listen(0, '127.0.0.1', () =>
    console.log(`http://127.0.0.1:${server.address().port}`)
);
process.on('SIGTERM', () => server.close(() => process.exit(0)));
