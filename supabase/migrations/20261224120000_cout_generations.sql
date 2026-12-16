-- Coût en crédits de chaque génération, affiché dans l'historique.
alter table public.generations add column if not exists credits_spent integer;
