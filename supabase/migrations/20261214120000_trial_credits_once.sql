-- Crédits d'essai : 5 crédits, accordés une seule fois par compte, jamais renouvelés.
create table if not exists public.trial_grants (
  user_id uuid primary key references auth.users(id) on delete cascade,
  amount integer not null,
  granted_at timestamptz not null default now()
);
alter table public.trial_grants enable row level security;
revoke all on public.trial_grants from public, anon, authenticated;

create or replace function public.grant_trial_credits_once(p_user uuid, p_amount integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  insert into public.trial_grants (user_id, amount) values (p_user, p_amount)
  on conflict (user_id) do nothing;
  get diagnostics n = row_count;
  if n > 0 then
    perform public.add_credits(p_user, p_amount, 'essai', null);
    return true;
  end if;
  return false;
end;
$$;

revoke all on function public.grant_trial_credits_once(uuid, integer) from public, anon, authenticated;
grant execute on function public.grant_trial_credits_once(uuid, integer) to service_role;
-- Optionnel, une fois la migration validée : drop function if exists public.ensure_daily_free_credits(uuid, integer);
