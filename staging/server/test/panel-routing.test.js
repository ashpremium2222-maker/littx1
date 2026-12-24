'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const vercelConfig = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../vercel.json'), 'utf8'));
const frontendRoot = path.resolve(__dirname, '../../combined-app/src');

function rewriteFor(urlPath) {
    const route = vercelConfig.rewrites.find(({ source }) => {
        if (source === urlPath) return true;
        if (source.endsWith('/(.*)')) {
            const prefix = source.slice(0, -5);
            return urlPath === prefix || urlPath.startsWith(`${prefix}/`);
        }
        if (source === '/(.*)') return true;
        return false;
    });
    return route?.destination;
}

function redirectFor(urlPath, hostname) {
    return (vercelConfig.redirects || []).find(({ source, has }) => {
        if (source !== urlPath) return false;
        return (has || []).every(condition => condition.type !== 'host' || condition.value === hostname);
    });
}

function redirectLocation(urlPath, hostname, search = '') {
    const redirect = redirectFor(urlPath, hostname);
    if (!redirect) return null;
    // Vercel's vercel.json redirect behavior preserves query strings by default.
    return `${redirect.destination}${redirect.preserveQueryParams === false ? '' : search}`;
}

function runtimeSourceText(directory) {
    return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
        const filePath = path.join(directory, entry.name);
        if (entry.isDirectory()) {
            if (['node_modules', 'dist', 'test', 'tests', '__tests__'].includes(entry.name)) return [];
            return runtimeSourceText(filePath);
        }
        return /\.(js|jsx|ts|tsx|html|kt|java)$/i.test(entry.name) ? [fs.readFileSync(filePath, 'utf8')] : [];
    }).join('\n');
}

test('path-based admin, organizer, and booking routes serve their matching portal or SPA entry on direct entry and refresh', () => {
    for (const route of ['/admin', '/admin/events', '/organizer', '/organizer/reports', '/organizer/apply', '/organizer/activate']) {
        assert.equal(rewriteFor(route), '/portal-ui/login.html', `${route} should resolve to the portal login entry`);
    }
    for (const route of ['/bookings', '/accept-invitation']) {
        assert.equal(rewriteFor(route), '/app.html', `${route} should resolve to the SPA entry`);
    }
});

test('seller, PR, scanner, and legacy ticket paths remain routed appropriately while public events use Vibora', () => {
    for (const route of ['/seller', '/seller/orders', '/scanner', '/scanner/check', '/view/synthetic-ticket']) {
        assert.equal(rewriteFor(route), '/app.html', `${route} should resolve to the SPA entry`);
    }
    for (const route of ['/pr', '/pr/requests']) {
        assert.equal(rewriteFor(route), '/portal-ui/login.html', `${route} should resolve to the portal login entry`);
    }
    assert.equal(rewriteFor('/pr/dashboard'), '/portal-ui/pr.html', '/pr/dashboard should resolve to the PR dashboard');
    for (const route of ['/events', '/events/synthetic-slug']) {
        assert.equal(rewriteFor(route), '/vibora-littx.html', `${route} should resolve to the Vibora marketplace`);
    }
});

test('the public homepage remains static and exact panel hosts open their matching panel paths', () => {
    assert.equal(rewriteFor('/'), '/index.html');
    const organizerRedirect = redirectFor('/', 'organiser.littx.in');
    assert.equal(organizerRedirect?.destination, '/organizer');
    assert.equal(organizerRedirect?.permanent, false);
    assert.equal(organizerRedirect?.preserveQueryParams, undefined, 'vercel.json redirects do not use the bulk-redirect preserveQueryParams option');
    assert.equal(redirectLocation('/', 'organiser.littx.in', '?campaign=spring%2026&event=sample'), '/organizer?campaign=spring%2026&event=sample');
    assert.equal(redirectLocation('/organizer', 'organiser.littx.in'), null, 'direct panel routes must not be redirected again');
    assert.equal(redirectLocation('/', 'organizer.littx.in', '?tab=events'), '/organizer?tab=events');
    assert.equal(redirectLocation('/', 'admin.littx.in', '?tab=events'), '/admin?tab=events');
    assert.equal(redirectLocation('/', 'seller.littx.in', '?tab=orders'), '/seller?tab=orders');
    assert.equal(redirectLocation('/', 'pr.littx.in', '?campaign=team'), '/pr?campaign=team');
    assert.equal(redirectLocation('/', 'scanner.littx.in', '?event=gate-a'), '/scanner?event=gate-a');
    assert.equal(redirectLocation('/admin/events', 'admin.littx.in'), null, 'admin paths must not redirect again');
    assert.equal(redirectLocation('/seller/orders', 'seller.littx.in'), null, 'seller paths must not redirect again');
    assert.equal(redirectLocation('/pr/sales', 'pr.littx.in'), null, 'PR paths must not redirect again');
    assert.equal(redirectLocation('/scanner/check', 'scanner.littx.in'), null, 'scanner paths must not redirect again');
    for (const hostname of ['littx.in', 'www.littx.in', 'scan.littx.in', 'my.littx.in', 'unknown.example.test', 'notadmin.littx.in', 'notpr.littx.in']) {
        assert.equal(redirectFor('/', hostname), undefined, `${hostname} must not be redirected to a panel`);
    }
    assert.ok(vercelConfig.redirects.every(item => !Object.hasOwn(item, 'preserveQueryParams')));
    assert.equal(rewriteFor('/'), '/index.html', 'public root remains the marketing homepage');
    for (const route of ['/admin', '/admin/events', '/admin/settings', '/pr', '/pr/sales', '/pr/requests']) {
        assert.equal(rewriteFor(route), '/portal-ui/login.html', `${route} must support direct navigation and refresh`);
    }
});

