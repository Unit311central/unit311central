-- WOLF Sentinel customer workspace.
-- Live host: wolfsentinel.unit311central.com

DO $$
DECLARE
  v_sentinel_id uuid;
BEGIN
  SELECT id INTO v_sentinel_id FROM public.workspaces WHERE slug = 'wolfsentinel' LIMIT 1;

  IF v_sentinel_id IS NULL THEN
    INSERT INTO public.workspaces (name, slug, workspace_type, status)
    VALUES ('WOLF Sentinel', 'wolfsentinel', 'Customer', 'Active')
    RETURNING id INTO v_sentinel_id;
    RAISE NOTICE '228_wolfsentinel_workspace_tenancy: created workspace slug=wolfsentinel';
  ELSE
    RAISE NOTICE '228_wolfsentinel_workspace_tenancy: workspace slug=wolfsentinel already exists';
  END IF;

  PERFORM public.ensure_workspace_foundation(v_sentinel_id, 'unit311');

  INSERT INTO public.workspace_host_aliases (alias_subdomain, workspace_id, workspace_slug)
  VALUES ('wolfsentinel', v_sentinel_id, 'wolfsentinel')
  ON CONFLICT (alias_subdomain) DO UPDATE SET
    workspace_id = excluded.workspace_id,
    workspace_slug = excluded.workspace_slug;

  INSERT INTO public.workspace_admin_metadata (
    workspace_id,
    company_name,
    contact_name,
    contact_email,
    country,
    description,
    branding_display_name,
    customer_hostname,
    enabled_modules,
    enabled_sub_modules,
    pending_employees,
    pending_clients,
    created_by,
    created_at,
    updated_at
  )
  VALUES (
    v_sentinel_id,
    'WOLF Sentinel',
    'WOLF Sentinel Administrator',
    'admin@wolfsentinel.com',
    'United Kingdom',
    'WOLF Sentinel operator workspace (Business Central client views, WOLF-scoped data).',
    'WOLF Sentinel',
    'wolfsentinel',
    '["home","business-central","sales-management","operations","business-productivity","support-desk","settings"]'::jsonb,
    '[]'::jsonb,
    '[]'::jsonb,
    '[]'::jsonb,
    'migration-228',
    now(),
    now()
  )
  ON CONFLICT (workspace_id) DO UPDATE SET
    company_name = excluded.company_name,
    branding_display_name = excluded.branding_display_name,
    customer_hostname = excluded.customer_hostname,
    description = excluded.description,
    enabled_modules = excluded.enabled_modules,
    updated_at = now();
END $$;