-- Ensure admin@wolfsentinel.com is bound to Internal workspace (unit311) with operator access.

DO $$
DECLARE
  v_unit311_id uuid;
  v_user_id uuid;
  v_now timestamptz := now();
BEGIN
  SELECT id INTO v_unit311_id FROM public.workspaces WHERE slug = 'unit311' LIMIT 1;
  IF v_unit311_id IS NULL THEN RETURN; END IF;

  SELECT id INTO v_user_id
  FROM public.platform_users
  WHERE lower(email) = 'admin@wolfsentinel.com'
  LIMIT 1;

  IF v_user_id IS NULL THEN RETURN; END IF;

  UPDATE public.platform_users SET
    workspace_id = v_unit311_id,
    user_type = 'internal',
    is_active = true,
    client_name = 'Unit311 Central',
    updated_at = v_now
  WHERE id = v_user_id;

  INSERT INTO public.workspace_users (workspace_id, user_id, role, is_owner, created_at, updated_at)
  SELECT v_unit311_id, v_user_id, 'admin', false, v_now, v_now
  WHERE NOT EXISTS (
    SELECT 1 FROM public.workspace_users
    WHERE workspace_id = v_unit311_id AND user_id = v_user_id
  );
END $$;