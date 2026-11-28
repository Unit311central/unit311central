-- Remove mistaken Customer workspace slug=wolfsentinel (Sentinel is host-only over unit311).

DO $$
DECLARE
  v_sentinel_id uuid;
  v_unit311_id uuid;
  v_user_id uuid;
  v_now timestamptz := now();
BEGIN
  SELECT id INTO v_unit311_id FROM public.workspaces WHERE slug = 'unit311' LIMIT 1;
  SELECT id INTO v_sentinel_id FROM public.workspaces WHERE slug = 'wolfsentinel' LIMIT 1;

  IF v_sentinel_id IS NULL THEN
    RAISE NOTICE '230_remove_wolfsentinel_customer_workspace: no wolfsentinel workspace — skipped';
    RETURN;
  END IF;

  IF v_unit311_id IS NOT NULL THEN
    SELECT id INTO v_user_id
    FROM public.platform_users
    WHERE lower(email) = 'admin@wolfsentinel.com'
    LIMIT 1;

    IF v_user_id IS NOT NULL THEN
      UPDATE public.platform_users SET
        workspace_id = v_unit311_id,
        client_name = 'Unit311 Central',
        updated_at = v_now
      WHERE id = v_user_id;
    END IF;
  END IF;

  DELETE FROM public.workspace_users WHERE workspace_id = v_sentinel_id;
  DELETE FROM public.file_folders WHERE workspace_id = v_sentinel_id;
  DELETE FROM public.file_categories WHERE workspace_id = v_sentinel_id;
  DELETE FROM public.workspace_modules WHERE workspace_id = v_sentinel_id;
  DELETE FROM public.workspace_settings WHERE workspace_id = v_sentinel_id;
  DELETE FROM public.workspace_admin_metadata WHERE workspace_id = v_sentinel_id;
  DELETE FROM public.workspace_host_aliases WHERE workspace_id = v_sentinel_id OR alias_subdomain = 'wolfsentinel';
  DELETE FROM public.workspaces WHERE id = v_sentinel_id;

  RAISE NOTICE '230_remove_wolfsentinel_customer_workspace: removed slug=wolfsentinel';
END $$;