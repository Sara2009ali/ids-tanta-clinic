-- Temporary plans so the subscription page has something to show before
-- the Paymob account exists. Prices are placeholders, set just under the
-- one published Egyptian reference found in research (about 799 EGP a
-- month / 7,990 a year, unconfirmed). Change them from Settings > Dentra
-- plans: hide these and add the real ones. Not connected to Paymob, so
-- nobody can pay for them.
insert into public.subscription_plans (name_en, name_ar, price_egp, frequency_days, sort_order)
values
  ('Monthly', 'شهري', 750, 30, 1),
  ('Yearly (2 months free)', 'سنوي (شهرين مجانًا)', 7500, 360, 2);
