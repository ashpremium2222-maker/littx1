'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');

process.env.NODE_ENV = 'test';
process.env.SESSION_COOKIE_AUTH_ENABLED = 'false';
process.env.SESSION_BEARER_CUTOFF_ENFORCED = 'false';
process.env.SESSION_BEARER_CUTOFF_AT = '';
process.env.PORTAL_ADMIN_KEY = 'isolated-admin-portal-key-for-test';
const app = require('../server');

test('admin portal accepts the configured key and rejects other keys', async () => {
    const server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const url = 'http://127.0.0.1:' + server.address().port + '/api/portal-auth/login';
    const login = password => fetch(url, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ portal: 'admin', password })
    });
    try {
        const accepted = await login(process.env.PORTAL_ADMIN_KEY);
        assert.equal(accepted.status, 200);
        assert.equal((await accepted.json()).user.role, 'master_admin');
        assert.equal((await login('incorrect-key')).status, 401);
        delete process.env.PORTAL_ADMIN_KEY;
        assert.equal((await login('incorrect-key')).status, 401);
    } finally {
        await new Promise(resolve => server.close(resolve));
    }
});
