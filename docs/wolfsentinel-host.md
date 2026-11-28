# WOLF Sentinel host (`wolfsentinel.unit311central.com`)

WOLF Sentinel is a **host-only surface** over the **Unit311 Internal** workspace (`unit311`). It is not a separate Postgres tenant.

## Operators

- Provision Internal (`unit311`) `platform_users` + `internal_operators` with `allowed_views: null`.
- Example: `admin@wolfsentinel.com` via `supabase/migrations/229_wolfsentinel_admin_user.sql` and `scripts/provision-wolfsentinel-admin-user.mjs`.

## Vercel / DNS (required)

The hostname **must** be served by the same Vercel project as `internal.unit311central.com` and `wolf.unit311central.com` (`unit311central`).

If `wolfsentinel.*` is attached to a different deployment (e.g. a one-off login stub or published preview), `/api/auth/login` returns 404 and sign-in will fail even when credentials are valid on Internal.

**Fix:** Vercel → `unit311central` → Settings → Domains → add or move `wolfsentinel.unit311central.com` to this project; remove the hostname from any other project. Wildcard `*.unit311central.com` should point at the same target as `wolf` / `mam`.

**Verify:** `curl -I -X POST https://wolfsentinel.unit311central.com/api/auth/login` should return **405** or **400**, not **404**. Response should include `x-unit311-workspace-slug: wolfsentinel` on `/login`.