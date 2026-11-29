-- WOLF operational capabilities per Client Directory row (Unit311 Central source of truth).
-- Stored only for client_type = wolf; UNIT311 rows keep an empty array.

alter table public.internal_clients
  add column if not exists wolf_operational_capabilities text[] not null default '{}'::text[];

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'internal_clients_wolf_capabilities_check'
      and conrelid = 'public.internal_clients'::regclass
  ) then
    alter table public.internal_clients
      add constraint internal_clients_wolf_capabilities_check
      check (
        wolf_operational_capabilities <@ array['drone', 'fixed', 'k9', 'guard']::text[]
      );
  end if;
end $$;