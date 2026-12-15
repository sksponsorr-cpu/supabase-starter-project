-- E-mail saisi au paiement : doit correspondre à l'e-mail du compte pour activer l'abonnement.
alter table public.payment_orders add column if not exists payer_email text;
