'use strict';

const crypto = require('crypto');

const GOOGLE_OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

function googleOAuthCookieDomain(req) {
    // Stageway is reachable with and without www. OAuth begins on whichever
    // host the buyer opened, but Google always returns to the canonical www
    // callback. A parent-domain cookie keeps the signed state intact.
    const rawHost = String(req?.headers?.['x-forwarded-host'] || req?.headers?.host || '').split(',')[0].trim();
    const host = rawHost.toLowerCase().split(':')[0];
    return host === 'stageway.in' || host === 'www.stageway.in' ? '.stageway.in' : undefined;
}

function googleStateSignature(payload, secret) {
    return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

function createGoogleOAuthState(audience, secret, now = Date.now()) {
    const payload = Buffer.from(JSON.stringify({
        audience,
        nonce: crypto.randomBytes(24).toString('base64url'),
        issuedAt: now
    })).toString('base64url');
    return `${payload}.${googleStateSignature(payload, secret)}`;
}

function readGoogleOAuthState(state, secret, now = Date.now()) {
    const [payload, signature] = String(state || '').split('.');
    if (!payload || !signature || !secret) return null;
    const expected = googleStateSignature(payload, secret);
    const validSignature = signature.length === expected.length
        && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
    if (!validSignature) return null;
    try {
        const value = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        if (
            value.audience !== 'customer'
            || !Number.isFinite(value.issuedAt)
            || now - value.issuedAt > GOOGLE_OAUTH_STATE_TTL_MS
            || value.issuedAt > now + 30_000
        ) {
            return null;
        }
        return value;
    } catch (_) {
        return null;
    }
}

module.exports = {
    GOOGLE_OAUTH_STATE_TTL_MS,
    googleOAuthCookieDomain,
    createGoogleOAuthState,
    readGoogleOAuthState,
};
