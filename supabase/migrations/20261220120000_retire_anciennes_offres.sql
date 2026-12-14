-- Retire les anciennes offres « Super grok » de la page des offres.
-- Elles restaient actives depuis la première version du catalogue ; les offres actuelles ne sont pas touchées.
update public.product_prices
set active = false
where active = true
  and (id in ('base', 'plus', 'heavy') or label ilike 'super grok%');
