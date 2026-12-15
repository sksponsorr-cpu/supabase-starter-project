-- Relance du client une seule fois (échec ou attente longue), pour éviter les e-mails en double.
alter table public.payment_orders add column if not exists relance_envoyee_at timestamptz;
