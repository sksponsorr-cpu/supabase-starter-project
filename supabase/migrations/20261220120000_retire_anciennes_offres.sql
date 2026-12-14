-- Retire seulement l'ancienne offre « heavy ». Les offres actuelles (base = Sam Flash Light, plus = Sam Flash Pro) restent actives.
update public.product_prices set active = false where id = 'heavy';
update public.product_prices set active = true where id in ('base', 'plus');
