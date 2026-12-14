-- Skills Agent Flash, modifiables depuis le bureau d'administrateur.
create table if not exists public.agent_flash_skills (
  id text primary key default 'default',
  content text not null,
  updated_at timestamptz not null default now()
);
alter table public.agent_flash_skills enable row level security;
revoke all on public.agent_flash_skills from public, anon, authenticated;
grant all on public.agent_flash_skills to service_role;
