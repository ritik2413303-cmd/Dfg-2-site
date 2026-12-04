create table admins(id uuid primary key default gen_random_uuid(), email text unique not null, password_hash text not null, role text not null default 'admin' check(role in('admin','owner')), created_at timestamptz default now());
create table settings(id int primary key default 1 check(id=1), upi_id text, payee_name text, price_inr int not null default 299 check(price_inr>0));
insert into settings(id) values(1);
create table orders(id text primary key, customer_name text not null, access_hash text not null, status text not null default 'PENDING' check(status in('PENDING','APPROVED','REJECTED')), decided_by uuid references admins(id), decided_at timestamptz, decision_reason text, created_at timestamptz default now());
create index on orders(status, created_at desc);
create table payment_submissions(id uuid primary key default gen_random_uuid(), order_id text not null references orders(id), sender_name text not null, utr text not null unique, screenshot_path text, created_at timestamptz default now());
create table messages(id uuid primary key default gen_random_uuid(), order_id text not null references orders(id), sender_role text not null check(sender_role in('customer','admin')), kind text not null default 'text' check(kind in('text','code')), body text not null check(length(body)<=2000), created_at timestamptz default now(), read_at timestamptz);
create index on messages(order_id, created_at);
create table activation_codes(id uuid primary key default gen_random_uuid(), code text unique not null, order_id text not null references orders(id), delivered_by uuid not null references admins(id), delivered_at timestamptz default now());
create table audit_logs(id bigserial primary key, admin_id uuid references admins(id), order_id text, action text not null, detail text, created_at timestamptz default now());
-- RLS: enabled with NO policies => anon/authenticated keys can read nothing. All access goes through server routes using the service-role key (which bypasses RLS) after server-side authorization.
alter table admins enable row level security; alter table settings enable row level security; alter table orders enable row level security; alter table payment_submissions enable row level security; alter table messages enable row level security; alter table activation_codes enable row level security; alter table audit_logs enable row level security;
