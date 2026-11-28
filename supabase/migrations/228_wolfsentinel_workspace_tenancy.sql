-- WOLF Sentinel (wolfsentinel.unit311central.com) is a host-only surface over the
-- Unit311 Internal workspace — not a separate Postgres tenant. No-op migration.

DO $$
BEGIN
  RAISE NOTICE '228_wolfsentinel_workspace_tenancy: skipped (Sentinel uses unit311 workspace)';
END $$;