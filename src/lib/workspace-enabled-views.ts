import { ATTENDANCE_VIEWS, isAttendanceNavView } from "@/lib/attendance/constants";
import { DEMO_WORKSPACE_SLUG } from "@/lib/app-domains";
import { isDemoWorkspaceSlug } from "@/lib/demo/read-only";
import type { InternalOperationsView } from "@/lib/internal-operations-data";
import { isInternalOperationsView } from "@/lib/internal-operations-data";
import { isViewAllowedForGrants } from "@/lib/internal-role-views";
import { isPailexSlug } from "@/lib/pailex/pailex-surface";
import { isPailexWorkspaceView } from "@/lib/pailex/pailex-views";
import { resolveGreenDesertWorkspaceEnablement } from "@/lib/greendesert/greendesert-provisioning";
import { isGreenDesertSlug } from "@/lib/greendesert-surface";
import { WOLF_CENTRAL_ANALYTICS_VIEWS } from "@/lib/wolf/wolf-analytics-nav";
import { WOLF_COURSE_RESPONSE_VIEWS } from "@/lib/wolf/course-response-views";
import { WOLF_PLANTATION_CHALLENGE_VIEWS } from "@/lib/wolf/plantation-challenge-views";
import { WOLF_STABLE_VIEWS } from "@/lib/wolf/stable/views";
import { isIvanhoeSlug } from "@/lib/wolf/ivanhoe-surface";
import { isWolfCentralSlug } from "@/lib/wolf/wolf-surface";
import { isWolfSentinelSlug } from "@/lib/wolf/wolf-sentinel";
import { isWolfSentinelView } from "@/lib/wolf/wolf-sentinel-nav";
import {
  getWorkspaceModuleEntry,
  type WorkspaceModuleCatalogueEntry,
} from "@/lib/platform-workspaces/module-catalogue";
import { isTalantonImpactSlug } from "@/lib/talanton-surface";
import {
  isTalantonTrainingNavView,
  TALANTON_TRAINING_NAV_VIEWS,
} from "@/lib/talanton/training-nav-views";

/** Collect navigable view ids enabled for a workspace from module catalogue metadata. */
export function viewsForWorkspaceEnablement(
  enabledModules: readonly string[] | null | undefined,
  enabledSubModules: readonly string[] | null | undefined,
): InternalOperationsView[] {
  const modules = enabledModules ?? [];
  if (!modules.length) return [];

  const subKeys = new Set(enabledSubModules ?? []);
  const filterSubs = subKeys.size > 0;
  const views = new Set<InternalOperationsView>();

  for (const moduleId of modules) {
    const entry = getWorkspaceModuleEntry(moduleId);
    if (!entry) continue;
    collectModuleViews(entry, moduleId, filterSubs, subKeys, views);
  }

  return [...views];
}

function collectModuleViews(
  entry: WorkspaceModuleCatalogueEntry,
  moduleId: string,
  filterSubs: boolean,
  enabledSubKeys: ReadonlySet<string>,
  views: Set<InternalOperationsView>,
) {
  for (const sub of entry.subModules) {
    if (filterSubs) {
      const key = `${moduleId}:${sub.id}`;
      if (!enabledSubKeys.has(key)) continue;
    }
    if (sub.viewId && isInternalOperationsView(sub.viewId)) {
      views.add(sub.viewId);
    }
  }
}

/**
 * Union explicit operator grants with workspace-enabled catalogue views.
 * Used for Demo/Northstar so enabled modules remain reachable even when legacy
 * operator rows omit newer submodule view ids (e.g. Fundraising, Technical Files).
 */
export function mergeAllowedViewsWithWorkspaceEnablement(
  allowedViews: InternalOperationsView[] | null | undefined,
  enabledModules: readonly string[] | null | undefined,
  enabledSubModules: readonly string[] | null | undefined,
): InternalOperationsView[] | null {
  if (allowedViews == null) return null;

  const enabledViews = viewsForWorkspaceEnablement(enabledModules, enabledSubModules);
  if (!enabledViews.length) return allowedViews;

  const merged = new Set<InternalOperationsView>(allowedViews);
  for (const view of enabledViews) merged.add(view);
  return [...merged];
}

