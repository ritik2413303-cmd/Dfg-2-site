-- Production hardening: snapshot the amount on each order and permit only the server service role to call atomic delivery.
alter table orders add column if not exists price_inr integer not null default 299 check (price_inr > 0);
grant execute on function deliver_activation_code(text, text, uuid) to service_role;
