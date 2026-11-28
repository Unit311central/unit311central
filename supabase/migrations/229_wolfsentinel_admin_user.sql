-- WOLF Sentinel workspace administrator — full module access (allowed_views null).
-- Login: admin@wolfsentinel.com (password via provision script / stored hash).

DO $$
DECLARE
  v_sentinel_id uuid;
  v_user_id uuid;
  v_password_hash text := 'admin@wolfsentinel.com-salt-v1:7e3dbe5134e20fe65765b11afc35cfb42990073e38bd7fd3d5498d6f5b9ecc2aed89a455b41a87f461a13b7f7ce0f329c79fbe98955b9bec7b6b306ac868169a';
  v_roles jsonb := '["Board","Exec","Manager","Associate","Admin"]'::jsonb;
  v_departments jsonb := '["Board","Exec","Manager","Engineering","Sales","Finance","Operations","HR","Corporate","Technology"]'::jsonb;
  v_enabled_modules jsonb := '[
    "home","business-central","sales-management","operations","business-productivity","support-desk","settings"
  ]'::jsonb;
  v_now timestamptz := now();
BEGIN
  SELECT id INTO v_sentinel_id FROM public.workspaces WHERE slug = 'wolfsentinel' LIMIT 1;
  IF v_sentinel_id IS NULL THEN
    RAISE NOTICE '229_wolfsentinel_admin_user: wolfsentinel workspace missing — skipped';
    RETURN;
  END IF;

  UPDATE public.workspace_admin_metadata
  SET
    contact_email = 'admin@wolfsentinel.com',
    contact_name = 'WOLF Sentinel Administrator',
    enabled_modules = v_enabled_modules,
    updated_at = v_now
  WHERE workspace_id = v_sentinel_id;

  SELECT id INTO v_user_id
  FROM public.platform_users
  WHERE lower(username) = 'admin@wolfsentinel.com' OR lower(email) = 'admin@wolfsentinel.com'
  LIMIT 1;

  IF v_user_id IS NULL THEN
    v_user_id := gen_random_uuid();
    INSERT INTO public.platform_users (
      id, workspace_id, username, email, display_name, user_type, is_active,
      password_hash, redirect_path, client_name, email_verified_at, created_at, updated_at
    ) VALUES (
      v_user_id, v_sentinel_id, 'admin@wolfsentinel.com', 'admin@wolfsentinel.com',
      'WOLF Sentinel Administrator', 'internal', true,
      v_password_hash, '/dashboard', 'WOLF Sentinel', v_now, v_now, v_now
    );
    RAISE NOTICE '229_wolfsentinel_admin_user: created admin@wolfsentinel.com';
  ELSE
    UPDATE public.platform_users SET
      workspace_id = v_sentinel_id,
      username = 'admin@wolfsentinel.com',
      email = 'admin@wolfsentinel.com',
      password_hash = v_password_hash,
      display_name = 'WOLF Sentinel Administrator',
      user_type = 'internal',
      is_active = true,
      email_verified_at = COALESCE(email_verified_at, v_now),
      redirect_path = '/dashboard',
      client_name = 'WOLF Sentinel',
      updated_at = v_now
    WHERE id = v_user_id;
    RAISE NOTICE '229_wolfsentinel_admin_user: updated admin@wolfsentinel.com';
  END IF;

  INSERT INTO public.workspace_users (workspace_id, user_id, role, is_owner, created_at, updated_at)
  SELECT v_sentinel_id, v_user_id, 'admin', true, v_now, v_now
  WHERE NOT EXISTS (
    SELECT 1 FROM public.workspace_users wu
    WHERE wu.workspace_id = v_sentinel_id AND wu.user_id = v_user_id
  );

  UPDATE public.workspace_users
  SET role = 'admin', is_owner = true, updated_at = v_now
  WHERE workspace_id = v_sentinel_id AND user_id = v_user_id;

  INSERT INTO public.internal_operators (
    id, operator_label, full_name, username, email, phone, role, roles, department, departments,
    status, region, license_id, notes, allowed_views, dashboard_prefs, created_at, updated_at
  ) VALUES (
    v_user_id::text, 'WOLF Sentinel Admin', 'WOLF Sentinel Administrator', 'admin@wolfsentinel.com',
    'admin@wolfsentinel.com', null,
    'Admin', v_roles, 'Corporate', v_departments, 'Active', 'United Kingdom', null,
    'WOLF Sentinel full-access administrator', null,
    jsonb_build_object('homeTiles', jsonb_build_array('executive-brief', 'commercial', 'operations', 'projects')),
    v_now, v_now
  )
  ON CONFLICT (id) DO UPDATE SET
    operator_label = EXCLUDED.operator_label,
    full_name = EXCLUDED.full_name,
    username = EXCLUDED.username,
    email = EXCLUDED.email,
    role = 'Admin',
    roles = v_roles,
    department = 'Corporate',
    departments = v_departments,
    status = 'Active',
    allowed_views = null,
    updated_at = v_now;
END $$;