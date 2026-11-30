-- WOLF field guards (per customer workspace). Not platform login accounts.

create table if not exists public.wolf_guards (
  id text primary key,
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  guard_code text not null,
  full_name text not null,
  phone text not null default '',
  email text not null default '',
  national_id text not null default '',
  site_assignment text not null default '',
  shift text not null default '',
  notes text not null default '',
  phone_asset_id text,
  status text not null default 'active',
  deactivated_at timestamptz,
  deactivated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint wolf_guards_status_check check (status in ('active', 'inactive')),
  constraint wolf_guards_workspace_code_key unique (workspace_id, guard_code)
);

create index if not exists wolf_guards_workspace_id_idx
  on public.wolf_guards (workspace_id);

create index if not exists wolf_guards_workspace_status_idx
  on public.wolf_guards (workspace_id, status);

alter table public.wolf_guards enable row level security;

drop policy if exists wolf_guards_deny_all on public.wolf_guards;
create policy wolf_guards_deny_all on public.wolf_guards
  for all
  using (false);

comment on table public.wolf_guards is
  'WOLF customer workspace field guards. Separate from platform_users and internal_operators.';

-- Enable Guard Directory in Tools for Ivanhoe (slug-based, not workspace UUID).
update public.workspace_admin_metadata m
set
  enabled_sub_modules = m.enabled_sub_modules || '["tools:wolf-guard-directory"]'::jsonb,
  enabled_modules = case
    when not (m.enabled_modules @> '["tools"]'::jsonb) then m.enabled_modules || '["tools"]'::jsonb
    else m.enabled_modules
  end,
  updated_at = now()
from public.workspaces w
where w.id = m.workspace_id
  and w.slug = 'ivanhoe'
  and not (m.enabled_sub_modules @> '["tools:wolf-guard-directory"]'::jsonb);