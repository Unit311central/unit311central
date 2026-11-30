import "server-only";

import { ensureWolfMissionsTables } from "@/lib/internal-db-migrations";
import { createTenancyServerClient } from "@/lib/supabase/tenancy-server";
import { findWorkspaceBySlug } from "@/lib/workspace-host";
import { IVANHOE_SLUG } from "@/lib/wolf/ivanhoe-surface";
import {
  mapWolfMissionRow,
  normalizeMissionInput,
  routeGeometryFor,
  type WaypointRowForMap,
  type WolfMission,
  type WolfMissionInput,
  type WolfMissionWaypoint,
} from "@/lib/wolf/missions-data";

type TenancyClient = ReturnType<typeof createTenancyServerClient>;

const MISSION_COLUMNS = [
  "id",
  "workspace_id",
  "name",
  "description",
  "mission_type",
  "drone_asset_id",
  "status",
  "default_altitude_m",
  "default_speed_mps",
  "route_geometry",
  "operational_notes",
  "created_by",
  "created_at",
  "updated_at",
].join(", ");

const WAYPOINT_COLUMNS = [
  "id",
  "mission_id",
  "waypoint_sequence",
  "latitude",
  "longitude",
  "altitude_m",
  "speed_mps",
  "waypoint_type",
  "action",
  "notes",
].join(", ");

async function missionDb(): Promise<TenancyClient> {
  await ensureWolfMissionsTables();
  return createTenancyServerClient();
}

export async function ivanhoeMissionWorkspaceId(): Promise<string> {
  const workspace = await findWorkspaceBySlug(IVANHOE_SLUG);
  if (!workspace) throw new Error("Ivanhoe workspace is unavailable.");
  return workspace.id;
}

async function waypointsForMissions(
  supabase: TenancyClient,
  missionIds: string[],
): Promise<Map<string, WaypointRowForMap[]>> {
  const grouped = new Map<string, WaypointRowForMap[]>();
  if (missionIds.length === 0) return grouped;

  const { data, error } = await supabase
    .from("wolf_mission_waypoints")
    .select(WAYPOINT_COLUMNS)
    .in("mission_id", missionIds)
    .order("waypoint_sequence", { ascending: true });

  if (error) throw new Error(error.message || "Mission waypoints could not be loaded.");

  for (const row of (data ?? []) as unknown as WaypointRowForMap[]) {
    const list = grouped.get(row.mission_id) ?? [];
    list.push(row);
    grouped.set(row.mission_id, list);
  }
  return grouped;
}

export async function listWolfMissions(workspaceId: string): Promise<WolfMission[]> {
  const supabase = await missionDb();
  const { data, error } = await supabase
    .from("wolf_missions")
    .select(MISSION_COLUMNS)
    .eq("workspace_id", workspaceId)
    .order("updated_at", { ascending: false });

  if (error) throw new Error(error.message || "Missions could not be loaded.");

  const rows = (data ?? []) as unknown as Parameters<typeof mapWolfMissionRow>[0][];
  const waypoints = await waypointsForMissions(
    supabase,
    rows.map((row) => row.id),
  );

  return rows.map((row) => mapWolfMissionRow(row, waypoints.get(row.id) ?? []));
}

export async function getWolfMission(
  workspaceId: string,
  missionId: string,
): Promise<WolfMission | null> {
  const supabase = await missionDb();
  const { data, error } = await supabase
    .from("wolf_missions")
    .select(MISSION_COLUMNS)
    .eq("workspace_id", workspaceId)
    .eq("id", missionId)
    .maybeSingle();

  if (error) throw new Error(error.message || "The mission could not be loaded.");
  if (!data) return null;

  const waypoints = await waypointsForMissions(supabase, [missionId]);
  return mapWolfMissionRow(
    data as unknown as Parameters<typeof mapWolfMissionRow>[0],
    waypoints.get(missionId) ?? [],
  );
}

