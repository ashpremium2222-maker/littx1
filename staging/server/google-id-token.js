'use strict';

const crypto = require('crypto');

const GOOGLE_CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
let cachedKeys = null;
let cachedKeysUntil = 0;

function parseJsonSegment(segment) {
    try { return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8')); }
    catch (_) { return null; }
}

async function getGoogleKeys(fetchImpl, nowMs) {
    if (cachedKeys && cachedKeysUntil > nowMs) return cachedKeys;
    const response = await fetchImpl(GOOGLE_CERTS_URL, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Google signing keys are temporarily unavailable.');
    const body = await response.json();
    if (!Array.isArray(body?.keys)) throw new Error('Google signing keys are temporarily unavailable.');
    const cacheControl = response.headers?.get?.('cache-control') || '';
    const maxAge = Number(cacheControl.match(/max-age=(\d+)/i)?.[1] || 300);
    cachedKeys = body.keys.filter(key => key?.kid && key?.kty === 'RSA' && key?.use === 'sig');
    cachedKeysUntil = nowMs + Math.max(60, Math.min(maxAge, 3600)) * 1000;
    return cachedKeys;
}

async function verifyGoogleIdToken(token, { audiences, authorizedParties = [], fetchImpl = global.fetch, nowMs = Date.now() } = {}) {
    if (typeof token !== 'string' || token.length < 100 || token.length > 8192 || typeof fetchImpl !== 'function') return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [encodedHeader, encodedPayload, encodedSignature] = parts;
    const header = parseJsonSegment(encodedHeader);
    const claims = parseJsonSegment(encodedPayload);
    if (!header || header.alg !== 'RS256' || typeof header.kid !== 'string' || !claims) return null;

    const expectedAudiences = new Set((Array.isArray(audiences) ? audiences : [audiences]).filter(value => typeof value === 'string' && value));
    if (!expectedAudiences.size) return null;
    const actualAudiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!actualAudiences.some(audience => expectedAudiences.has(audience))) return null;
    const allowedAzp = new Set([...expectedAudiences, ...authorizedParties].filter(value => typeof value === 'string' && value));
    if (actualAudiences.length > 1 && !claims.azp) return null;
    if (claims.azp && !allowedAzp.has(claims.azp)) return null;
    if (!['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss)) return null;
    const nowSeconds = Math.floor(nowMs / 1000);
    if (!Number.isFinite(claims.exp) || claims.exp <= nowSeconds || !Number.isFinite(claims.iat) || claims.iat > nowSeconds + 60) return null;
    const email = String(claims.email || '').trim().toLowerCase();
    const verified = claims.email_verified === true || claims.email_verified === 'true';
    if (!verified || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || typeof claims.sub !== 'string' || !claims.sub) return null;

    const keys = await getGoogleKeys(fetchImpl, nowMs);
    const jwk = keys.find(key => key.kid === header.kid);
    if (!jwk) return null;
    let publicKey;
    let signature;
    try {
        publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
        signature = Buffer.from(encodedSignature, 'base64url');
    } catch (_) { return null; }
    try {
        if (!crypto.verify('RSA-SHA256', Buffer.from(`${encodedHeader}.${encodedPayload}`), publicKey, signature)) return null;
    } catch (_) { return null; }
    return {
        sub: claims.sub,
        email,
        name: String(claims.name || '').trim().slice(0, 48),
        picture: /^https:\/\//i.test(String(claims.picture || '')) ? String(claims.picture).slice(0, 500) : '',
    };
}

module.exports = { verifyGoogleIdToken };
