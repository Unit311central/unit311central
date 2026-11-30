/**
 * WOLF Mission Planner data model.
 *
 * DJI-neutral: a mission is a named, workspace-scoped plan made of ordered
 * waypoints. No upload, aircraft-control or execution state lives here.
 */

export const WOLF_MISSION_TYPES = [
  "patrol",
  "perimeter-patrol",
  "inspection",
  "mapping",
  "surveillance",
] as const;

export type WolfMissionType = (typeof WOLF_MISSION_TYPES)[number];

export const WOLF_MISSION_TYPE_LABELS: Record<WolfMissionType, string> = {
  patrol: "Patrol",
  "perimeter-patrol": "Perimeter Patrol",
  inspection: "Inspection",
  mapping: "Mapping",
  surveillance: "Surveillance",
};

export const WOLF_MISSION_STATUSES = [
  "draft",
  "planned",
  "ready-for-review",
  "archived",
] as const;

export type WolfMissionStatus = (typeof WOLF_MISSION_STATUSES)[number];

export const WOLF_MISSION_STATUS_LABELS: Record<WolfMissionStatus, string> = {
  draft: "Draft",
  planned: "Planned",
  "ready-for-review": "Ready for Review",
  archived: "Archived",
};

export const WOLF_WAYPOINT_TYPES = [
  "waypoint",
  "perimeter",
  "inspection",
  "mapping",
  "surveillance",
] as const;

export type WolfWaypointType = (typeof WOLF_WAYPOINT_TYPES)[number];

export const WOLF_WAYPOINT_TYPE_LABELS: Record<WolfWaypointType, string> = {
  waypoint: "Waypoint",
  perimeter: "Perimeter",
  inspection: "Inspection",
  mapping: "Mapping",
  surveillance: "Surveillance",
};

export const MISSION_NAME_MAX_LENGTH = 120;
export const MISSION_DESCRIPTION_MAX_LENGTH = 2000;
export const MISSION_NOTES_MAX_LENGTH = 4000;
export const MISSION_MAX_WAYPOINTS = 1000;
export const MISSION_MAX_ALTITUDE_M = 500;
export const MISSION_MAX_SPEED_MPS = 30;

export type WolfMissionWaypoint = {
  id: string;
  sequence: number;
  latitude: number;
  longitude: number;
  altitude: number;
  speed: number;
  waypointType: WolfWaypointType;
  action: string;
  notes: string;
};

export type WolfMissionRouteGeometry = {
  type: "LineString";
  coordinates: [number, number][];
};

export type WolfMission = {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  missionType: WolfMissionType;
  droneAssetId: string | null;
  status: WolfMissionStatus;
  defaultAltitude: number;
  defaultSpeed: number;
  routeGeometry: WolfMissionRouteGeometry;
  operationalNotes: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  waypoints: WolfMissionWaypoint[];
};

export type WolfMissionInput = {
  name: string;
  description: string;
  missionType: WolfMissionType;
  droneAssetId: string | null;
  status: WolfMissionStatus;
  defaultAltitude: number;
  defaultSpeed: number;
  operationalNotes: string;
  waypoints: Array<{
    id?: string;
    latitude: number;
    longitude: number;
    altitude: number;
    speed: number;
    waypointType: WolfWaypointType;
    action: string;
    notes: string;
  }>;
};

type MissionRow = {
  id: string;
  workspace_id: string;
  name: string;
  description: string | null;
  mission_type: string;
  drone_asset_id: string | null;
  status: string;
  default_altitude_m: number | string | null;
  default_speed_mps: number | string | null;
  route_geometry: unknown;
  operational_notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

type WaypointRow = {
  id: string;
  mission_id: string;
  waypoint_sequence: number;
  latitude: number | string;
  longitude: number | string;
  altitude_m: number | string | null;
  speed_mps: number | string | null;
  waypoint_type: string;
  action: string | null;
  notes: string | null;
};

export class WolfMissionValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WolfMissionValidationError";
  }
}

