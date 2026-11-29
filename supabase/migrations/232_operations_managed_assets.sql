-- Operations → Assets register (hardware / fleet managed assets), workspace-scoped.

create table if not exists public.operations_managed_assets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  asset_id text not null,
  business text not null default 'unit311' check (business in ('unit311', 'wolf')),
  wolf_asset_type text check (wolf_asset_type is null or wolf_asset_type in ('internal', 'client')),
  payload jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint operations_managed_assets_workspace_asset_id_key unique (workspace_id, asset_id),
  constraint operations_managed_assets_wolf_type check (
  (business = 'unit311' and wolf_asset_type is null)
  or (business = 'wolf' and wolf_asset_type is not null)
  )
);

create index if not exists operations_managed_assets_workspace_id_idx
  on public.operations_managed_assets (workspace_id);

create index if not exists operations_managed_assets_workspace_business_idx
  on public.operations_managed_assets (workspace_id, business);

comment on table public.operations_managed_assets is
  'Unit311 Central Operations → Assets register; business distinguishes Unit311 vs WOLF ownership.';