test('admin and PR panel hosts land on existing role-gated panel experiences', () => {
    const app = fs.readFileSync(path.join(frontendRoot, 'App.tsx'), 'utf8');
    assert.equal(redirectFor('/', 'admin.littx.in')?.destination, '/admin');
    assert.equal(redirectFor('/', 'pr.littx.in')?.destination, '/pr');
    assert.match(app, /path\.startsWith\('\/admin'\)/);
    assert.match(app, /userSession\?\.role === 'master_admin' && userSession\.portalScope === 'admin'/);
    assert.match(app, /return <LoginPage portal="admin"/);
    assert.match(app, /path\.startsWith\('\/pr'\)/);

    const prApp = fs.readFileSync(path.join(frontendRoot, 'pr-portal/PRApp.tsx'), 'utf8');
    assert.match(prApp, /data\.user\?\.role !== 'pr'/, 'PR login must reject other roles');
});

test('organizer hostname destination retains existing deep-link routes and authenticated screen gate', () => {
    assert.equal(rewriteFor('/organizer'), '/portal-ui/login.html');
    assert.equal(rewriteFor('/organizer/reports'), '/portal-ui/login.html');
    assert.equal(rewriteFor('/organizer/dashboard'), '/portal-ui/organisers.html');
    const app = fs.readFileSync(path.join(frontendRoot, 'App.tsx'), 'utf8');
    assert.match(app, /path\.startsWith\('\/organizer'\)/);
    assert.match(app, /userSession\?\.role === 'organizer' && userSession\.portalScope === 'organizer'/);
    assert.match(app, /<LoginPage portal="organizer"/);
});

test('admin company workspace uses the authenticated session instead of a hardcoded key or no-op resend action', () => {
    const app = fs.readFileSync(path.join(frontendRoot, 'App.tsx'), 'utf8');
    const companyPortal = fs.readFileSync(path.join(frontendRoot, 'admin-dash/pages/CompanyPortal.tsx'), 'utf8');
    assert.match(app, /path\.startsWith\('\/admin'\)/);
    assert.match(app, /path\.startsWith\('\/organizer'\)/);
    assert.match(companyPortal, /'x-auth-token': adminKey/);
    assert.match(companyPortal, /adminKey=\{adminKey\}/);
    assert.match(companyPortal, /const resendTicket = async/);
    assert.doesNotMatch(companyPortal, /littx-admin|onResend=\{async \(\) => \{\}\}/);
});

test('event reporting binds configured sales to event IDs and keeps historical no-ID records separate', () => {
    const eventManagement = fs.readFileSync(path.join(frontendRoot, 'admin-dash/pages/Events.tsx'), 'utf8');
    assert.match(eventManagement, /function eventKeyForSale\(sale: Sale\)/);
    assert.match(eventManagement, /sale\.eventId \? `event:\$\{sale\.eventId\}`/);
    assert.match(eventManagement, /catalogEvents\.find\(item => item\.id === event\.eventId\)/);
});

test('active frontend and backend source contains no RichAutomate calls or removed static demo event listings', () => {
    const activeSource = [
        runtimeSourceText(path.resolve(__dirname, '../../combined-app/src')),
        runtimeSourceText(path.resolve(__dirname, '..')),
    ].join('\n');
    assert.doesNotMatch(activeSource, /rich\s*automate/i);
    assert.doesNotMatch(activeSource, /Dholida Garba Royale 2026|Aura Genesis Fest|Static & Sirens|Sundowner Vol(?:ume)?/i);
});
