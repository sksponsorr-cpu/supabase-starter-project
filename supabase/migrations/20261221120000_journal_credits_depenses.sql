-- Les dépenses de crédits apparaissent dans le journal (credit_ledger), donc dans « Crédits utilisés ».
create or replace function public.spend_credits(p_user uuid, p_amount integer, p_ref text default null::text)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  current_balance integer;
  need integer := p_amount;
  g record;
  take integer;
  new_balance integer;
begin
  if p_amount is null or p_amount <= 0 then
    return true;
  end if;

  select credits_balance into current_balance from public.profiles where id = p_user for update;

  if current_balance is null or current_balance < p_amount then
    return false;
  end if;

  for g in
    select id, remaining from public.credit_grants
     where user_id = p_user and remaining > 0 and expires_at > now()
     order by expires_at, created_at
     for update
  loop
    exit when need <= 0;
    take := least(g.remaining, need);
    update public.credit_grants set remaining = remaining - take where id = g.id;
    need := need - take;
  end loop;

  update public.profiles set credits_balance = credits_balance - p_amount
   where id = p_user
   returning credits_balance into new_balance;

  insert into public.credit_ledger (user_id, delta, balance_after, kind, ref)
  values (p_user, -p_amount, new_balance, 'depense', p_ref);

  return true;
end;
$function$;
