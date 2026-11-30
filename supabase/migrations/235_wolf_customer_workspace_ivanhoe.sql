-- Ivanhoe Mine customer workspace (ivanhoe) for Central Add User → WOLF context.
-- Links internal_clients.client-ivanhoe-mine to a provisioned tenant (not only Unit311 Central).

do $$
declare
  v_workspace_id uuid;
  v_central_id uuid;
  v_wolf_modules jsonb := '["home","wolf-fleet","wolf-drone-operations","tools","support-desk","settings"]'::jsonb;
  v_wolf_sub_modules jsonb := '["home:home","wolf-fleet:wolf-fleet","wolf-drone-operations:wolf-drone-operations","tools:tools","support-desk:support-desk","settings:settings","settings:users"]'::jsonb;
begin
  select w.id into v_central_id from public.workspaces w where w.slug = 'unit311' limit 1;
  if v_central_id is null then
    raise notice '235_wolf_customer_workspace_ivanhoe: unit311 workspace missing — skipped';
    return;
  end if;

  select w.id into v_workspace_id from public.workspaces w where w.slug = 'ivanhoe' limit 1;
  if v_workspace_id is null then
    v_workspace_id := public.provision_workspace('Ivanhoe Mine', 'ivanhoe');
    update public.workspaces
    set status = 'Active', workspace_type = 'Customer', updated_at = now()
    where id = v_workspace_id;
  end if;

  insert into public.workspace_admin_metadata (
    workspace_id,
    company_name,
    contact_name,
    contact_email,
    country,
    description,
    branding_display_name,
    enabled_modules,
    enabled_sub_modules,
    created_by,
    provisioning_database_status,
    provisioning_workspace_record_status,
    provisioning_last_message,
    customer_hostname
  )
  values (
    v_workspace_id,
    'Ivanhoe Mine',
    'WOLF Operations',
    '',
    'Zimbabwe',
    'WOLF customer workspace — Ivanhoe mine site (guard phones, fleet, drones).',
    'Ivanhoe Mine',
    v_wolf_modules,
    v_wolf_sub_modules,
    '235_wolf_customer_workspace_ivanhoe',
    'complete',
    'complete',
    'Ivanhoe customer workspace provisioned for Central user management.',
    'ivanhoe'
  )
  on conflict (workspace_id) do update set
    company_name = excluded.company_name,
    branding_display_name = excluded.branding_display_name,
    enabled_modules = excluded.enabled_modules,
    enabled_sub_modules = excluded.enabled_sub_modules,
    customer_hostname = excluded.customer_hostname,
    description = excluded.description,
    updated_at = now();

  insert into public.workspace_host_aliases (alias_subdomain, workspace_id, workspace_slug)
  values ('ivanhoe', v_workspace_id, 'ivanhoe')
  on conflict (alias_subdomain) do update set
    workspace_id = excluded.workspace_id,
    workspace_slug = excluded.workspace_slug;

  insert into public.internal_clients (
    id,
    workspace_id,
    company_name,
    industry,
    primary_contact,
    email,
    phone,
    region,
    account_status,
    contract_type,
    client_type,
    tax_id,
    billing_address,
    active_projects,
    notes,
    platform_subdomain,
    platform_url
  )
  values (
    'client-ivanhoe-mine',
    v_central_id,
    'Ivanhoe Mine',
    'Mining',
    'Operations',
    '',
    '',
    'Zimbabwe',
    'Active',
    'Project-based',
    'wolf',
    '',
    '',
    0,
    'WOLF client operations — mine site.',
    'ivanhoe',
    'https://ivanhoe.wolfrealtime.com'
  )
  on conflict (id) do update set
    company_name = excluded.company_name,
    client_type = excluded.client_type,
    region = excluded.region,
    industry = excluded.industry,
    platform_subdomain = excluded.platform_subdomain,
    platform_url = excluded.platform_url,
    updated_at = now();

  raise notice '235_wolf_customer_workspace_ivanhoe: workspace % linked to client-ivanhoe-mine', v_workspace_id;
end $$;