function waypointPayload(waypoints: WolfMissionInput["waypoints"] | WolfMissionWaypoint[]) {
  return waypoints.map((waypoint) => ({
    latitude: waypoint.latitude,
    longitude: waypoint.longitude,
    altitude: waypoint.altitude,
    speed: waypoint.speed,
    waypointType: waypoint.waypointType,
    action: waypoint.action,
    notes: waypoint.notes,
  }));
}

async function replaceWaypoints(
  supabase: TenancyClient,
  missionId: string,
  waypoints: WolfMissionInput["waypoints"] | WolfMissionWaypoint[],
): Promise<void> {
  const { error } = await supabase.rpc("wolf_replace_mission_waypoints", {
    p_mission_id: missionId,
    p_waypoints: waypointPayload(waypoints),
  });
  if (error) throw new Error(error.message || "Mission waypoints could not be saved.");
}

function missionFields(input: WolfMissionInput) {
  return {
    name: input.name,
    description: input.description,
    mission_type: input.missionType,
    drone_asset_id: input.droneAssetId,
    status: input.status,
    default_altitude_m: input.defaultAltitude,
    default_speed_mps: input.defaultSpeed,
    route_geometry: routeGeometryFor(input.waypoints),
    operational_notes: input.operationalNotes,
  };
}

export async function createWolfMission(
  workspaceId: string,
  input: WolfMissionInput,
  createdBy: string,
): Promise<WolfMission> {
  const supabase = await missionDb();
  const { data, error } = await supabase
    .from("wolf_missions")
    .insert({
      workspace_id: workspaceId,
      created_by: createdBy,
      ...missionFields(input),
    })
    .select(MISSION_COLUMNS)
    .single();

  if (error || !data) {
    throw new Error(error?.message || "The mission could not be created.");
  }

  const missionId = (data as unknown as { id: string }).id;
  await replaceWaypoints(supabase, missionId, input.waypoints);
  const mission = await getWolfMission(workspaceId, missionId);
  if (!mission) throw new Error("The mission could not be loaded after saving.");
  return mission;
}

export async function updateWolfMission(
  workspaceId: string,
  missionId: string,
  value: unknown,
): Promise<WolfMission> {
  const input = normalizeMissionInput(value);
  const supabase = await missionDb();

  const { data, error } = await supabase
    .from("wolf_missions")
    .update(missionFields(input))
    .eq("workspace_id", workspaceId)
    .eq("id", missionId)
    .select(MISSION_COLUMNS)
    .maybeSingle();

  if (error) throw new Error(error.message || "The mission could not be updated.");
  if (!data) throw new Error("Mission not found.");

  await replaceWaypoints(supabase, missionId, input.waypoints);
  const mission = await getWolfMission(workspaceId, missionId);
  if (!mission) throw new Error("The mission could not be loaded after saving.");
  return mission;
}

export async function deleteWolfMission(workspaceId: string, missionId: string): Promise<void> {
  const supabase = await missionDb();
  const { data, error } = await supabase
    .from("wolf_missions")
    .delete()
    .eq("workspace_id", workspaceId)
    .eq("id", missionId)
    .select("id")
    .maybeSingle();

  if (error) throw new Error(error.message || "The mission could not be deleted.");
  if (!data) throw new Error("Mission not found.");
}

export async function duplicateWolfMission(
  workspaceId: string,
  missionId: string,
  createdBy: string,
): Promise<WolfMission> {
  const source = await getWolfMission(workspaceId, missionId);
  if (!source) throw new Error("Mission not found.");

  const copyName = `Copy of ${source.name}`.slice(0, 120);
  return createWolfMission(
    workspaceId,
    {
      name: copyName,
      description: source.description,
      missionType: source.missionType,
      droneAssetId: source.droneAssetId,
      status: "draft",
      defaultAltitude: source.defaultAltitude,
      defaultSpeed: source.defaultSpeed,
      operationalNotes: source.operationalNotes,
      waypoints: source.waypoints.map((waypoint) => ({
        latitude: waypoint.latitude,
        longitude: waypoint.longitude,
        altitude: waypoint.altitude,
        speed: waypoint.speed,
        waypointType: waypoint.waypointType,
        action: waypoint.action,
        notes: waypoint.notes,
      })),
    },
    createdBy,
  );
}
