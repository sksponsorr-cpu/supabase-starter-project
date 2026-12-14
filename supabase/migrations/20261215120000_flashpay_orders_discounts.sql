-- Réduction par forfait, pilotée depuis le panneau Tarifs de l'administration.
alter table public.product_prices
  add column if not exists discount_percent integer not null default 0
  check (discount_percent between 0 and 100);

-- Commandes de paiement (FlashPay). Une ligne par tentative de paiement.
create table if not exists public.payment_orders (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  price_id text not null,
  period text not null default 'monthly',
  country_code text not null,
  currency text not null,
  amount_local numeric not null,
  credits integer not null default 0,
  mode text not null default 'direct',
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
alter table public.payment_orders enable row level security;
drop policy if exists "Utilisateur voit ses commandes" on public.payment_orders;
create policy "Utilisateur voit ses commandes" on public.payment_orders
  for select to authenticated using (user_id = auth.uid());
grant select on public.payment_orders to authenticated;
grant all on public.payment_orders to service_role;