/**
 * Grant check with workspace catalogue fallback for Demo/Northstar.
 * Keeps explicit operator grants authoritative on customer workspaces.
 */
export function isViewAllowedForWorkspaceGrants(
  view: InternalOperationsView,
  allowedViews: readonly InternalOperationsView[] | null | undefined,
  options?: {
    enabledModules?: readonly string[] | null;
    enabledSubModules?: readonly string[] | null;
    workspaceSlug?: string | null;
  },
): boolean {
  if (isViewAllowedForGrants(view, allowedViews)) return true;

  const slug = String(options?.workspaceSlug ?? "")
    .trim()
    .toLowerCase();
  if (isAttendanceNavView(view) && (slug === DEMO_WORKSPACE_SLUG || slug === "demo")) {
    return true;
  }

  if (isPailexSlug(slug) && isPailexWorkspaceView(view)) return true;

  if (isWolfSentinelSlug(slug) && isWolfSentinelView(view)) {
    return true;
  }

  if (isIvanhoeSlug(slug)) {
    const enabledViews = viewsForWorkspaceEnablement(
      options?.enabledModules,
      options?.enabledSubModules,
    );
    if (enabledViews.includes(view)) return true;
  }

  if (isWolfCentralSlug(slug)) {
    if ((WOLF_CENTRAL_ANALYTICS_VIEWS as readonly string[]).includes(view)) return true;
    if ((WOLF_COURSE_RESPONSE_VIEWS as readonly string[]).includes(view)) return true;
    if ((WOLF_PLANTATION_CHALLENGE_VIEWS as readonly string[]).includes(view)) return true;
    if ((WOLF_STABLE_VIEWS as readonly string[]).includes(view)) return true;
    const enabledViews = viewsForWorkspaceEnablement(
      options?.enabledModules,
      options?.enabledSubModules,
    );
    if (enabledViews.includes(view)) return true;
  }

  if (isGreenDesertSlug(slug)) {
    const enablement = resolveGreenDesertWorkspaceEnablement({
      workspaceSlug: slug,
      enabledModules: options?.enabledModules,
      enabledSubModules: options?.enabledSubModules,
    });
    const enabledViews = viewsForWorkspaceEnablement(
      enablement?.enabledModules ?? options?.enabledModules,
      enablement?.enabledSubModules ?? options?.enabledSubModules,
    );
    if (enabledViews.includes(view)) return true;
  }

  if (isTalantonImpactSlug(slug)) {
    const modules = options?.enabledModules ?? [];
    if (modules.includes("training") && isTalantonTrainingNavView(view)) {
      return true;
    }
  }

  if (slug !== DEMO_WORKSPACE_SLUG && slug !== "demo") return false;

  const enabledViews = viewsForWorkspaceEnablement(
    options?.enabledModules,
    options?.enabledSubModules,
  );
  return enabledViews.includes(view);
}

/** WOLF operators: union explicit grants with enabled catalogue views (incl. Sales Management). */
export function applyWolfWorkspaceAllowedViews(
  allowedViews: InternalOperationsView[] | null | undefined,
  workspaceSlug: string | null | undefined,
  enabledModules: readonly string[] | null | undefined,
  enabledSubModules: readonly string[] | null | undefined,
): InternalOperationsView[] | null {
  if (!isWolfCentralSlug(workspaceSlug)) return allowedViews ?? null;
  const merged = mergeAllowedViewsWithWorkspaceEnablement(
    allowedViews,
    enabledModules,
    enabledSubModules,
  );
  if (merged == null) return null;
  const next = new Set<InternalOperationsView>(merged);
  for (const view of WOLF_COURSE_RESPONSE_VIEWS) next.add(view);
  for (const view of WOLF_PLANTATION_CHALLENGE_VIEWS) next.add(view);
  for (const view of WOLF_STABLE_VIEWS) next.add(view);
  return [...next];
}

