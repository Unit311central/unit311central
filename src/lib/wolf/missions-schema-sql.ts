/**
 * Inline copy of supabase/migrations/238_wolf_missions.sql.
 *
 * The runtime ensure path uses this string when the traced migration file is
 * not present in the serverless bundle. Keep the two in sync.
 */
export const WOLF_MISSIONS_INLINE_SQL = `
create table if not exists public.wolf_missions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null,
  description text not null default '',
  mission_type text not null default 'patrol',
  drone_asset_id text,
  status text not null default 'draft',
  default_altitude_m numeric(7, 1) not null default 60,
  default_speed_mps numeric(6, 1) not null default 8,
  route_geometry jsonb not null default '{"type":"LineString","coordinates":[]}'::jsonb,
  operational_notes text not null default '',
  created_by text not null default 'Ivanhoe WOLF Realtime',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint wolf_missions_name_length check (char_length(btrim(name)) between 1 and 120),
  constraint wolf_missions_type_check check (
    mission_type in ('patrol', 'perimeter-patrol', 'inspection', 'mapping', 'surveillance')
  ),
  constraint wolf_missions_status_check check (
    status in ('draft', 'planned', 'ready-for-review', 'archived')
  ),
  constraint wolf_missions_altitude_check check (default_altitude_m >= 0 and default_altitude_m <= 500),
  constraint wolf_missions_speed_check check (default_speed_mps >= 0 and default_speed_mps <= 30),
  constraint wolf_missions_route_geometry_check check (jsonb_typeof(route_geometry) = 'object')
);

create index if not exists wolf_missions_workspace_updated_idx
  on public.wolf_missions (workspace_id, updated_at desc);

create table if not exists public.wolf_mission_waypoints (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references public.wolf_missions (id) on delete cascade,
  waypoint_sequence integer not null,
  latitude double precision not null,
  longitude double precision not null,
  altitude_m numeric(7, 1) not null default 60,
  speed_mps numeric(6, 1) not null default 8,
  waypoint_type text not null default 'waypoint',
  action text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint wolf_mission_waypoints_sequence_check check (waypoint_sequence between 1 and 5000),
  constraint wolf_mission_waypoints_latitude_check check (latitude >= -90 and latitude <= 90),
  constraint wolf_mission_waypoints_longitude_check check (longitude >= -180 and longitude <= 180),
  constraint wolf_mission_waypoints_altitude_check check (altitude_m >= 0 and altitude_m <= 500),
  constraint wolf_mission_waypoints_speed_check check (speed_mps >= 0 and speed_mps <= 30),
  constraint wolf_mission_waypoints_type_check check (
    waypoint_type in ('waypoint', 'perimeter', 'inspection', 'mapping', 'surveillance')
  ),
  constraint wolf_mission_waypoints_mission_sequence_key unique (mission_id, waypoint_sequence)
);

create index if not exists wolf_mission_waypoints_mission_idx
  on public.wolf_mission_waypoints (mission_id, waypoint_sequence);

create or replace function public.wolf_missions_touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists wolf_missions_touch_updated_at on public.wolf_missions;
create trigger wolf_missions_touch_updated_at
  before update on public.wolf_missions
  for each row execute function public.wolf_missions_touch_updated_at();

drop trigger if exists wolf_mission_waypoints_touch_updated_at on public.wolf_mission_waypoints;
create trigger wolf_mission_waypoints_touch_updated_at
  before update on public.wolf_mission_waypoints
  for each row execute function public.wolf_missions_touch_updated_at();

create or replace function public.wolf_replace_mission_waypoints(
  p_mission_id uuid,
  p_waypoints jsonb
)
returns void
language plpgsql
set search_path = public
as $$
begin
  delete from public.wolf_mission_waypoints where mission_id = p_mission_id;

  insert into public.wolf_mission_waypoints (
    mission_id,
    waypoint_sequence,
    latitude,
    longitude,
    altitude_m,
    speed_mps,
    waypoint_type,
    action,
    notes
  )
  select
    p_mission_id,
    t.ordinality::integer,
    (t.w ->> 'latitude')::double precision,
    (t.w ->> 'longitude')::double precision,
    coalesce((t.w ->> 'altitude')::numeric(7, 1), 60),
    coalesce((t.w ->> 'speed')::numeric(6, 1), 8),
    coalesce(nullif(t.w ->> 'waypointType', ''), 'waypoint'),
    coalesce(t.w ->> 'action', ''),
    coalesce(t.w ->> 'notes', '')
  from jsonb_array_elements(coalesce(p_waypoints, '[]'::jsonb))
    with ordinality as t (w, ordinality);
end;
$$;

alter table public.wolf_missions enable row level security;
alter table public.wolf_mission_waypoints enable row level security;

drop policy if exists wolf_missions_deny_all on public.wolf_missions;
create policy wolf_missions_deny_all on public.wolf_missions
  for all
  using (false);

drop policy if exists wolf_mission_waypoints_deny_all on public.wolf_mission_waypoints;
create policy wolf_mission_waypoints_deny_all on public.wolf_mission_waypoints
  for all
  using (false);

comment on table public.wolf_missions is
  'WOLF workspace-scoped drone mission plans. Server-side access only; DJI-neutral planning data.';
comment on table public.wolf_mission_waypoints is
  'Ordered WOLF mission waypoints. Replaced atomically through wolf_replace_mission_waypoints.';
`;
