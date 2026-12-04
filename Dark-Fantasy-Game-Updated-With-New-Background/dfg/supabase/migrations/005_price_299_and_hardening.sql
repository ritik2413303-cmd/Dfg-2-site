-- Migration 005: Update default price to INR 299 and ensure payment screenshot & order status support
update settings set price_inr = 299 where id = 1 and price_inr = 1000;
alter table settings alter column price_inr set default 299;
alter table orders alter column price_inr set default 299;