/** Demo operators: union legacy explicit grants with all enabled catalogue views. */
export function applyDemoWorkspaceAllowedViews(
  allowedViews: InternalOperationsView[] | null | undefined,
  workspaceSlug: string | null | undefined,
  enabledModules: readonly string[] | null | undefined,
  enabledSubModules: readonly string[] | null | undefined,
): InternalOperationsView[] | null {
  if (!isDemoWorkspaceSlug(workspaceSlug)) return allowedViews ?? null;
  const merged = mergeAllowedViewsWithWorkspaceEnablement(
    allowedViews,
    enabledModules,
    enabledSubModules,
  );
  if (merged == null) return null;
  const next = new Set<InternalOperationsView>(merged);
  for (const view of ATTENDANCE_VIEWS) next.add(view);
  return [...next];
}

/** Green Desert operators: union explicit grants with full catalogue enablement. */
export function applyGreenDesertWorkspaceAllowedViews(
  allowedViews: InternalOperationsView[] | null | undefined,
  workspaceSlug: string | null | undefined,
  enabledModules: readonly string[] | null | undefined,
  enabledSubModules: readonly string[] | null | undefined,
): InternalOperationsView[] | null {
  if (!isGreenDesertSlug(workspaceSlug)) return allowedViews ?? null;

  const enablement = resolveGreenDesertWorkspaceEnablement({
    workspaceSlug,
    enabledModules,
    enabledSubModules,
  });
  if (!enablement) return allowedViews ?? null;

  return mergeAllowedViewsWithWorkspaceEnablement(
    allowedViews,
    enablement.enabledModules,
    enablement.enabledSubModules,
  );
}

/** Talanton: union portfolio Training nav views when the Training module is enabled. */
export function applyTalantonWorkspaceAllowedViews(
  allowedViews: InternalOperationsView[] | null | undefined,
  workspaceSlug: string | null | undefined,
  enabledModules: readonly string[] | null | undefined,
): InternalOperationsView[] | null {
  if (!isTalantonImpactSlug(workspaceSlug)) return allowedViews ?? null;
  const modules = enabledModules ?? [];
  if (!modules.includes("training")) return allowedViews ?? null;

  const merged = new Set<InternalOperationsView>(allowedViews ?? []);
  for (const view of TALANTON_TRAINING_NAV_VIEWS) merged.add(view);
  return [...merged];
}

/** Ivanhoe (and provisioned WOLF customer ops): union grants with Tools submodule views. */
export function applyIvanhoeWorkspaceAllowedViews(
  allowedViews: InternalOperationsView[] | null | undefined,
  workspaceSlug: string | null | undefined,
  enabledModules: readonly string[] | null | undefined,
  enabledSubModules: readonly string[] | null | undefined,
): InternalOperationsView[] | null {
  if (!isIvanhoeSlug(workspaceSlug)) return allowedViews ?? null;
  return mergeAllowedViewsWithWorkspaceEnablement(
    allowedViews,
    enabledModules,
    enabledSubModules,
  );
}

/** Apply workspace-specific catalogue view merges (Demo, then Green Desert). */
export function applyWorkspaceCatalogueAllowedViews(
  allowedViews: InternalOperationsView[] | null | undefined,
  workspaceSlug: string | null | undefined,
  enabledModules: readonly string[] | null | undefined,
  enabledSubModules: readonly string[] | null | undefined,
): InternalOperationsView[] | null {
  const talantonMerged = applyTalantonWorkspaceAllowedViews(
    allowedViews,
    workspaceSlug,
    enabledModules,
  );
  const demoMerged = applyDemoWorkspaceAllowedViews(
    talantonMerged,
    workspaceSlug,
    enabledModules,
    enabledSubModules,
  );
  const wolfMerged = applyWolfWorkspaceAllowedViews(
    demoMerged,
    workspaceSlug,
    enabledModules,
    enabledSubModules,
  );
  const ivanhoeMerged = applyIvanhoeWorkspaceAllowedViews(
    wolfMerged,
    workspaceSlug,
    enabledModules,
    enabledSubModules,
  );
  return applyGreenDesertWorkspaceAllowedViews(
    ivanhoeMerged,
    workspaceSlug,
    enabledModules,
    enabledSubModules,
  );
}
