-- WOLF operational client for Operations → Assets (Client Name on WOLF Client assets).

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
  notes
)
select
  'client-ivanhoe-mine',
  w.id,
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
  'WOLF client operations — mine site.'
from public.workspaces w
where w.slug = 'unit311'
on conflict (id) do update set
  company_name = excluded.company_name,
  client_type = excluded.client_type,
  region = excluded.region,
  industry = excluded.industry,
  updated_at = now();