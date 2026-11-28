-- WOLF Sentinel operator login on Internal (unit311) workspace — full access.
-- Login: admin@wolfsentinel.com (password via provision script / stored hash).

DO $$
DECLARE
  v_unit311_id uuid;
  v_user_id uuid;
  v_password_hash text := 'admin@wolfsentinel.com-salt-v1:7e3dbe5134e20fe65765b11afc35cfb42990073e38bd7fd3d5498d6f5b9ecc2aed89a455b41a87f461a13b7f7ce0f329c79fbe98955b9bec7b6b306ac868169a';
  v_roles jsonb := '["Board","Exec","Manager","Associate","Admin"]'::jsonb;
  v_departments jsonb := '["Board","Exec","Manager","Engineering","Sales","Finance","Operations","HR","Corporate","Technology"]'::jsonb;
  v_now timestamptz := now();
BEGIN
  SELECT id INTO v_unit311_id FROM public.workspaces WHERE slug = 'unit311' LIMIT 1;
  IF v_unit311_id IS NULL THEN
    RAISE NOTICE '229_wolfsentinel_admin_user: unit311 workspace missing — skipped';
    RETURN;
  END IF;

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
      v_user_id, v_unit311_id, 'admin@wolfsentinel.com', 'admin@wolfsentinel.com',
      'WOLF Sentinel Administrator', 'internal', true,
      v_password_hash, '/dashboard', 'Unit311 Central', v_now, v_now, v_now
    );
    RAISE NOTICE '229_wolfsentinel_admin_user: created admin@wolfsentinel.com';
  ELSE
    UPDATE public.platform_users SET
      workspace_id = v_unit311_id,
      username = 'admin@wolfsentinel.com',
      email = 'admin@wolfsentinel.com',
      password_hash = v_password_hash,
      display_name = 'WOLF Sentinel Administrator',
      user_type = 'internal',
      is_active = true,
      email_verified_at = COALESCE(email_verified_at, v_now),
      redirect_path = '/dashboard',
      client_name = 'Unit311 Central',
      updated_at = v_now
    WHERE id = v_user_id;
    RAISE NOTICE '229_wolfsentinel_admin_user: updated admin@wolfsentinel.com';
  END IF;

  INSERT INTO public.internal_operators (
    id, operator_label, full_name, username, email, phone, role, roles, department, departments,
    status, region, license_id, notes, allowed_views, dashboard_prefs, created_at, updated_at
  ) VALUES (
    v_user_id::text, 'WOLF Sentinel Admin', 'WOLF Sentinel Administrator', 'admin@wolfsentinel.com',
    'admin@wolfsentinel.com', null,
    'Admin', v_roles, 'Corporate', v_departments, 'Active', 'United Kingdom', null,
    'WOLF Sentinel full-access administrator (Internal workspace)', null,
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