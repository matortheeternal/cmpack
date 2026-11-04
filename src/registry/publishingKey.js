import fs from 'node:fs';
import { resolve, join } from 'node:path';
import { sha256 } from './signRequest.js';

async function generateKey() {
    const pair = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
    return {
        publicKey: Buffer.from(
            await crypto.subtle.exportKey('raw', pair.publicKey)
        ).toString('base64'),
        privateKey: Buffer.from(
            await crypto.subtle.exportKey('pkcs8', pair.privateKey)
        ).toString('base64')
    };
}

function readKey(path) {
    const stat = fs.lstatSync(path);
    if (!stat.isFile() || stat.isSymbolicLink())
        throw new Error('Publishing key must be a regular file, not a symlink.');
    fs.chmodSync(path, 0o600);
    return JSON.parse(fs.readFileSync(path, 'utf8'));
}

async function importKey(saved, path) {
    const bytes = Buffer.from(saved.publicKey, 'base64');
    const publicKey = await crypto.subtle.importKey('raw', bytes, 'Ed25519', false, [
        'verify'
    ]);
    const privateKey = await crypto.subtle.importKey(
        'pkcs8',
        Buffer.from(saved.privateKey, 'base64'),
        'Ed25519',
        false,
        ['sign']
    );
    const challenge = new TextEncoder().encode('cmpack:publishing-key-check');
    const proof = await crypto.subtle.sign('Ed25519', privateKey, challenge);
    if (!(await crypto.subtle.verify('Ed25519', publicKey, proof, challenge)))
        throw new Error(
            'Stored publishing key pair does not match. Restore your key backup.'
        );
    return { privateKey, publicKey: saved.publicKey, fingerprint: sha256(bytes), path };
}

function prepareDirectory(directory) {
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
    const stat = fs.lstatSync(directory);
    if (!stat.isDirectory() || stat.isSymbolicLink())
        throw new Error(
            'Publishing key directory must be a real directory, not a symlink.'
        );
    fs.chmodSync(directory, 0o700);
}

async function createKey(path) {
    const saved = await generateKey();
    try {
        fs.writeFileSync(path, JSON.stringify(saved) + '\n', {
            flag: 'wx',
            mode: 0o600
        });
        return saved;
    } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        return readKey(path);
    }
}

async function readOrCreateKey(path) {
    try {
        return readKey(path);
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        return createKey(path);
    }
}

export async function loadPublishingKey(directory) {
    directory = resolve(directory);
    prepareDirectory(directory);
    const path = join(directory, 'publishing-key.json');
    return importKey(await readOrCreateKey(path), path);
}
