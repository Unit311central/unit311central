-- Ivanhoe Tools: Phone Link, Guard Directory, Phone Asset Registry (slug-based).

update public.workspace_admin_metadata m
set
  enabled_sub_modules = (
    select jsonb_agg(distinct value)
    from jsonb_array_elements_text(
      coalesce(m.enabled_sub_modules, '[]'::jsonb)
        || '["tools:wolf-phone-link", "tools:wolf-guard-directory", "tools:wolf-phone-asset-registry"]'::jsonb
    ) as t(value)
  ),
  enabled_modules = case
    when not (m.enabled_modules @> '["tools"]'::jsonb) then m.enabled_modules || '["tools"]'::jsonb
    else m.enabled_modules
  end,
  updated_at = now()
from public.workspaces w
where w.id = m.workspace_id
  and w.slug = 'ivanhoe';