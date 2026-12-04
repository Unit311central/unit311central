# WOLF Sentinel host (`wolfsentinel.unit311central.com`)

WOLF Sentinel is a **separate application** (Vercel project `wolf-aeris`, repository `Unit311central/wolf-ai`, app directory `cloud/`). It uses Supabase project `wolf-cloud` (`nakama-ai`) for Sentinel Auth and workspace membership.

## Central user management

- Operators such as `admin@wolfsentinel.com` are **created in Internal Unit311 Central** (`internal.unit311central.com`) on workspace `unit311` (`platform_users` + `internal_operators`).
- Sentinel login validates those credentials against **`POST https://internal.unit311central.com/api/auth/login`**, then establishes a **wolf-cloud Supabase session** and stores the Core platform session cookie for server-side Core API calls (client directory, wolf stream filtering).
- Do **not** provision Sentinel-only users outside this flow except the idempotent `cloud/scripts/create-sentinel-admin.mjs` sync to wolf-cloud when running operations tasks.

## DNS / Vercel

- The hostname must remain on the **wolf-aeris** deployment, not the main `unit311central` Vercel project.
- Unit311 Core data (clients, BC views) is reached **from Sentinel** via the platform session bridge; Business Central client routes stay on the Sentinel host (`/workspace/business-central/clients*`, `/dashboard?view=…`).

## Verify

- `https://wolfsentinel.unit311central.com/login` serves the Sentinel login (Supabase Auth UI).
- After login, Business Central → Client Dashboard / Client Directory remain on `wolfsentinel.unit311central.com` and load WOLF clients from Core when the operator has Internal access.