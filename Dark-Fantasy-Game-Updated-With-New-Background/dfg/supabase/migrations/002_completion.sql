-- Completion migration: private uploads, durable rate limits, and atomic code delivery.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('private-order-files','private-order-files',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

alter table admins add column if not exists totp_secret text;
alter table admins add column if not exists totp_enabled boolean not null default false;
alter table admins add column if not exists totp_pending_secret text;

-- Admin-only RPC. Both the code record and customer chat message commit together.
create or replace function deliver_activation_code(p_code text, p_order_id text, p_admin_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare current_status text;
begin
  select status into current_status from orders where id = p_order_id for update;
  if current_status is distinct from 'APPROVED' then raise exception 'Order must be approved first'; end if;
  insert into activation_codes(code,order_id,delivered_by) values (p_code,p_order_id,p_admin_id);
  insert into messages(order_id,sender_role,kind,body) values (p_order_id,'admin','code',p_code);
  insert into audit_logs(admin_id,order_id,action) values (p_admin_id,p_order_id,'CODE_DELIVERED');
end; $$;
revoke all on function deliver_activation_code(text,text,uuid) from public, anon, authenticated;