function text(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function finiteNumber(
  value: unknown,
  label: string,
  min: number,
  max: number,
  decimals = 1,
): number {
  const parsed = typeof value === "number" ? value : Number(String(value ?? "").trim());
  if (!Number.isFinite(parsed)) {
    throw new WolfMissionValidationError(`${label} must be a number.`);
  }
  if (parsed < min || parsed > max) {
    throw new WolfMissionValidationError(`${label} must be between ${min} and ${max}.`);
  }
  const factor = 10 ** decimals;
  return Math.round(parsed * factor) / factor;
}

function missionType(value: unknown): WolfMissionType {
  const normalized = String(value ?? "").trim().toLowerCase();
  const match = WOLF_MISSION_TYPES.find((type) => type === normalized);
  if (!match) throw new WolfMissionValidationError("Choose a valid mission type.");
  return match;
}

function missionStatus(value: unknown): WolfMissionStatus {
  const normalized = String(value ?? "").trim().toLowerCase();
  const match = WOLF_MISSION_STATUSES.find((status) => status === normalized);
  if (!match) throw new WolfMissionValidationError("Choose a valid mission status.");
  return match;
}

function waypointType(value: unknown): WolfWaypointType {
  const normalized = String(value ?? "").trim().toLowerCase();
  const match = WOLF_WAYPOINT_TYPES.find((type) => type === normalized);
  if (!match) throw new WolfMissionValidationError("Choose a valid waypoint type.");
  return match;
}

export function normalizeMissionInput(value: unknown): WolfMissionInput {
  if (!value || typeof value !== "object") {
    throw new WolfMissionValidationError("Invalid mission payload.");
  }
  const body = value as Record<string, unknown>;

  const name = text(body.name, MISSION_NAME_MAX_LENGTH);
  if (!name) throw new WolfMissionValidationError("Mission name is required.");

  const rawWaypoints = Array.isArray(body.waypoints) ? body.waypoints : [];
  if (rawWaypoints.length > MISSION_MAX_WAYPOINTS) {
    throw new WolfMissionValidationError(`A mission is limited to ${MISSION_MAX_WAYPOINTS} waypoints.`);
  }

  const waypoints = rawWaypoints.map((item, index) => {
    if (!item || typeof item !== "object") {
      throw new WolfMissionValidationError(`Waypoint ${index + 1} is invalid.`);
    }
    const waypoint = item as Record<string, unknown>;
    return {
      latitude: Number(
        finiteNumber(waypoint.latitude, `Waypoint ${index + 1} latitude`, -90, 90, 6).toFixed(6),
      ),
      longitude: Number(
        finiteNumber(waypoint.longitude, `Waypoint ${index + 1} longitude`, -180, 180, 6).toFixed(6),
      ),
      altitude: finiteNumber(
        waypoint.altitude,
        `Waypoint ${index + 1} altitude`,
        0,
        MISSION_MAX_ALTITUDE_M,
      ),
      speed: finiteNumber(waypoint.speed, `Waypoint ${index + 1} speed`, 0, MISSION_MAX_SPEED_MPS),
      waypointType: waypointType(waypoint.waypointType),
      action: text(waypoint.action, 200),
      notes: text(waypoint.notes, 500),
    };
  });

  return {
    name,
    description: text(body.description, MISSION_DESCRIPTION_MAX_LENGTH),
    missionType: missionType(body.missionType),
    droneAssetId: text(body.droneAssetId, 160) || null,
    status: missionStatus(body.status),
    defaultAltitude: finiteNumber(
      body.defaultAltitude,
      "Flight altitude",
      0,
      MISSION_MAX_ALTITUDE_M,
    ),
    defaultSpeed: finiteNumber(body.defaultSpeed, "Flight speed", 0, MISSION_MAX_SPEED_MPS),
    operationalNotes: text(body.operationalNotes, MISSION_NOTES_MAX_LENGTH),
    waypoints,
  };
}

export function routeGeometryFor(
  waypoints: Array<{ latitude: number; longitude: number }>,
): WolfMissionRouteGeometry {
  return {
    type: "LineString",
    coordinates: waypoints.map((waypoint) => [waypoint.longitude, waypoint.latitude]),
  };
}

export function mapWolfMissionRow(row: MissionRow, waypoints: WaypointRow[]): WolfMission {
  const type = WOLF_MISSION_TYPES.find((candidate) => candidate === row.mission_type) ?? "patrol";
  const status = WOLF_MISSION_STATUSES.find((candidate) => candidate === row.status) ?? "draft";
  const geometry = row.route_geometry as WolfMissionRouteGeometry | null;

  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    description: row.description ?? "",
    missionType: type,
    droneAssetId: row.drone_asset_id ?? null,
    status,
    defaultAltitude: Number(row.default_altitude_m ?? 60),
    defaultSpeed: Number(row.default_speed_mps ?? 8),
    routeGeometry:
      geometry && geometry.type === "LineString" && Array.isArray(geometry.coordinates)
        ? geometry
        : { type: "LineString", coordinates: [] },
    operationalNotes: row.operational_notes ?? "",
    createdBy: row.created_by ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    waypoints: waypoints
      .slice()
      .sort((a, b) => a.waypoint_sequence - b.waypoint_sequence)
      .map((waypoint, index) => ({
        id: waypoint.id,
        sequence: index + 1,
        latitude: Number(waypoint.latitude),
        longitude: Number(waypoint.longitude),
        altitude: Number(waypoint.altitude_m ?? 60),
        speed: Number(waypoint.speed_mps ?? 8),
        waypointType:
          WOLF_WAYPOINT_TYPES.find((candidate) => candidate === waypoint.waypoint_type) ?? "waypoint",
        action: waypoint.action ?? "",
        notes: waypoint.notes ?? "",
      })),
  };
}

export type MissionRowForMap = MissionRow;
export type WaypointRowForMap = WaypointRow;
