const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

test('private storage bucket is configured with size and MIME restrictions', () => {
  const sql = fs.readFileSync(path.join(root, 'supabase/migrations/002_completion.sql'), 'utf8');
  assert.match(sql, /private-order-files/);
  assert.match(sql, /5242880/);
});

test('activation code delivery is atomic and requires approved order', () => {
  const sql = fs.readFileSync(path.join(root, 'supabase/migrations/002_completion.sql'), 'utf8');
  assert.match(sql, /for update/i);
  assert.match(sql, /current_status is distinct from 'APPROVED'/i);
  assert.match(sql, /insert into messages/i);
});

test('customer upload endpoint requires an authenticated order session', () => {
  const src = fs.readFileSync(path.join(root, 'app/api/portal/upload/route.ts'), 'utf8');
  assert.match(src, /getSession\("dfg_c"\)/);
  assert.match(fs.readFileSync(path.join(root, 'lib/filecheck.js'), 'utf8'), /5 \* 1024 \* 1024/);
});

test('no public storage bucket or public service key is configured', () => {
  const sql = fs.readFileSync(path.join(root, 'supabase/migrations/002_completion.sql'), 'utf8');
  assert.match(sql, /false,5242880/);
  const env = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
  assert.doesNotMatch(env, /NEXT_PUBLIC_.*SERVICE_ROLE/);
});

test('atomic delivery RPC is executable by server service role only and price default is 299', () => {
  const sql4 = fs.readFileSync(path.join(root, 'supabase/migrations/004_production_hardening.sql'), 'utf8');
  assert.match(sql4, /grant execute on function deliver_activation_code.+to service_role/i);
  const sql5 = fs.readFileSync(path.join(root, 'supabase/migrations/005_price_299_and_hardening.sql'), 'utf8');
  assert.match(sql5, /price_inr = 299/i);
});

test('MFA secrets use authenticated encryption', () => {
  const server = fs.readFileSync(path.join(root, 'lib/server.ts'), 'utf8');
  assert.match(server, /createCipheriv\("aes-256-gcm"/);
  assert.match(server, /createDecipheriv\("aes-256-gcm"/);
  assert.match(fs.readFileSync(path.join(root, '.env.example'), 'utf8'), /MFA_ENCRYPTION_KEY/);
});
