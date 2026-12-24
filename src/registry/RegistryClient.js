import os from 'node:os';
import { join } from 'node:path';
import { loadPublishingKey } from './publishingKey.js';
import { signRequest } from './signRequest.js';

const errorHelp = {
    access_pending: 'Your access request is awaiting administrator approval.',
    access_rejected:
        'Your access request was rejected. Contact the registry administrator.',
    access_unknown: 'Run cmpack request-access before publishing.',
    key_revoked:
        'This key was revoked. Select another approved key with --key-dir or contact the administrator.',
    publisher_suspended:
        'Your publisher account is suspended. Contact the administrator.',
    ownership: 'This extension belongs to another publisher. Check the manifest ID.',
    extension_reserved: 'This extension ID is reserved by another publisher.',
    duplicate_version:
        'This version was already released. Increment the manifest version and rebuild.',
    conflict:
        'This version is reserved or already exists. Check your submissions before retrying.',
    upload_expired:
        'The upload slot expired. Ask the administrator to clean up expired uploads, then retry with a new --idempotency-key.',
    idempotency_conflict: 'Use a new --idempotency-key for a different submission.',
    invalid_package: 'Fix the package manifest or archive, then rebuild it.'
};

export const DEFAULT_REGISTRY = 'https://cm-registry.fly.dev';

export function registryOrigin(value) {
    const url = new URL(value);
    validateProtocol(url);
    if (url.pathname !== '/' || url.search || url.hash || url.username || url.password)
        throw new Error(
            'Registry URL must be an origin without a path, query, or credentials.'
        );
    return url.origin;
}

function validateProtocol(url) {
    if (url.protocol === 'https:') return;
    const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.protocol !== 'http:' || !isLoopback)
        throw new Error('The registry must use HTTPS, except for local loopback HTTP.');
}

export default class RegistryClient {
    constructor(origin, key, fetcher = fetch) {
        this.origin = registryOrigin(origin);
        this.key = key;
        this.fetch = fetcher;
    }

    async request(
        path,
        { method = 'GET', body, idempotencyKey = crypto.randomUUID() } = {}
    ) {
        const request = await signRequest(
            new Request(this.origin + path, requestOptions(method, body)),
            this.key,
            idempotencyKey
        );
        const response = await this.send(request);
        return readResponse(response);
    }

    async send(request) {
        try {
            return await this.fetch(request, { signal: AbortSignal.timeout(30000) });
        } catch {
            throw new Error(
                `Could not reach ${this.origin}. Check --registry and retry; `
                    + 'your publishing key and existing submission are preserved.'
            );
        }
    }
}

function requestOptions(method, body) {
    const isBinary = body instanceof Uint8Array;
    const headers = {
        'content-type': isBinary ? 'application/octet-stream' : 'application/json'
    };
    const options = { method, headers, redirect: 'error' };
    if (body !== undefined) options.body = isBinary ? body : JSON.stringify(body);
    return options;
}

async function readResponse(response) {
    let result;
    try {
        result = await response.json();
    } catch {
        throw new Error(`Registry returned invalid JSON (HTTP ${response.status}).`);
    }
    if (response.ok) return result;
    throw registryError(result?.error);
}

function registryError(error) {
    const code = error?.code ?? 'registry_error';
    const message = errorHelp[code] ?? error?.message ?? 'Registry request failed.';
    return Object.assign(new Error(`${code}: ${message}`), { code });
}

export async function createRegistryClient(options) {
    const origin = registryOrigin(
        options.registry ?? process.env.CMPACK_REGISTRY ?? DEFAULT_REGISTRY
    );
    const directory
        = options.keyDir
        ?? process.env.CMPACK_KEY_DIR
        ?? join(os.homedir(), '.config', 'cmpack');
    const key = await loadPublishingKey(directory);
    return new RegistryClient(origin, key);
}

export async function fetchCatalog(originOption, fetcher = fetch) {
    const origin = registryOrigin(
        originOption ?? process.env.CMPACK_REGISTRY ?? DEFAULT_REGISTRY
    );
    const catalog = new Map();
    let offset = 0;
    while (offset !== null) {
        let response;
        try {
            response = await fetcher(
                `${origin}/v1/extensions?limit=100&offset=${offset}`,
                { redirect: 'error', signal: AbortSignal.timeout(30000) }
            );
        } catch {
            throw new Error(`Could not reach ${origin}. Check the registry URL and retry.`);
        }
        const result = await readResponse(response);
        for (const item of result.extensions ?? []) {
            catalog.set(item.id, {
                version: item.metadata?.version ?? null,
                updated: item.updated ?? null
            });
        }
        offset = result.nextOffset ?? null;
    }
    return { origin, catalog };
}
