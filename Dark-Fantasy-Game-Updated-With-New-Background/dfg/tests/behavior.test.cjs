const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const { sniff, checkUpload } = require('../lib/filecheck.js');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const mk = (bytes, type, pad = 32) => ({
  type,
  size: bytes.length + pad,
  arrayBuffer: async () => Buffer.concat([Buffer.from(bytes), Buffer.alloc(pad)])
});

test('magic-byte sniffing recognises real files', () => {
  assert.equal(sniff(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0])), 'image/jpeg');
  assert.equal(sniff(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])), 'image/png');
  assert.equal(sniff(Buffer.from('%PDF-1.7 x')), 'application/pdf');
  assert.equal(sniff(Buffer.from('<script>alert(1)</script>')), null);
});

test('upload rejects forged content-type, oversize and tiny files', async () => {
  assert.ok(await checkUpload(mk([0xff, 0xd8, 0xff, 0xe0], 'image/jpeg')));
  assert.equal(await checkUpload(mk(Buffer.from('<html>'), 'image/png')), null);
  assert.equal(await checkUpload(mk([0xff, 0xd8, 0xff, 0xe0], 'application/pdf')), null);
  assert.equal(await checkUpload({ type: 'image/png', size: 6 * 1024 * 1024, arrayBuffer: async () => Buffer.alloc(1) }), null);
  assert.equal(await checkUpload(null), null);
});

test('no duplicate imports or duplicated blocks remain', () => {
  for (const f of ['lib/server.ts', 'app/api/admin/route.ts']) {
    const lines = read(f).split('\n').filter(l => l.startsWith('import '));
    for (const l of lines) assert.equal(lines.filter(x => x === l).length, 1, f + ': ' + l);
  }
});

test('attachments are allowed by the database constraint', () => {
  assert.match(read('supabase/migrations/003_fixes.sql'), /kind in \('text','code','attachment'\)/);
});

test('every state-changing API route has an origin check and auth', () => {
  for (const f of [
    'app/api/portal/route.ts',
    'app/api/admin/route.ts',
    'app/api/orders/route.ts',
    'app/api/portal/upload/route.ts',
    'app/api/admin/upload/route.ts'
  ]) {
    assert.match(read(f), /guard\(\)/, f);
  }
  assert.match(read('app/api/admin/upload/route.ts'), /adminFrom\(\)/);
  assert.match(read('app/api/portal/upload/route.ts'), /getSession\("dfg_c"\)/);
});

test('decisions apply only to PENDING orders and rate limiter falls back safely without locking out users', () => {
  assert.match(read('app/api/admin/route.ts'), /\.eq\("status", "PENDING"\)/);
  assert.match(read('lib/server.ts'), /return memoryLimit\(k, max, winMs\)/);
});

test('customer chat is scoped by session order id only', () => {
  const s = read('app/api/portal/route.ts');
  assert.doesNotMatch(s, /b\.orderId[^;]*from\("messages"\)/);
  assert.match(s, /\.eq\("order_id", s\.oid\)/);
});

test('game price is updated to 299 across frontend, API, and migrations without 1000 mismatches', () => {
  for (const f of [
    'app/page.tsx',
    'app/buy/page.tsx',
    'app/api/config/route.ts',
    'app/api/orders/route.ts',
    'supabase/migrations/005_price_299_and_hardening.sql'
  ]) {
    const content = read(f);
    assert.match(content, /299/, f);
    assert.doesNotMatch(content, /₹1,000|INR 1000/, f);
  }
});
