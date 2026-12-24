'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
    GOOGLE_OAUTH_STATE_TTL_MS,
    googleOAuthCookieDomain,
    createGoogleOAuthState,
    readGoogleOAuthState,
} = require('../google-oauth-helpers');

test('googleOAuthCookieDomain shares .stageway.in across apex and www hosts', () => {
    assert.equal(googleOAuthCookieDomain({ headers: { host: 'stageway.in' } }), '.stageway.in');
    assert.equal(googleOAuthCookieDomain({ headers: { host: 'www.stageway.in:443' } }), '.stageway.in');
    assert.equal(googleOAuthCookieDomain({ headers: { 'x-forwarded-host': 'stageway.in, proxy.internal', host: 'vercel.app' } }), '.stageway.in');
    assert.equal(googleOAuthCookieDomain({ headers: { host: 'localhost:3000' } }), undefined);
    assert.equal(googleOAuthCookieDomain({ headers: { host: 'stagewaynxc.vercel.app' } }), undefined);
});

test('createGoogleOAuthState and readGoogleOAuthState validate HMAC, audience, and expiry', () => {
    const secret = 'test-oauth-state-secret-at-least-32-chars';
    const now = 1_700_000_000_000;
    const state = createGoogleOAuthState('customer', secret, now);
    const parsed = readGoogleOAuthState(state, secret, now + 5_000);
    assert.equal(parsed?.audience, 'customer');

    assert.equal(readGoogleOAuthState(state, 'wrong-secret-00000000000000000000', now), null);
    assert.equal(readGoogleOAuthState(`${state}x`, secret, now), null);
    assert.equal(readGoogleOAuthState(state, secret, now + GOOGLE_OAUTH_STATE_TTL_MS + 1), null);

    const nonCustomerState = createGoogleOAuthState('admin', secret, now);
    assert.equal(readGoogleOAuthState(nonCustomerState, secret, now), null);
});
