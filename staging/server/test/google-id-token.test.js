'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { verifyGoogleIdToken } = require('../google-id-token');

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'stageway-test-key', use: 'sig', alg: 'RS256' };
const nowMs = 1_800_000_000_000;

function makeToken(claimOverrides = {}) {
    const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: jwk.kid })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({
        iss: 'https://accounts.google.com', aud: 'stageway-web-client', azp: 'stageway-android-client',
        sub: 'google-user-1', email: 'Buyer@Example.com', email_verified: true,
        name: 'Buyer Name', picture: 'https://example.com/avatar.png',
        iat: Math.floor(nowMs / 1000), exp: Math.floor(nowMs / 1000) + 3600,
        ...claimOverrides,
    })).toString('base64url');
    const input = `${header}.${payload}`;
    const signature = crypto.sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url');
    return `${input}.${signature}`;
}

const fetchImpl = async () => ({
    ok: true,
    headers: { get: () => 'public, max-age=300' },
    json: async () => ({ keys: [jwk] }),
});

test('verifies signed Google ID token and returns normalized buyer identity', async () => {
    const identity = await verifyGoogleIdToken(makeToken(), {
        audiences: ['stageway-web-client'], authorizedParties: ['stageway-android-client'], fetchImpl, nowMs,
    });
    assert.deepEqual(identity, {
        sub: 'google-user-1', email: 'buyer@example.com', name: 'Buyer Name', picture: 'https://example.com/avatar.png',
    });
});

test('rejects Google ID tokens with wrong audience, authorized party, issuer, or unverified email', async () => {
    const options = { audiences: ['stageway-web-client'], authorizedParties: ['stageway-android-client'], fetchImpl, nowMs };
    assert.equal(await verifyGoogleIdToken(makeToken({ aud: 'other-client' }), options), null);
    assert.equal(await verifyGoogleIdToken(makeToken({ azp: 'other-android-client' }), options), null);
    assert.equal(await verifyGoogleIdToken(makeToken({ iss: 'https://attacker.example' }), options), null);
    assert.equal(await verifyGoogleIdToken(makeToken({ email_verified: false }), options), null);
    assert.equal(await verifyGoogleIdToken(makeToken({ exp: Math.floor(nowMs / 1000) }), options), null);
});

test('rejects a modified ID token signature', async () => {
    const token = makeToken();
    const [header, payload, signature] = token.split('.');
    const changedSignature = `${signature[0] === 'a' ? 'b' : 'a'}${signature.slice(1)}`;
    const changed = `${header}.${payload}.${changedSignature}`;
    assert.equal(await verifyGoogleIdToken(changed, {
        audiences: ['stageway-web-client'], authorizedParties: ['stageway-android-client'], fetchImpl, nowMs,
    }), null);
});
