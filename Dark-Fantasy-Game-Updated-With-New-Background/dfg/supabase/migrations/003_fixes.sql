-- BUGFIX: 001 only allowed kind in ('text','code'), so every attachment insert failed. Allow 'attachment'.
alter table messages drop constraint if exists messages_kind_check;
alter table messages add constraint messages_kind_check check (kind in ('text','code','attachment'));
alter table messages drop constraint if exists messages_body_check;
alter table messages add constraint messages_body_check check (length(body) <= 2000);
-- one screenshot per payment, one decision per order is enforced in API; keep codes unique per order too.
create unique index if not exists activation_codes_one_per_order on activation_codes(order_id);
create index if not exists audit_logs_order_idx on audit_logs(order_id, created_at);
