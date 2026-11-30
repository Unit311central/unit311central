/**
 * Ivanhoe Mine workspace module enablement — WOLF field / guard operations.
 */

export const IVANHOE_ENABLED_MODULES = [
  "home",
  "wolf-fleet",
  "wolf-drone-operations",
  "tools",
  "support-desk",
  "settings",
] as const;

export function ivanhoeEnabledModules(): string[] {
  return [...IVANHOE_ENABLED_MODULES];
}

export function ivanhoeEnabledSubModules(): string[] {
  return [
    "home:home",
    "wolf-fleet:wolf-fleet",
    "wolf-drone-operations:wolf-drone-operations",
    "tools:tools",
    "tools:wolf-phone-link",
    "tools:wolf-guard-directory",
    "tools:wolf-phone-asset-registry",
    "support-desk:support-desk",
    "settings:settings",
    "settings:users",
  ];
}