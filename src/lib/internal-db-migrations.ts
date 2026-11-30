import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { Client, type ClientBase } from "pg";

import {
  COMPETITORS_SAAS_MARKETS_INLINE_SQL,
  SAAS_COMPETITOR_MARKETS,
  SAAS_COMPETITOR_SEEDS,
} from "@/lib/competitors-saas-seed";
import { createSupabaseServiceRoleClient, isSupabaseServiceRoleConfigured } from "@/lib/supabase/server";
import { WOLF_MISSIONS_INLINE_SQL } from "@/lib/wolf/missions-schema-sql";

export const COMPETITORS_MIGRATION_PATH = "supabase/migrations/007_create_competitors.sql";
export const COMPETITORS_AFRICA_MIGRATION_PATH =
  "supabase/migrations/025_competitors_africa_regions.sql";
export const COMPETITORS_SAAS_MARKETS_MIGRATION_PATH =
  "supabase/migrations/105_competitors_saas_markets.sql";
export const SUPPORT_TICKETS_MIGRATION_PATH =
  "supabase/migrations/026_create_support_tickets.sql";
export const SUPPORT_LOUNGE_MIGRATION_PATH =
  "supabase/migrations/121_support_lounge.sql";
export const SUPPORT_LOUNGE_INTAKE_FIELDS_MIGRATION_PATH =
  "supabase/migrations/122_support_lounge_intake_fields.sql";
export const SUPPORT_LOUNGE_ATTACHMENTS_MIGRATION_PATH =
  "supabase/migrations/123_support_lounge_attachments.sql";
export const SUPPORT_TICKET_PUBLIC_URL_MIGRATION_PATH =
  "supabase/migrations/124_support_ticket_public_url.sql";
export const CRM_CONNECTIONS_MIGRATION_PATH =
  "supabase/migrations/020_create_crm_connections.sql";
export const HR_EMPLOYEES_MIGRATION_PATH =
  "supabase/migrations/024_create_hr_employees.sql";
export const HR_EMPLOYEES_EXTENDED_MIGRATION_PATH =
  "supabase/migrations/034_hr_employees_extended_fields.sql";
export const HR_EMPLOYEE_FOUNDATION_MIGRATION_PATH =
  "supabase/migrations/091_hr_employee_foundation.sql";
export const INTERNAL_OPERATORS_MIGRATION_PATH =
  "supabase/migrations/019_create_internal_operators.sql";
export const INTERNAL_OPERATORS_ACCESS_ENTITLEMENTS_MIGRATION_PATH =
  "supabase/migrations/115_internal_operators_access_entitlements.sql";
export const INTERNAL_OPERATORS_MULTI_ROLES_MIGRATION_PATH =
  "supabase/migrations/117_internal_operators_multi_roles.sql";
export const INTERNAL_OPERATORS_MULTI_DEPARTMENTS_MIGRATION_PATH =
  "supabase/migrations/118_internal_operators_multi_departments.sql";
export const INTERNAL_PROJECT_TASKS_MIGRATION_PATH =
  "supabase/migrations/116_internal_project_tasks.sql";
export const INTERNAL_PROJECT_TASKS_DESCRIPTION_MIGRATION_PATH =
  "supabase/migrations/127_internal_project_tasks_description.sql";
export const FINANCIAL_EXPENSES_MIGRATION_PATH =
  "supabase/migrations/021_create_financial_expenses.sql";
export const MARKETING_EVENTS_MIGRATION_PATH =
  "supabase/migrations/141_marketing_events_module.sql";
export const GENERAL_LEDGER_MIGRATION_PATH =
  "supabase/migrations/071_general_ledger.sql";
export const CLIENT_PAYMENT_ACTIVATION_MIGRATION_PATH =
  "supabase/migrations/072_client_payment_activation.sql";
export const CRM_CONTACT_HISTORY_MIGRATION_PATH =
  "supabase/migrations/073_crm_contact_history.sql";
export const CRM_LEADS_MANUAL_REVIEW_MIGRATION_PATH =
  "supabase/migrations/074_crm_leads_manual_review.sql";
export const CRM_ORIGINAL_ENQUIRY_MIGRATION_PATH =
  "supabase/migrations/075_crm_original_enquiry.sql";
export const WORKSPACE_ID_PHASE1_MIGRATION_PATH =
  "supabase/migrations/076_workspace_id_phase1.sql";
export const WORKSPACE_ID_PHASE1_DEFAULTS_MIGRATION_PATH =
  "supabase/migrations/077_workspace_id_phase1_defaults.sql";
export const WORKSPACE_FOUNDATION_TABLES_MIGRATION_PATH =
  "supabase/migrations/078_workspace_foundation_tables.sql";
export const EMAIL_INFRASTRUCTURE_MIGRATION_PATH =
  "supabase/migrations/035_email_infrastructure.sql";
export const EMAIL_MAILBOX_ADMIN_ACCOUNT_MIGRATION_PATH =
  "supabase/migrations/112_email_mailbox_demo_account.sql";
export const INTERNAL_CLIENTS_MIGRATION_PATH =
  "supabase/migrations/037_create_internal_clients.sql";
export const INTERNAL_CLIENTS_FILES_FOLDER_MIGRATION_PATH =
  "supabase/migrations/038_internal_clients_files_folder.sql";
export const INTERNAL_CLIENTS_SIGNUP_PROFILE_MIGRATION_PATH =
  "supabase/migrations/058_internal_clients_signup_profile.sql";
export const FOUNDER_SESSION_BOOKINGS_MIGRATION_PATH =
  "supabase/migrations/039_founder_session_bookings.sql";
export const FOUNDER_BOOKING_WORKFLOW_MIGRATION_PATH =
  "supabase/migrations/057_founder_booking_workflow.sql";
export const FOUNDER_SESSION_FOCUS_OVERVIEW_MIGRATION_PATH =
  "supabase/migrations/065_founder_session_focus_overview.sql";
export const PLATFORM_PASSWORD_RESET_TOKENS_MIGRATION_PATH =
  "supabase/migrations/040_platform_password_reset_tokens.sql";
export const PLATFORM_PASSWORD_RESET_OTP_MIGRATION_PATH =
  "supabase/migrations/133_platform_password_reset_otp.sql";
export const ASSISTANT_ARTIFACTS_STORAGE_MIGRATION_PATH =
  "supabase/migrations/137_assistant_artifacts_storage.sql";
export const CLIENT_ONBOARDING_MIGRATION_PATH =
  "supabase/migrations/041_client_onboarding_records.sql";
export const PLATFORM_USERS_LAST_LOGIN_MIGRATION_PATH =
  "supabase/migrations/036_platform_users_last_login.sql";
export const PLATFORM_USERS_EMAIL_MIGRATION_PATH =
  "supabase/migrations/046_platform_users_email.sql";
export const PLATFORM_ORGANISATIONS_MIGRATION_PATH =
  "supabase/migrations/048_platform_organisations.sql";
export const PLATFORM_ORGANISATION_ONBOARDING_MIGRATION_PATH =
  "supabase/migrations/049_platform_organisation_onboarding.sql";
export const PLATFORM_SIGNUP_PAYMENT_MIGRATION_PATH =
  "supabase/migrations/050_platform_signup_payment.sql";
export const PLATFORM_USERS_CRM_LEAD_ID_MIGRATION_PATH =
  "supabase/migrations/080_platform_users_crm_lead_id.sql";
export const CLIENT_BILLING_PROFILE_MIGRATION_PATH =
  "supabase/migrations/081_client_billing_profile.sql";
export const WORKSPACE_ONBOARDING_COMPLETED_MIGRATION_PATH =
  "supabase/migrations/082_workspace_onboarding_completed.sql";
export const SYSTEM_ARCHITECTURE_DIAGRAMS_MIGRATION_PATH =
  "supabase/migrations/083_system_architecture_diagrams.sql";
export const PLATFORM_CUSTOMER_SUBSCRIPTIONS_MIGRATION_PATH =
  "supabase/migrations/084_platform_customer_subscriptions.sql";
export const EXECUTIVE_CALL_WEBRTC_SIGNALS_MIGRATION_PATH =
  "supabase/migrations/085_executive_call_webrtc_signals.sql";
export const SOFTWARE_ASSET_REGISTER_MIGRATION_PATH =
  "supabase/migrations/086_software_asset_register.sql";
export const OPERATIONS_MANAGED_ASSETS_MIGRATION_PATH =
  "supabase/migrations/232_operations_managed_assets.sql";
export const SOFTWARE_PROVIDER_BILLING_MIGRATION_PATH =
  "supabase/migrations/138_software_provider_billing.sql";
export const SALES_MANAGEMENT_FOUNDATION_MIGRATION_PATH =
  "supabase/migrations/149_sales_management_foundation.sql";
export const WORKSPACE_ADMIN_METADATA_MIGRATION_PATH =
  "supabase/migrations/150_workspace_admin_metadata.sql";
export const SOFTWARE_PROVIDER_INVOICES_MIGRATION_PATH =
  "supabase/migrations/139_software_provider_invoices.sql";
export const INTEGRATIONS_REGISTRY_MIGRATION_PATH =
  "supabase/migrations/111_integrations_registry.sql";
export const CRM_PROJECTS_WORKSPACE_ISOLATION_MIGRATION_PATH =
  "supabase/migrations/087_crm_projects_workspace_isolation.sql";
export const FINANCIALS_FILES_WORKSPACE_ISOLATION_MIGRATION_PATH =
  "supabase/migrations/088_financials_files_workspace_isolation.sql";
export const MESSAGING_EMAIL_SUPPORT_WORKSPACE_ISOLATION_MIGRATION_PATH =
  "supabase/migrations/089_messaging_email_support_workspace_isolation.sql";
export const ACCOUNTS_WORKSPACE_CODE_UNIQUE_MIGRATION_PATH =
  "supabase/migrations/090_accounts_workspace_code_unique.sql";
export const CLIENT_PLATFORM_SUBDOMAIN_MIGRATION_PATH =
  "supabase/migrations/051_client_platform_subdomain.sql";
export const PAYMENT_RECEIPT_FILE_ID_MIGRATION_PATH =
  "supabase/migrations/052_payment_receipt_file_id.sql";
export const WHITEBOARD_MIGRATION_PATH = "supabase/migrations/008_create_internal_whiteboard.sql";
export const WHITEBOARD_PROJECTS_MIGRATION_PATH =
  "supabase/migrations/010_create_whiteboard_projects.sql";
export const PAYROLL_MODULE_MIGRATION_PATH = "supabase/migrations/103_payroll_module.sql";
export const EXECUTIVE_ASSISTANT_SAVED_FLAG_MIGRATION_PATH =
  "supabase/migrations/106_executive_assistant_saved_flag.sql";

export async function applyExecutiveAssistantSavedFlagMigration(): Promise<boolean> {
  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
    try {
      await client.connect();
      await applyMigration(client, EXECUTIVE_ASSISTANT_SAVED_FLAG_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } catch (error) {
      if (!isDirectDbConnectionError(error)) {
        console.warn("[executive-assistant] direct DB saved-flag ensure failed", error);
      }
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  const applied = await applyMigrationViaManagementApi(
    EXECUTIVE_ASSISTANT_SAVED_FLAG_MIGRATION_PATH,
  );
  if (applied) {
    await reloadPostgrestSchema();
    return true;
  }

  const appliedViaResolved = await withResolvedDatabaseClient(async (client) => {
    await applyMigration(client, EXECUTIVE_ASSISTANT_SAVED_FLAG_MIGRATION_PATH);
    return true;
  });
  if (appliedViaResolved) {
    await reloadPostgrestSchema();
    return true;
  }

  return false;
}

export async function ensurePayrollModuleTables(): Promise<boolean> {
  const exists = await tableExistsViaManagementApi("payroll_runs");
  if (exists === true) return true;

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
    try {
      await client.connect();
      if (await tableExists(client, "payroll_runs")) return true;
      await applyMigration(client, PAYROLL_MODULE_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } catch (error) {
      if (!isDirectDbConnectionError(error)) {
        console.warn("[payroll] direct DB ensure failed", error);
      }
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  const applied = await applyMigrationViaManagementApi(PAYROLL_MODULE_MIGRATION_PATH);
  if (applied) {
    await reloadPostgrestSchema();
    return true;
  }

  // Last resort: pooler / password candidates used by other ensures.
  const appliedViaResolved = await withResolvedDatabaseClient(async (client) => {
    if (await tableExists(client, "payroll_runs")) return true;
    await applyMigration(client, PAYROLL_MODULE_MIGRATION_PATH);
    return true;
  });
  if (appliedViaResolved) {
    await reloadPostgrestSchema();
    return true;
  }

  return false;
}

export async function withPayrollModuleTables<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      const missing =
        isMissingTableError(error, "payroll_runs") ||
        isMissingTableError(error, "payroll_settings") ||
        isMissingTableError(error, "payroll_employee_profiles") ||
        isMissingTableError(error, "payroll_run_lines");
      if (!missing) throw error;
      await ensurePayrollModuleTables();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Payroll tables are unavailable.");
}

export async function ensureSoftwareAssetRegisterTables(): Promise<boolean> {
  const exists = await tableExistsViaManagementApi("software_assets");
  if (exists === true) return true;

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
    try {
      await client.connect();
      if (await tableExists(client, "software_assets")) return true;
      await applyMigration(client, SOFTWARE_ASSET_REGISTER_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } catch (error) {
      if (!isDirectDbConnectionError(error)) {
        console.warn("[software-assets] direct DB ensure failed", error);
      }
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  const applied = await applyMigrationViaManagementApi(SOFTWARE_ASSET_REGISTER_MIGRATION_PATH);
  if (applied) {
    await reloadPostgrestSchema();
    return true;
  }

  return false;
}

export async function withSoftwareAssetRegisterTables<T>(
  operation: () => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingTableError(error, "software_assets")) throw error;
      await ensureSoftwareAssetRegisterTables();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("software_assets table is unavailable.");
}

export async function ensureOperationsManagedAssetsTable(): Promise<boolean> {
  const exists = await tableExistsViaManagementApi("operations_managed_assets");
  if (exists === true) return true;

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
    try {
      await client.connect();
      if (await tableExists(client, "operations_managed_assets")) return true;
      await applyMigration(client, OPERATIONS_MANAGED_ASSETS_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } catch (error) {
      if (!isDirectDbConnectionError(error)) {
        console.warn("[operations-managed-assets] direct DB ensure failed", error);
      }
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  const applied = await applyMigrationViaManagementApi(OPERATIONS_MANAGED_ASSETS_MIGRATION_PATH);
  if (applied) {
    await reloadPostgrestSchema();
    return true;
  }

  return false;
}

export async function withOperationsManagedAssetsTable<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingTableError(error, "operations_managed_assets")) throw error;
      await ensureOperationsManagedAssetsTable();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("operations_managed_assets table is unavailable.");
}

export async function ensureSoftwareProviderBillingTables(): Promise<boolean> {
  const markerTables = SOFTWARE_PROVIDER_BILLING_TABLES;

  const existingViaApi = await tableExistsViaManagementApi(markerTables[0]);
  if (existingViaApi === true) return true;

  if (await softwareProviderBillingTablesExistViaServiceRole()) return true;

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
    try {
      await client.connect();
      if (await tableExists(client, markerTables[0])) return true;
      await applyMigration(client, SOFTWARE_PROVIDER_BILLING_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } catch (error) {
      if (!isDirectDbConnectionError(error)) {
        console.warn("[software-billing] direct DB ensure failed", error);
      }
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  const applied = await applyMigrationViaManagementApi(SOFTWARE_PROVIDER_BILLING_MIGRATION_PATH);
  if (applied) {
    await reloadPostgrestSchema();
    return true;
  }

  const appliedViaResolved = await withResolvedDatabaseClient(async (client) => {
    if (await tableExists(client, markerTables[0])) return true;
    await applyMigration(client, SOFTWARE_PROVIDER_BILLING_MIGRATION_PATH);
    return true;
  });
  if (appliedViaResolved) {
    await reloadPostgrestSchema();
    return true;
  }

  return softwareProviderBillingTablesExistViaServiceRole();
}

export async function ensureSoftwareProviderInvoiceTables(): Promise<boolean> {
  await ensureSoftwareProviderBillingTables();
  const exists = await tableExistsViaManagementApi("software_provider_invoices");
  if (exists === true) return true;
  if (await tableExistsViaServiceRole("software_provider_invoices")) return true;

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
    try {
      await client.connect();
      if (await tableExists(client, "software_provider_invoices")) return true;
      await applyMigration(client, SOFTWARE_PROVIDER_INVOICES_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } catch (error) {
      if (!isDirectDbConnectionError(error)) {
        console.warn("[software-billing] direct DB invoice ensure failed", error);
      }
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  const applied = await applyMigrationViaManagementApi(SOFTWARE_PROVIDER_INVOICES_MIGRATION_PATH);
  if (applied) {
    await reloadPostgrestSchema();
    return true;
  }
  return tableExistsViaServiceRole("software_provider_invoices");
}

export async function withSoftwareProviderBillingTables<T>(
  operation: () => Promise<T>,
): Promise<T> {
  const billingTables = [
    "software_provider_connections",
    "software_provider_sync_runs",
    "software_provider_period_snapshots",
    "software_provider_charge_facts",
  ] as const;

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      const missing = billingTables.some((table) => isMissingTableError(error, table));
      if (!missing) throw error;
      const ensured = await ensureSoftwareProviderBillingTables();
      if (!ensured) {
        throw new Error(
          "Software provider billing tables are unavailable. Migration 138 could not be applied automatically.",
        );
      }
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("software_provider_period_snapshots table is unavailable.");
}

export async function ensureIntegrationsRegistryTables(): Promise<boolean> {
  const exists = await tableExistsViaManagementApi("integrations");
  if (exists === true) return true;

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
    try {
      await client.connect();
      if (await tableExists(client, "integrations")) return true;
      await applyMigration(client, INTEGRATIONS_REGISTRY_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } catch (error) {
      if (!isDirectDbConnectionError(error)) {
        console.warn("[integrations-registry] direct DB ensure failed", error);
      }
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  const applied = await applyMigrationViaManagementApi(INTEGRATIONS_REGISTRY_MIGRATION_PATH);
  if (applied) {
    await reloadPostgrestSchema();
    return true;
  }

  return false;
}

export async function withIntegrationsRegistryTables<T>(
  operation: () => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingTableError(error, "integrations")) throw error;
      await ensureIntegrationsRegistryTables();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("integrations table is unavailable.");
}

export async function ensureExecutiveCallWebrtcSignalsTable(): Promise<boolean> {
  const exists = await tableExistsViaManagementApi("executive_call_webrtc_signals");
  if (exists === true) return true;

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
    try {
      await client.connect();
      if (await tableExists(client, "executive_call_webrtc_signals")) return true;
      await applyMigration(client, EXECUTIVE_CALL_WEBRTC_SIGNALS_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } catch (error) {
      if (!isDirectDbConnectionError(error)) {
        console.warn("[executive-call-webrtc] direct DB ensure failed", error);
      }
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  const applied = await applyMigrationViaManagementApi(EXECUTIVE_CALL_WEBRTC_SIGNALS_MIGRATION_PATH);
  if (applied) {
    await reloadPostgrestSchema();
    return true;
  }

  return false;
}

export async function withExecutiveCallWebrtcSignalsTable<T>(
  operation: () => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingTableError(error, "executive_call_webrtc_signals")) throw error;
      await ensureExecutiveCallWebrtcSignalsTable();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("executive_call_webrtc_signals table is unavailable.");
}

export async function ensurePlatformCustomerSubscriptionsTable(): Promise<boolean> {
  const exists = await tableExistsViaManagementApi("platform_customer_subscriptions");
  if (exists === true) return true;

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
    try {
      await client.connect();
      if (await tableExists(client, "platform_customer_subscriptions")) return true;
      await applyMigration(client, PLATFORM_CUSTOMER_SUBSCRIPTIONS_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } catch (error) {
      if (!isDirectDbConnectionError(error)) {
        // Fall through to management API when direct DB fails.
        console.warn("[platform-billing] direct DB ensure failed", error);
      }
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  // Apply when missing (false) or unknown (null) — null previously returned false without applying.
  const applied = await applyMigrationViaManagementApi(
    PLATFORM_CUSTOMER_SUBSCRIPTIONS_MIGRATION_PATH,
  );
  if (applied) {
    await reloadPostgrestSchema();
    return true;
  }

  return false;
}

export async function withPlatformCustomerSubscriptionsTable<T>(
  operation: () => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingTableError(error, "platform_customer_subscriptions")) throw error;
      await ensurePlatformCustomerSubscriptionsTable();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("platform_customer_subscriptions table is unavailable.");
}

function getDatabaseUrl() {
  return (
    process.env.SUPABASE_DB_URL ??
    process.env.DATABASE_URL ??
    process.env.POSTGRES_URL ??
    process.env.POSTGRES_URL_NON_POOLING ??
    null
  );
}

function getSupabaseAccessToken() {
  const token = process.env.SUPABASE_ACCESS_TOKEN?.trim();
  return token && token.length >= 20 ? token : null;
}

function getDatabasePassword() {
  return (
    process.env.SUPABASE_DB_PASSWORD?.trim() ||
    process.env.DATABASE_PASSWORD?.trim() ||
    process.env.POSTGRES_PASSWORD?.trim() ||
    null
  );
}

function getServiceRolePoolerUrl() {
  const projectRef = getSupabaseProjectRef();
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!projectRef || !serviceRole || serviceRole.length < 80) return null;

  return `postgresql://postgres.${projectRef}:${encodeURIComponent(serviceRole)}@aws-1-eu-west-2.pooler.supabase.com:5432/postgres`;
}

export function getMigrationReadiness() {
  const dbPassword = getDatabasePassword();
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  const accessToken = getSupabaseAccessToken();

  return {
    hasSupabaseAccessToken: Boolean(accessToken),
    hasSupabaseDbUrl: Boolean(getDatabaseUrl()),
    hasSupabaseDbPassword: Boolean(dbPassword),
    hasSupabaseServiceRoleKey: serviceRole.length > 0,
    serviceRoleKeyLength: serviceRole.length,
    hasSupabaseUrl: Boolean(process.env.SUPABASE_URL),
    hasSupabaseProjectRef: Boolean(getSupabaseProjectRef()),
    hasSetupSecret: Boolean(process.env.INTERNAL_FILES_SETUP_SECRET),
  };
}

export function listDatabaseConnectionCandidates() {
  const candidates: Array<{ label: string; url: string }> = [];
  const seen = new Set<string>();
  const projectRef = getSupabaseProjectRef();
  const dbPassword = getDatabasePassword();
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const poolerHosts = ["aws-0-eu-west-2.pooler.supabase.com", "aws-1-eu-west-2.pooler.supabase.com"];

  const add = (label: string, url: string | null) => {
    if (!url || url.includes("******") || seen.has(url)) return;
    seen.add(url);
    candidates.push({ label, url });
  };

  add("configured-db-url", getDatabaseUrl());

  if (projectRef && dbPassword) {
    for (const host of poolerHosts) {
      add(
        `pooler-session-db-password-${host}`,
        `postgresql://postgres.${projectRef}:${encodeURIComponent(dbPassword)}@${host}:5432/postgres`,
      );
      add(
        `pooler-transaction-db-password-${host}`,
        `postgresql://postgres.${projectRef}:${encodeURIComponent(dbPassword)}@${host}:6543/postgres`,
      );
    }
    add(
      "direct-db-password",
      `postgresql://postgres:${encodeURIComponent(dbPassword)}@db.${projectRef}.supabase.co:5432/postgres`,
    );
  }

  if (projectRef && serviceRole && serviceRole.length >= 80) {
    for (const host of poolerHosts) {
      add(
        `pooler-session-service-role-${host}`,
        `postgresql://postgres.${projectRef}:${encodeURIComponent(serviceRole)}@${host}:5432/postgres`,
      );
      add(
        `pooler-transaction-service-role-${host}`,
        `postgresql://postgres.${projectRef}:${encodeURIComponent(serviceRole)}@${host}:6543/postgres`,
      );
    }
  }

  return candidates;
}

export function resolveDatabaseUrl() {
  return listDatabaseConnectionCandidates()[0]?.url ?? null;
}

export async function probeDatabaseConnection(url: string) {
  const client = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  try {
    await client.connect();
    await client.query("select 1 as ok");
    return { ok: true as const };
  } catch (error) {
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : String(error),
    };
  } finally {
    await client.end().catch(() => undefined);
  }
}

export async function withResolvedDatabaseClient<T>(
  operation: (client: ClientBase) => Promise<T>,
): Promise<T | null> {
  for (const candidate of listDatabaseConnectionCandidates()) {
    const client = new Client({
      connectionString: candidate.url,
      ssl: { rejectUnauthorized: false },
    });

    try {
      await client.connect();
      return await operation(client);
    } catch (error) {
      if (!isDirectDbConnectionError(error)) throw error;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  return null;
}

export const WOLF_MISSIONS_MIGRATION_PATH = "supabase/migrations/238_wolf_missions.sql";

/**
 * Ensure WOLF Mission Planner tables exist. Applies migration 238 on first use
 * via the Supabase Management API (or a direct Postgres connection when no
 * access token is configured). Process-local memoised.
 */
export async function ensureWolfMissionsTables(): Promise<void> {
  const ok = await onceEnsured("wolf_missions", async () => {
    if (await tableExistsViaServiceRole("wolf_missions")) return true;
    if (await applyMigrationViaManagementApi(WOLF_MISSIONS_MIGRATION_PATH)) return true;
    if (await applySqlViaManagementApi(WOLF_MISSIONS_INLINE_SQL, "wolf-missions")) return true;

    const viaDb = await withResolvedDatabaseClient(async (client) => {
      await client.query(WOLF_MISSIONS_INLINE_SQL);
      await client.query(`notify pgrst, 'reload schema'`);
      return true;
    });
    if (viaDb) return true;

    return (await tableExistsViaServiceRole("wolf_missions")) === true;
  });

  if (!ok) throw new Error("Mission storage is not available.");
}

function getSupabaseProjectRef() {
  if (process.env.SUPABASE_PROJECT_REF) return process.env.SUPABASE_PROJECT_REF;
  const url = process.env.SUPABASE_URL;
  if (!url) return null;
  try {
    return new URL(url).hostname.split(".")[0] ?? null;
  } catch {
    return null;
  }
}

function readMigrationSql(relativePath: string) {
  const fileName = relativePath.replace(/^supabase\/migrations\//, "");
  return readFileSync(join(process.cwd(), "supabase", "migrations", fileName), "utf8");
}

/** Process-local memo so hot API routes do not re-check/reload schema every request. */
const ensuredOk = new Map<string, true>();
const ensuring = new Map<string, Promise<boolean>>();

async function onceEnsured(key: string, run: () => Promise<boolean>): Promise<boolean> {
  if (ensuredOk.has(key)) return true;
  const pending = ensuring.get(key);
  if (pending) return pending;

  const promise = (async () => {
    const ok = await run();
    if (ok) ensuredOk.set(key, true);
    return ok;
  })().finally(() => {
    ensuring.delete(key);
  });

  ensuring.set(key, promise);
  return promise;
}

function isDirectDbConnectionError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  const normalized = message.toLowerCase();
  return (
    message.includes("ENOTFOUND") ||
    message.includes("ECONNREFUSED") ||
    message.includes("ETIMEDOUT") ||
    message.includes("getaddrinfo") ||
    message.includes("password authentication failed") ||
    message.includes("SASL authentication failed") ||
    // Pooler lockout after bad password attempts — treat as soft fail, never surface to UI.
    normalized.includes("ecircuitbreaker") ||
    normalized.includes("too many authentication failures") ||
    normalized.includes("temporarily blocked")
  );
}

async function tableExistsViaManagementApi(tableName: string) {
  const token = getSupabaseAccessToken();
  const projectRef = getSupabaseProjectRef();
  if (!token || !projectRef) return null;

  const response = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: `select exists (
          select 1 from information_schema.tables
          where table_schema = 'public' and table_name = '${tableName}'
        ) as exists`,
      }),
    },
  );

  const data = (await response.json()) as Array<{ exists?: boolean }> | { message?: string };
  if (!response.ok) return null;
  if (Array.isArray(data)) return data[0]?.exists === true;
  return null;
}

async function tableExistsViaServiceRole(tableName: string): Promise<boolean> {
  if (!isSupabaseServiceRoleConfigured()) return false;
  const supabase = createSupabaseServiceRoleClient();
  const { error } = await supabase.from(tableName).select("id").limit(1);
  if (!error) return true;
  if (isMissingTableError(error, tableName)) return false;
  // Non-schema errors (timeouts, etc.) — don't treat as missing.
  return true;
}

const SOFTWARE_PROVIDER_BILLING_TABLES = [
  "software_provider_connections",
  "software_provider_sync_runs",
  "software_provider_period_snapshots",
  "software_provider_charge_facts",
  "software_provider_invoices",
] as const;

async function softwareProviderBillingTablesExistViaServiceRole(): Promise<boolean> {
  for (const table of SOFTWARE_PROVIDER_BILLING_TABLES) {
    if (!(await tableExistsViaServiceRole(table))) return false;
  }
  return true;
}

async function applyMigrationViaManagementApi(relativePath: string) {
  const token = getSupabaseAccessToken();
  const projectRef = getSupabaseProjectRef();
  if (!token || !projectRef) return false;

  const sql = readMigrationSql(relativePath);
  const response = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: sql }),
    },
  );

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    console.error(
      `[migrations] management API apply failed for ${relativePath}:`,
      response.status,
      body.slice(0, 500),
    );
    // Stash last error for one-shot diagnostics.
    (globalThis as { __lastMigrationApiError?: string }).__lastMigrationApiError =
      `${response.status}: ${body.slice(0, 800)}`;
    return false;
  }

  await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query: `notify pgrst, 'reload schema'` }),
  });

  return true;
}

export function getLastMigrationApiError() {
  return (globalThis as { __lastMigrationApiError?: string }).__lastMigrationApiError ?? null;
}

export async function reloadPostgrestSchema() {
  const token = getSupabaseAccessToken();
  const projectRef = getSupabaseProjectRef();
  if (token && projectRef) {
    await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: `notify pgrst, 'reload schema'` }),
    });
    return true;
  }

  const dbUrl = resolveDatabaseUrl();
  if (!dbUrl) return false;

  const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
  try {
    await client.connect();
    await client.query(`notify pgrst, 'reload schema'`);
    return true;
  } finally {
    await client.end().catch(() => undefined);
  }
}

async function tableExists(client: ClientBase, tableName: string) {
  const result = await client.query<{ exists: boolean }>(
    `select exists (
      select 1
      from information_schema.tables
      where table_schema = 'public'
        and table_name = $1
    ) as exists`,
    [tableName],
  );

  return result.rows[0]?.exists === true;
}

async function applyMigration(client: ClientBase, relativePath: string) {
  const sql = readMigrationSql(relativePath);
  await client.query(sql);
  await client.query(`notify pgrst, 'reload schema'`);
}

export async function queryScalarViaManagementApi<T>(query: string): Promise<T | null> {
  const token = getSupabaseAccessToken();
  const projectRef = getSupabaseProjectRef();
  if (!token || !projectRef) return null;

  const response = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query }),
    },
  );

  const data = (await response.json()) as Array<T> | { message?: string };
  if (!response.ok || !Array.isArray(data)) return null;
  return data[0] ?? null;
}

export type SchemaQueryBackend = "management-api" | "pg";

function hasConfiguredPgUrl(): boolean {
  const dbUrl = getDatabaseUrl();
  if (dbUrl && !dbUrl.includes("******")) return true;
  return Boolean(getDatabasePassword() && getSupabaseProjectRef());
}

export function resolveSchemaQueryBackend(): SchemaQueryBackend | null {
  if (getSupabaseAccessToken() && getSupabaseProjectRef()) return "management-api";
  if (hasConfiguredPgUrl()) return "pg";
  return null;
}

function pgClientOptions(url: string) {
  const local =
    url.includes("127.0.0.1") || url.includes("localhost") || url.includes("@db:") || url.includes("@host.docker.internal");
  return {
    connectionString: url,
    ssl: local ? false : { rejectUnauthorized: false },
  };
}

export async function querySchemaScalar<T>(
  sql: string,
  backend: SchemaQueryBackend = resolveSchemaQueryBackend() ?? "pg",
): Promise<{ backend: string; row: T }> {
  if (backend === "management-api") {
    const row = await queryScalarViaManagementApi<T>(sql);
    if (row == null) {
      throw new Error(
        "Management API schema query failed — verify SUPABASE_ACCESS_TOKEN and SUPABASE_URL project ref",
      );
    }
    return { backend: "Supabase Management API", row };
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl && !dbUrl.includes("******")) {
    const client = new Client(pgClientOptions(dbUrl));
    try {
      await client.connect();
      const result = await client.query(sql);
      const row = (result.rows[0] as T) ?? null;
      if (row == null) {
        throw new Error("Schema query returned no rows");
      }
      return { backend: "pg (DATABASE_URL)", row };
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  let lastError: unknown = null;
  for (const candidate of listDatabaseConnectionCandidates()) {
    if (candidate.label === "configured-db-url") continue;
    const client = new Client(pgClientOptions(candidate.url));
    try {
      await client.connect();
      const result = await client.query(sql);
      const row = (result.rows[0] as T) ?? null;
      if (row == null) {
        throw new Error("Schema query returned no rows");
      }
      return { backend: `pg (${candidate.label})`, row };
    } catch (error) {
      lastError = error;
      if (!isDirectDbConnectionError(error)) throw error;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  const message =
    lastError instanceof Error ? lastError.message : lastError ? String(lastError) : "no candidates";
  throw new Error(`Schema query failed — DATABASE_URL/POSTGRES_URL connection unavailable (${message})`);
}

async function countCompetitorsInRegion(region: string): Promise<number | null> {
  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
    try {
      await client.connect();
      const result = await client.query<{ count: string }>(
        `select count(*)::int as count from public.competitors where region = $1`,
        [region],
      );
      return Number(result.rows[0]?.count ?? 0);
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  const row = await queryScalarViaManagementApi<{ count: number }>(
    `select count(*)::int as count from public.competitors where region = '${region}'`,
  );
  return row?.count ?? null;
}

async function applySqlViaManagementApi(sql: string, label: string) {
  const token = getSupabaseAccessToken();
  const projectRef = getSupabaseProjectRef();
  if (!token || !projectRef) return false;

  const response = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: sql }),
    },
  );

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    console.error(`[migrations] ${label} failed:`, response.status, body.slice(0, 500));
    return false;
  }

  return true;
}

async function seedSaasCompetitorsProgrammatically(): Promise<boolean> {
  if (!isSupabaseServiceRoleConfigured()) return false;

  try {
    // Drop region CHECK via direct/pooler DB when available (management token often unavailable).
    const dropped = await withResolvedDatabaseClient(async (client) => {
      await client.query(COMPETITORS_SAAS_MARKETS_INLINE_SQL);
      await client.query(`notify pgrst, 'reload schema'`);
      return true;
    });
    if (!dropped) {
      await applySqlViaManagementApi(COMPETITORS_SAAS_MARKETS_INLINE_SQL, "competitors-region-check");
      await reloadPostgrestSchema();
    }

    const supabase = createSupabaseServiceRoleClient();
    const { data: existing, error: listError } = await supabase
      .from("competitors")
      .select("region, company_name")
      .in("region", SAAS_COMPETITOR_MARKETS);

    if (listError) throw new Error(listError.message);

    const present = new Set(
      (existing ?? []).map(
        (row) => `${String(row.region).toLowerCase()}::${String(row.company_name).toLowerCase()}`,
      ),
    );

    const rows = [];
    for (const region of SAAS_COMPETITOR_MARKETS) {
      for (const seed of SAAS_COMPETITOR_SEEDS) {
        const key = `${region}::${seed.companyName.toLowerCase()}`;
        if (present.has(key)) continue;
        rows.push({
          region,
          company_name: seed.companyName,
          website: seed.website,
          services: seed.services,
          service_categories: seed.serviceCategories,
          drone_technology: null,
          last_revenue: seed.lastRevenue,
          notes: seed.notes,
          sort_order: seed.sortOrder,
        });
      }
    }

    if (rows.length === 0) return true;

    for (let i = 0; i < rows.length; i += 40) {
      const chunk = rows.slice(i, i + 40);
      const { error } = await supabase.from("competitors").insert(chunk);
      if (error) throw new Error(error.message);
    }

    return true;
  } catch (error) {
    console.error(
      "[competitors] programmatic SaaS seed failed:",
      error instanceof Error ? error.message : error,
    );
    return false;
  }
}

export async function ensureCompetitorsSeedData(): Promise<void> {
  await onceEnsured("seed:competitors", async () => {
    await ensureCompetitorsTable();

    const kenyaCount = await countCompetitorsInRegion("kenya");
    if (kenyaCount === 0) {
      try {
        const africaPath = join(process.cwd(), COMPETITORS_AFRICA_MIGRATION_PATH);
        if (existsSync(africaPath)) {
          const dbUrl = getDatabaseUrl();
          if (dbUrl) {
            const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
            try {
              await client.connect();
              await applyMigration(client, COMPETITORS_AFRICA_MIGRATION_PATH);
            } finally {
              await client.end().catch(() => undefined);
            }
          } else {
            await applyMigrationViaManagementApi(COMPETITORS_AFRICA_MIGRATION_PATH);
          }
        }
      } catch (error) {
        console.error(
          "[competitors] africa seed skipped:",
          error instanceof Error ? error.message : error,
        );
      }
    }

    // Prefer programmatic seed (works without shipping .sql into the serverless bundle).
    let seeded = await seedSaasCompetitorsProgrammatically();
    if (!seeded) {
      const saasPath = join(process.cwd(), COMPETITORS_SAAS_MARKETS_MIGRATION_PATH);
      if (existsSync(saasPath)) {
        try {
          const dbUrl = getDatabaseUrl();
          if (dbUrl) {
            const client = new Client({
              connectionString: dbUrl,
              ssl: { rejectUnauthorized: false },
            });
            try {
              await client.connect();
              await applyMigration(client, COMPETITORS_SAAS_MARKETS_MIGRATION_PATH);
              seeded = true;
            } finally {
              await client.end().catch(() => undefined);
            }
          } else {
            seeded = await applyMigrationViaManagementApi(COMPETITORS_SAAS_MARKETS_MIGRATION_PATH);
          }
        } catch (error) {
          console.error(
            "[competitors] SQL fallback seed failed:",
            error instanceof Error ? error.message : error,
          );
        }
      }
    }

    // Only memoize success — failed seeds must retry on the next request.
    return seeded;
  });
}

export function isMissingTableError(error: unknown, tableName: string) {
  const message = error instanceof Error ? error.message : String(error);

  // PostgREST column errors mention the table name but are not missing-table errors.
  if (message.includes(" column ") || message.includes("' column")) {
    return false;
  }

  return (
    (message.includes("schema cache") && message.includes("table")) ||
    message.includes(`relation "${tableName}" does not exist`) ||
    message.includes(`relation "public.${tableName}" does not exist`) ||
    (message.includes(`'public.${tableName}'`) && !message.includes("column")) ||
    (message.includes(`public.${tableName}`) &&
      !message.includes("column") &&
      (message.includes("schema cache") || message.includes("does not exist")))
  );
}

export function isMissingColumnError(error: unknown, columnName: string) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes(columnName) &&
    (message.includes("does not exist") || message.includes("schema cache"))
  );
}

async function columnExistsViaManagementApi(
  tableName: string,
  columnName: string,
): Promise<boolean | null> {
  const row = await queryScalarViaManagementApi<{ exists: boolean }>(
    `select exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = '${tableName}'
        and column_name = '${columnName}'
    ) as exists`,
  );
  if (row == null) return null;
  return row.exists === true;
}

async function columnExists(client: ClientBase, tableName: string, columnName: string) {
  const result = await client.query<{ exists: boolean }>(
    `select exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = $1
        and column_name = $2
    ) as exists`,
    [tableName, columnName],
  );
  return result.rows[0]?.exists === true;
}

export async function ensureCompetitorsTable(): Promise<boolean> {
  return onceEnsured("table:competitors", async () => {
    const exists = await tableExistsViaManagementApi("competitors");
    if (exists === true) return true;

    const dbUrl = getDatabaseUrl();
    if (dbUrl) {
      const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

      try {
        await client.connect();
        if (await tableExists(client, "competitors")) return true;
        await applyMigration(client, COMPETITORS_MIGRATION_PATH);
        return true;
      } finally {
        await client.end().catch(() => undefined);
      }
    }

    if (exists === false) {
      return applyMigrationViaManagementApi(COMPETITORS_MIGRATION_PATH);
    }

    return false;
  });
}

export async function ensureWhiteboardTable(): Promise<boolean> {
  const exists = await tableExistsViaManagementApi("internal_whiteboard");
  if (exists === true) return true;

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      if (await tableExists(client, "internal_whiteboard")) return true;
      await applyMigration(client, WHITEBOARD_MIGRATION_PATH);
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(WHITEBOARD_MIGRATION_PATH);
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  return false;
}

export async function ensureWhiteboardProjectsTable(): Promise<boolean> {
  await ensureWhiteboardTable();

  const exists = await tableExistsViaManagementApi("whiteboard_projects");
  if (exists === true) return true;

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      if (await tableExists(client, "whiteboard_projects")) return true;
      await applyMigration(client, WHITEBOARD_PROJECTS_MIGRATION_PATH);
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(WHITEBOARD_PROJECTS_MIGRATION_PATH);
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  return false;
}

export async function ensureInternalFeatureTables() {
  await Promise.all([
    ensureCompetitorsTable(),
    ensureWhiteboardTable(),
    ensureWhiteboardProjectsTable(),
  ]);
}

export async function withCompetitorsTable<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (!isMissingTableError(error, "competitors")) throw error;
    const applied = await ensureCompetitorsTable();
    if (!applied) throw error;
    return operation();
  }
}

export async function withWhiteboardTable<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingTableError(error, "internal_whiteboard")) throw error;
      await ensureWhiteboardTable();
      await reloadPostgrestSchema();
      if (attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }

  throw new Error("Failed to access internal whiteboard table.");
}

export async function ensureSupportTicketsTable(): Promise<boolean> {
  const cache = globalThis as { __unit311SupportTicketsReady?: boolean };
  if (cache.__unit311SupportTicketsReady) return true;

  const exists = await tableExistsViaManagementApi("support_tickets");
  if (exists === true) {
    cache.__unit311SupportTicketsReady = true;
    return true;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      if (await tableExists(client, "support_tickets")) {
        cache.__unit311SupportTicketsReady = true;
        return true;
      }
      await applyMigration(client, SUPPORT_TICKETS_MIGRATION_PATH);
      await reloadPostgrestSchema();
      cache.__unit311SupportTicketsReady = true;
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(SUPPORT_TICKETS_MIGRATION_PATH);
    if (applied) await reloadPostgrestSchema();
    if (applied) cache.__unit311SupportTicketsReady = true;
    return applied;
  }

  return false;
}

export async function withSupportTicketsTable<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingTableError(error, "support_tickets")) throw error;
      const cache = globalThis as { __unit311SupportTicketsReady?: boolean };
      cache.__unit311SupportTicketsReady = false;
      await ensureSupportTicketsTable();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access support tickets table.");
}

export async function ensureSupportLoungeSchema(): Promise<boolean> {
  const cache = globalThis as { __unit311SupportLoungeReady?: boolean };
  if (cache.__unit311SupportLoungeReady) return true;

  const [exists, intakeExists, attachmentsExists, publicUrlExists] = await Promise.all([
    columnExistsViaManagementApi("support_tickets", "ticket_public_token"),
    columnExistsViaManagementApi("support_tickets", "requester_first_name"),
    tableExistsViaManagementApi("support_lounge_attachments"),
    columnExistsViaManagementApi("support_tickets", "ticket_public_url"),
  ]);
  if (
    exists === true &&
    intakeExists === true &&
    attachmentsExists === true &&
    publicUrlExists === true
  ) {
    // Schema already applied — do not reload PostgREST on every request (was making Support Desk very slow).
    cache.__unit311SupportLoungeReady = true;
    return true;
  }

  const appliedViaDb = await withResolvedDatabaseClient(async (client) => {
    if (!(await columnExists(client, "support_tickets", "ticket_public_token"))) {
      await applyMigration(client, SUPPORT_LOUNGE_MIGRATION_PATH);
    }
    if (!(await columnExists(client, "support_tickets", "requester_first_name"))) {
      await applyMigration(client, SUPPORT_LOUNGE_INTAKE_FIELDS_MIGRATION_PATH);
    }
    if (!(await tableExists(client, "support_lounge_attachments"))) {
      await applyMigration(client, SUPPORT_LOUNGE_ATTACHMENTS_MIGRATION_PATH);
    }
    if (!(await columnExists(client, "support_tickets", "ticket_public_url"))) {
      await applyMigration(client, SUPPORT_TICKET_PUBLIC_URL_MIGRATION_PATH);
    }
    return true;
  });

  if (appliedViaDb) {
    await reloadPostgrestSchema();
    cache.__unit311SupportLoungeReady = true;
    return true;
  }

  if (exists !== true) {
    await applyMigrationViaManagementApi(SUPPORT_LOUNGE_MIGRATION_PATH);
  }
  if (intakeExists !== true) {
    await applyMigrationViaManagementApi(SUPPORT_LOUNGE_INTAKE_FIELDS_MIGRATION_PATH);
  }
  if (attachmentsExists !== true) {
    await applyMigrationViaManagementApi(SUPPORT_LOUNGE_ATTACHMENTS_MIGRATION_PATH);
  }
  if (publicUrlExists !== true) {
    await applyMigrationViaManagementApi(SUPPORT_TICKET_PUBLIC_URL_MIGRATION_PATH);
  }
  await reloadPostgrestSchema();

  const viaRest =
    (await columnExistsViaRestApi("support_tickets", "ticket_public_token")) === true &&
    (await columnExistsViaRestApi("support_tickets", "requester_first_name")) === true &&
    (await columnExistsViaRestApi("support_tickets", "ticket_public_url")) === true;
  if (viaRest) cache.__unit311SupportLoungeReady = true;
  return viaRest;
}

export async function withSupportLoungeSchema<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (
        !isMissingColumnError(error, "ticket_public_token") &&
        !isMissingColumnError(error, "support_lounge_token") &&
        !isMissingColumnError(error, "requester_first_name") &&
        !isMissingColumnError(error, "ticket_public_url") &&
        !isMissingTableError(error, "support_lounge_messages") &&
        !isMissingTableError(error, "support_lounge_attachments") &&
        !isMissingColumnError(error, "attachment_url")
      ) {
        throw error;
      }
      const cache = globalThis as { __unit311SupportLoungeReady?: boolean };
      cache.__unit311SupportLoungeReady = false;
      await ensureSupportLoungeSchema();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access support lounge schema.");
}

export async function ensureCrmConnectionsTable(): Promise<boolean> {
  const exists = await tableExistsViaManagementApi("crm_connections");
  if (exists === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      if (await tableExists(client, "crm_connections")) {
        await reloadPostgrestSchema();
        return true;
      }
      await applyMigration(client, CRM_CONNECTIONS_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(CRM_CONNECTIONS_MIGRATION_PATH);
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  return false;
}

export async function withCrmConnectionsTable<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingTableError(error, "crm_connections")) throw error;
      await ensureCrmConnectionsTable();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access CRM connections table.");
}

async function applyHrEmployeesMigrations(client: ClientBase) {
  if (!(await tableExists(client, "hr_employees"))) {
    await applyMigration(client, HR_EMPLOYEES_MIGRATION_PATH);
  }
  await applyMigration(client, HR_EMPLOYEES_EXTENDED_MIGRATION_PATH);
  await applyMigration(client, HR_EMPLOYEE_FOUNDATION_MIGRATION_PATH);
}

export async function ensureHrEmployeesTable(): Promise<boolean> {
  return onceEnsured("table:hr_employees", async () => {
    const exists = await tableExistsViaManagementApi("hr_employees");
    if (exists === true) {
      const extended = await applyMigrationViaManagementApi(HR_EMPLOYEES_EXTENDED_MIGRATION_PATH);
      const foundation = await applyMigrationViaManagementApi(HR_EMPLOYEE_FOUNDATION_MIGRATION_PATH);
      if (extended || foundation) await reloadPostgrestSchema();
      return true;
    }

    const dbUrl = getDatabaseUrl();
    if (dbUrl) {
      const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

      try {
        await client.connect();
        if (await tableExists(client, "hr_employees")) {
          await applyMigration(client, HR_EMPLOYEES_EXTENDED_MIGRATION_PATH);
          await applyMigration(client, HR_EMPLOYEE_FOUNDATION_MIGRATION_PATH);
          await reloadPostgrestSchema();
          return true;
        }
        await applyHrEmployeesMigrations(client);
        await reloadPostgrestSchema();
        return true;
      } finally {
        await client.end().catch(() => undefined);
      }
    }

    if (exists === false) {
      const baseApplied = await applyMigrationViaManagementApi(HR_EMPLOYEES_MIGRATION_PATH);
      const extendedApplied = await applyMigrationViaManagementApi(HR_EMPLOYEES_EXTENDED_MIGRATION_PATH);
      const foundationApplied = await applyMigrationViaManagementApi(HR_EMPLOYEE_FOUNDATION_MIGRATION_PATH);
      if (baseApplied || extendedApplied || foundationApplied) await reloadPostgrestSchema();
      return baseApplied || extendedApplied || foundationApplied;
    }

    return false;
  });
}

export async function withHrEmployeesTable<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingTableError(error, "hr_employees")) throw error;
      await ensureHrEmployeesTable();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access HR employees table.");
}

export async function ensureInternalOperatorsTable(): Promise<boolean> {
  return onceEnsured("table:internal_operators", async () => {
    const exists = await tableExistsViaManagementApi("internal_operators");
    if (exists === true) {
      await applyMigrationViaManagementApi(INTERNAL_OPERATORS_ACCESS_ENTITLEMENTS_MIGRATION_PATH);
      await applyMigrationViaManagementApi(INTERNAL_OPERATORS_MULTI_ROLES_MIGRATION_PATH);
      await applyMigrationViaManagementApi(INTERNAL_OPERATORS_MULTI_DEPARTMENTS_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    }

    const dbUrl = getDatabaseUrl();
    if (dbUrl) {
      const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

      try {
        await client.connect();
        if (await tableExists(client, "internal_operators")) {
          await applyMigration(client, INTERNAL_OPERATORS_ACCESS_ENTITLEMENTS_MIGRATION_PATH);
          await applyMigration(client, INTERNAL_OPERATORS_MULTI_ROLES_MIGRATION_PATH);
          await applyMigration(client, INTERNAL_OPERATORS_MULTI_DEPARTMENTS_MIGRATION_PATH);
          await reloadPostgrestSchema();
          return true;
        }
        await applyMigration(client, INTERNAL_OPERATORS_MIGRATION_PATH);
        await applyMigration(client, INTERNAL_OPERATORS_ACCESS_ENTITLEMENTS_MIGRATION_PATH);
        await applyMigration(client, INTERNAL_OPERATORS_MULTI_ROLES_MIGRATION_PATH);
        await applyMigration(client, INTERNAL_OPERATORS_MULTI_DEPARTMENTS_MIGRATION_PATH);
        await reloadPostgrestSchema();
        return true;
      } finally {
        await client.end().catch(() => undefined);
      }
    }

    if (exists === false) {
      const applied = await applyMigrationViaManagementApi(INTERNAL_OPERATORS_MIGRATION_PATH);
      await applyMigrationViaManagementApi(INTERNAL_OPERATORS_ACCESS_ENTITLEMENTS_MIGRATION_PATH);
      await applyMigrationViaManagementApi(INTERNAL_OPERATORS_MULTI_ROLES_MIGRATION_PATH);
      await applyMigrationViaManagementApi(INTERNAL_OPERATORS_MULTI_DEPARTMENTS_MIGRATION_PATH);
      if (applied) await reloadPostgrestSchema();
      return applied;
    }

    return false;
  });
}

export async function withInternalOperatorsTable<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingTableError(error, "internal_operators")) throw error;
      await ensureInternalOperatorsTable();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access internal operators table.");
}

export async function ensureInternalProjectTasksTable(): Promise<boolean> {
  return onceEnsured("table:internal_project_tasks", async () => {
    const exists = await tableExistsViaManagementApi("internal_project_tasks");
    if (exists === true) {
      return true;
    }

    const dbUrl = getDatabaseUrl();
    if (dbUrl) {
      const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
      try {
        await client.connect();
        if (await tableExists(client, "internal_project_tasks")) {
          return true;
        }
        await applyMigration(client, INTERNAL_PROJECT_TASKS_MIGRATION_PATH);
        await reloadPostgrestSchema();
        return true;
      } finally {
        await client.end().catch(() => undefined);
      }
    }

    if (exists === false) {
      const applied = await applyMigrationViaManagementApi(INTERNAL_PROJECT_TASKS_MIGRATION_PATH);
      if (applied) await reloadPostgrestSchema();
      return applied;
    }

    return false;
  });
}

export async function ensureInternalProjectTasksDescriptionColumn(): Promise<boolean> {
  return onceEnsured("columns:internal_project_tasks.description", async () => {
    const viaRest = await columnExistsViaRestApi("internal_project_tasks", "description");
    if (viaRest === true) return true;

    const exists = await columnExistsViaManagementApi("internal_project_tasks", "description");
    if (exists === true) return true;

    const dbUrl = getDatabaseUrl();
    if (dbUrl) {
      const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
      try {
        await client.connect();
        if (await columnExists(client, "internal_project_tasks", "description")) {
          return true;
        }
        await applyMigration(client, INTERNAL_PROJECT_TASKS_DESCRIPTION_MIGRATION_PATH);
        await reloadPostgrestSchema();
        return true;
      } finally {
        await client.end().catch(() => undefined);
      }
    }

    if (exists === false) {
      const applied = await applyMigrationViaManagementApi(
        INTERNAL_PROJECT_TASKS_DESCRIPTION_MIGRATION_PATH,
      );
      if (applied) await reloadPostgrestSchema();
      return applied;
    }

    return false;
  });
}

export async function withInternalProjectTasksTable<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      const missingTable = isMissingTableError(error, "internal_project_tasks");
      const missingDescription = isMissingColumnError(error, "description");
      if (!missingTable && !missingDescription) throw error;
      if (missingTable) await ensureInternalProjectTasksTable();
      if (missingDescription) await ensureInternalProjectTasksDescriptionColumn();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access internal project tasks table.");
}

export async function ensureFinancialExpensesTable(): Promise<boolean> {
  return onceEnsured("table:financial_expenses", async () => {
    const exists = await tableExistsViaManagementApi("financial_expenses");
    if (exists === true) {
      return true;
    }

    const dbUrl = getDatabaseUrl();
    if (dbUrl) {
      const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

      try {
        await client.connect();
        if (await tableExists(client, "financial_expenses")) {
          await reloadPostgrestSchema();
          return true;
        }
        await applyMigration(client, FINANCIAL_EXPENSES_MIGRATION_PATH);
        await reloadPostgrestSchema();
        return true;
      } finally {
        await client.end().catch(() => undefined);
      }
    }

    if (exists === false) {
      const applied = await applyMigrationViaManagementApi(FINANCIAL_EXPENSES_MIGRATION_PATH);
      if (applied) await reloadPostgrestSchema();
      return applied;
    }

    return false;
  });
}

export async function withFinancialExpensesTable<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingTableError(error, "financial_expenses")) throw error;
      await ensureFinancialExpensesTable();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access financial expenses table.");
}

export async function ensureEmailInfrastructureTables(): Promise<boolean> {
  const exists = await tableExistsViaManagementApi("email_mailbox_credentials");
  if (exists === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      if (await tableExists(client, "email_mailbox_credentials")) {
        await reloadPostgrestSchema();
        return true;
      }
      await applyMigration(client, EMAIL_INFRASTRUCTURE_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(EMAIL_INFRASTRUCTURE_MIGRATION_PATH);
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  return false;
}

export async function withEmailInfrastructureTables<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (
        !isMissingTableError(error, "email_mailbox_credentials") &&
        !isMissingTableError(error, "email_whatsapp_settings") &&
        !isMissingTableError(error, "email_whatsapp_notification_log")
      ) {
        throw error;
      }
      await ensureEmailInfrastructureTables();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access email infrastructure tables.");
}

function isEmailMailboxAdminConstraintError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("email_mailbox_credentials_account_id_check");
}

async function adminMailboxConstraintReadyViaManagementApi(): Promise<boolean | null> {
  const token = getSupabaseAccessToken();
  const projectRef = getSupabaseProjectRef();
  if (!token || !projectRef) return null;

  const response = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: `select pg_get_constraintdef(c.oid) as definition
          from pg_constraint c
          join pg_class t on t.oid = c.conrelid
          join pg_namespace n on n.oid = t.relnamespace
          where n.nspname = 'public'
            and t.relname = 'email_mailbox_credentials'
            and c.conname = 'email_mailbox_credentials_account_id_check'`,
      }),
    },
  );

  const data = (await response.json()) as Array<{ definition?: string }> | { message?: string };
  if (!response.ok) return null;
  if (!Array.isArray(data)) return null;
  return data[0]?.definition?.includes("'demo'") === true;
}

async function adminMailboxConstraintReady(client: ClientBase): Promise<boolean> {
  const result = await client.query<{ definition?: string }>(
    `select pg_get_constraintdef(c.oid) as definition
      from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
      where n.nspname = 'public'
        and t.relname = 'email_mailbox_credentials'
        and c.conname = 'email_mailbox_credentials_account_id_check'`,
  );

  return result.rows[0]?.definition?.includes("'demo'") === true;
}

export async function ensureEmailMailboxAdminAccount(): Promise<boolean> {
  const ready = await adminMailboxConstraintReadyViaManagementApi();
  if (ready === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      if (await adminMailboxConstraintReady(client)) {
        await reloadPostgrestSchema();
        return true;
      }
      await applyMigration(client, EMAIL_MAILBOX_ADMIN_ACCOUNT_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (ready === false) {
    const applied = await applyMigrationViaManagementApi(EMAIL_MAILBOX_ADMIN_ACCOUNT_MIGRATION_PATH);
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  return false;
}

export async function withEmailMailboxCredentials<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isEmailMailboxAdminConstraintError(error)) throw error;
      await ensureEmailMailboxAdminAccount();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access email mailbox credentials.");
}

export async function withWhiteboardProjectsTable<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingTableError(error, "whiteboard_projects")) throw error;
      await ensureWhiteboardProjectsTable();
      await reloadPostgrestSchema();
      if (attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }

  throw new Error("Failed to access whiteboard projects table.");
}

export async function ensureInternalClientsTable(): Promise<boolean> {
  return onceEnsured("table:internal_clients", async () => {
    const exists = await tableExistsViaManagementApi("internal_clients");
    if (exists === true) {
      return true;
    }

    const dbUrl = getDatabaseUrl();
    if (dbUrl) {
      const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

      try {
        await client.connect();
        if (await tableExists(client, "internal_clients")) {
          return true;
        }
        await applyMigration(client, INTERNAL_CLIENTS_MIGRATION_PATH);
        await reloadPostgrestSchema();
        return true;
      } finally {
        await client.end().catch(() => undefined);
      }
    }

    if (exists === false) {
      const applied = await applyMigrationViaManagementApi(INTERNAL_CLIENTS_MIGRATION_PATH);
      if (applied) await reloadPostgrestSchema();
      return applied;
    }

    return false;
  });
}

export async function withInternalClientsTable<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingTableError(error, "internal_clients")) throw error;
      await ensureInternalClientsTable();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access internal clients table.");
}

export async function ensureClientOnboardingRecordsTable(): Promise<boolean> {
  const exists = await tableExistsViaManagementApi("client_onboarding_records");
  if (exists === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const dbUrl = resolveDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      if (await tableExists(client, "client_onboarding_records")) {
        await reloadPostgrestSchema();
        return true;
      }
      await applyMigration(client, CLIENT_ONBOARDING_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } catch {
      // Fall through to management API attempt below.
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(CLIENT_ONBOARDING_MIGRATION_PATH);
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (supabaseUrl && anonKey) {
    const response = await fetch(
      `${supabaseUrl.replace(/\/$/, "")}/rest/v1/client_onboarding_records?select=id&limit=1`,
      {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
      },
    );
    if (response.ok) {
      return true;
    }
  }

  return false;
}

export async function ensureInternalClientsFilesFolderColumns(): Promise<boolean> {
  return onceEnsured("columns:internal_clients.files_folder_id", async () => {
    // Prefer REST probe — avoid Management API + schema reload on every clients list.
    const viaRest = await columnExistsViaRestApi("internal_clients", "files_folder_id");
    if (viaRest === true) return true;

    const exists = await columnExistsViaManagementApi("internal_clients", "files_folder_id");
    if (exists === true) {
      // Schema already applied — do not reload PostgREST on every request.
      return true;
    }

    const dbUrl = getDatabaseUrl();
    if (dbUrl) {
      const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

      try {
        await client.connect();
        if (await columnExists(client, "internal_clients", "files_folder_id")) {
          return true;
        }
        await applyMigration(client, INTERNAL_CLIENTS_FILES_FOLDER_MIGRATION_PATH);
        await reloadPostgrestSchema();
        return true;
      } finally {
        await client.end().catch(() => undefined);
      }
    }

    if (exists === false) {
      const applied = await applyMigrationViaManagementApi(INTERNAL_CLIENTS_FILES_FOLDER_MIGRATION_PATH);
      if (applied) await reloadPostgrestSchema();
      return applied;
    }

    return false;
  });
}

export async function columnExistsViaRestApi(tableName: string, columnName: string) {
  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim();
  if (!supabaseUrl || !anonKey) return null;

  const response = await fetch(
    `${supabaseUrl.replace(/\/$/, "")}/rest/v1/${tableName}?select=${encodeURIComponent(columnName)}&limit=1`,
    {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
    },
  );

  if (response.ok) return true;

  const text = await response.text();
  if (
    text.includes(columnName) &&
    (text.includes("schema cache") || text.includes("does not exist"))
  ) {
    return false;
  }

  return null;
}

export async function ensureInternalClientsPlatformSubdomainColumns(): Promise<boolean> {
  const exists = await columnExistsViaManagementApi("internal_clients", "platform_subdomain");
  if (exists === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const appliedViaDb = await withResolvedDatabaseClient(async (client) => {
    if (await columnExists(client, "internal_clients", "platform_subdomain")) {
      return true;
    }
    await applyMigration(client, CLIENT_PLATFORM_SUBDOMAIN_MIGRATION_PATH);
    return true;
  });

  if (appliedViaDb) {
    await reloadPostgrestSchema();
    return true;
  }

  const applied = await applyMigrationViaManagementApi(CLIENT_PLATFORM_SUBDOMAIN_MIGRATION_PATH);
  if (applied) {
    await reloadPostgrestSchema();
    return true;
  }

  const viaRest = await columnExistsViaRestApi("internal_clients", "platform_subdomain");
  return viaRest === true;
}

export async function ensurePaymentReceiptFileIdColumn(): Promise<boolean> {
  const exists = await columnExistsViaManagementApi(
    "platform_organisations",
    "payment_receipt_file_id",
  );
  if (exists === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const appliedViaDb = await withResolvedDatabaseClient(async (client) => {
    if (await columnExists(client, "platform_organisations", "payment_receipt_file_id")) {
      return true;
    }
    await applyMigration(client, PAYMENT_RECEIPT_FILE_ID_MIGRATION_PATH);
    return true;
  });

  if (appliedViaDb) {
    await reloadPostgrestSchema();
    return true;
  }

  const applied = await applyMigrationViaManagementApi(PAYMENT_RECEIPT_FILE_ID_MIGRATION_PATH);
  if (applied) {
    await reloadPostgrestSchema();
    return true;
  }

  const viaRest = await columnExistsViaRestApi(
    "platform_organisations",
    "payment_receipt_file_id",
  );
  return viaRest === true;
}

export async function withInternalClientsPlatformSubdomainColumns<T>(
  operation: () => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (
        !isMissingColumnError(error, "platform_subdomain") &&
        !isMissingColumnError(error, "platform_ready_at")
      ) {
        throw error;
      }
      await ensureInternalClientsPlatformSubdomainColumns();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access internal_clients platform subdomain columns.");
}

export async function withInternalClientsFilesFolderColumns<T>(
  operation: () => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingColumnError(error, "files_folder_id")) throw error;
      await ensureInternalClientsFilesFolderColumns();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access internal_clients.files_folder_id.");
}

export async function ensureInternalClientsSignupProfileColumns(): Promise<boolean> {
  return onceEnsured("columns:internal_clients.job_title", async () => {
    const viaRest = await columnExistsViaRestApi("internal_clients", "job_title");
    if (viaRest === true) return true;

    const exists = await columnExistsViaManagementApi("internal_clients", "job_title");
    if (exists === true) return true;

    const dbUrl = getDatabaseUrl();
    if (dbUrl) {
      const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

      try {
        await client.connect();
        if (await columnExists(client, "internal_clients", "job_title")) {
          return true;
        }
        await applyMigration(client, INTERNAL_CLIENTS_SIGNUP_PROFILE_MIGRATION_PATH);
        await reloadPostgrestSchema();
        return true;
      } finally {
        await client.end().catch(() => undefined);
      }
    }

    if (exists === false) {
      const applied = await applyMigrationViaManagementApi(INTERNAL_CLIENTS_SIGNUP_PROFILE_MIGRATION_PATH);
      if (applied) await reloadPostgrestSchema();
      return applied;
    }

    return false;
  });
}

export async function withInternalClientsSignupProfileColumns<T>(
  operation: () => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingColumnError(error, "job_title")) throw error;
      await ensureInternalClientsSignupProfileColumns();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access internal_clients signup profile columns.");
}

export async function ensurePlatformUsersLastLoginColumn(): Promise<boolean> {
  const exists = await columnExistsViaManagementApi("platform_users", "last_login_at");
  if (exists === true) {
    return true;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      if (await columnExists(client, "platform_users", "last_login_at")) {
        return true;
      }
      await applyMigration(client, PLATFORM_USERS_LAST_LOGIN_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(PLATFORM_USERS_LAST_LOGIN_MIGRATION_PATH);
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  return false;
}

export async function withPlatformUsersLastLoginColumn<T>(
  operation: () => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingColumnError(error, "last_login_at")) throw error;
      await ensurePlatformUsersLastLoginColumn();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access platform_users.last_login_at.");
}

export async function ensureFounderSessionBookingsTable(): Promise<boolean> {
  const exists = await tableExistsViaManagementApi("founder_session_bookings");
  if (exists === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      if (await tableExists(client, "founder_session_bookings")) {
        await reloadPostgrestSchema();
        return true;
      }
      await applyMigration(client, FOUNDER_SESSION_BOOKINGS_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(FOUNDER_SESSION_BOOKINGS_MIGRATION_PATH);
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  return false;
}

export async function withFounderSessionBookingsTable<T>(
  operation: () => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingTableError(error, "founder_session_bookings")) throw error;
      const applied = await ensureFounderSessionBookingsTable();
      await reloadPostgrestSchema();
      if (!applied && attempt === 4) {
        throw new Error(
          "Founder session bookings table is not available. Set SUPABASE_DB_URL or SUPABASE_ACCESS_TOKEN on the server.",
        );
      }
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access founder_session_bookings table.");
}

export async function ensureFounderSessionFocusOverviewColumns(): Promise<boolean> {
  const exists = await columnExistsViaManagementApi(
    "founder_session_bookings",
    "focus_overview_pdf_file_id",
  );
  if (exists === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const appliedViaDb = await withResolvedDatabaseClient(async (client) => {
    if (await columnExists(client, "founder_session_bookings", "focus_overview_pdf_file_id")) {
      return true;
    }
    await applyMigration(client, FOUNDER_SESSION_FOCUS_OVERVIEW_MIGRATION_PATH);
    return true;
  });

  if (appliedViaDb) {
    await reloadPostgrestSchema();
    return true;
  }

  const applied = await applyMigrationViaManagementApi(FOUNDER_SESSION_FOCUS_OVERVIEW_MIGRATION_PATH);
  if (applied) {
    await reloadPostgrestSchema();
    return true;
  }

  const viaRest = await columnExistsViaRestApi(
    "founder_session_bookings",
    "focus_overview_pdf_file_id",
  );
  return viaRest === true;
}

export async function withFounderSessionFocusOverviewColumns<T>(
  operation: () => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (
        !isMissingColumnError(error, "focus_selections") &&
        !isMissingColumnError(error, "focus_overview_pdf_file_id") &&
        !isMissingColumnError(error, "focus_selections_submitted_at")
      ) {
        throw error;
      }
      await ensureFounderSessionFocusOverviewColumns();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access founder_session_bookings focus overview columns.");
}

export async function ensureInternalActionItemsTable(): Promise<boolean> {
  const exists = await tableExistsViaManagementApi("internal_action_items");
  if (exists === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      if (await tableExists(client, "internal_action_items")) {
        await reloadPostgrestSchema();
        return true;
      }
      await applyMigration(client, FOUNDER_BOOKING_WORKFLOW_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(FOUNDER_BOOKING_WORKFLOW_MIGRATION_PATH);
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  const viaRest = await columnExistsViaRestApi("internal_action_items", "id");
  if (viaRest === true) {
    await reloadPostgrestSchema();
    return true;
  }

  return false;
}

export async function withInternalActionItemsTable<T>(
  operation: () => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingTableError(error, "internal_action_items")) throw error;
      const applied = await ensureInternalActionItemsTable();
      await reloadPostgrestSchema();
      if (!applied && attempt === 4) {
        throw new Error(
          "Internal action items table is not available. Set SUPABASE_DB_URL or SUPABASE_ACCESS_TOKEN on the server.",
        );
      }
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access internal_action_items table.");
}

export async function ensurePlatformPasswordResetTokensTable(): Promise<boolean> {
  const exists = await tableExistsViaManagementApi("platform_password_reset_tokens");
  if (exists === true) {
    await ensurePlatformPasswordResetOtpColumns();
    await reloadPostgrestSchema();
    return true;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      if (await tableExists(client, "platform_password_reset_tokens")) {
        await applyMigration(client, PLATFORM_PASSWORD_RESET_OTP_MIGRATION_PATH);
        await reloadPostgrestSchema();
        return true;
      }
      await applyMigration(client, PLATFORM_PASSWORD_RESET_TOKENS_MIGRATION_PATH);
      await applyMigration(client, PLATFORM_PASSWORD_RESET_OTP_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(PLATFORM_PASSWORD_RESET_TOKENS_MIGRATION_PATH);
    if (applied) {
      await applyMigrationViaManagementApi(PLATFORM_PASSWORD_RESET_OTP_MIGRATION_PATH);
      await reloadPostgrestSchema();
    }
    return applied;
  }

  return false;
}

async function ensurePlatformPasswordResetOtpColumns(): Promise<void> {
  const hasOtpHash = await columnExistsViaManagementApi(
    "platform_password_reset_tokens",
    "otp_hash",
  );
  const hasOtpAttempts = await columnExistsViaManagementApi(
    "platform_password_reset_tokens",
    "otp_attempts",
  );
  const hasOtpVerified = await columnExistsViaManagementApi(
    "platform_password_reset_tokens",
    "otp_verified_at",
  );
  if (hasOtpHash === true && hasOtpAttempts === true && hasOtpVerified === true) {
    return;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
    try {
      await client.connect();
      await applyMigration(client, PLATFORM_PASSWORD_RESET_OTP_MIGRATION_PATH);
    } finally {
      await client.end().catch(() => undefined);
    }
    await reloadPostgrestSchema();
    return;
  }

  await applyMigrationViaManagementApi(PLATFORM_PASSWORD_RESET_OTP_MIGRATION_PATH);
  await reloadPostgrestSchema();
}

export async function ensureAssistantArtifactStorage(): Promise<boolean> {
  const existsViaApi = await tableExistsViaManagementApi("assistant_artifact_records");
  if (existsViaApi === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
    try {
      await client.connect();
      if (await tableExists(client, "assistant_artifact_records")) {
        await reloadPostgrestSchema();
        return true;
      }
      await applyMigration(client, ASSISTANT_ARTIFACTS_STORAGE_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (existsViaApi === false) {
    const applied = await applyMigrationViaManagementApi(ASSISTANT_ARTIFACTS_STORAGE_MIGRATION_PATH);
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  return false;
}

export async function withPlatformPasswordResetTokensTable<T>(
  operation: () => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      const missingTable = isMissingTableError(error, "platform_password_reset_tokens");
      const missingOtpColumn =
        isMissingColumnError(error, "otp_attempts") ||
        isMissingColumnError(error, "otp_hash") ||
        isMissingColumnError(error, "otp_verified_at");
      if (!missingTable && !missingOtpColumn) throw error;
      const applied = await ensurePlatformPasswordResetTokensTable();
      await ensurePlatformPasswordResetOtpColumns();
      await reloadPostgrestSchema();
      if (!applied && attempt === 4) {
        throw new Error(
          "Password reset is temporarily unavailable. Please try again later or contact support.",
        );
      }
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access platform_password_reset_tokens table.");
}

export async function ensurePlatformUsersEmailColumn(): Promise<boolean> {
  const exists = await columnExistsViaManagementApi("platform_users", "email");
  if (exists === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      if (await columnExists(client, "platform_users", "email")) {
        await reloadPostgrestSchema();
        return true;
      }
      await applyMigration(client, PLATFORM_USERS_EMAIL_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(PLATFORM_USERS_EMAIL_MIGRATION_PATH);
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  return false;
}

export async function withPlatformUsersEmailColumn<T>(
  operation: () => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingColumnError(error, "email")) throw error;
      await ensurePlatformUsersEmailColumn();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access platform_users.email.");
}

export async function ensurePlatformOrganisationsTable(): Promise<boolean> {
  const exists = await tableExistsViaManagementApi("platform_organisations");
  if (exists === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      if (await tableExists(client, "platform_organisations")) {
        await reloadPostgrestSchema();
        return true;
      }
      await applyMigration(client, PLATFORM_ORGANISATIONS_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(PLATFORM_ORGANISATIONS_MIGRATION_PATH);
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  return false;
}

export async function ensurePlatformOrganisationOnboarding(): Promise<boolean> {
  const exists = await tableExistsViaManagementApi("platform_organisation_onboarding");
  if (exists === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      if (await tableExists(client, "platform_organisation_onboarding")) {
        await reloadPostgrestSchema();
        return true;
      }
      await applyMigration(client, PLATFORM_ORGANISATION_ONBOARDING_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(
      PLATFORM_ORGANISATION_ONBOARDING_MIGRATION_PATH,
    );
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  return false;
}

export async function applyPlatformSignupPaymentMigration(): Promise<{
  ok: boolean;
  error?: string;
  status?: number;
}> {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  const projectRef = getSupabaseProjectRef();

  if (!token || !projectRef) {
    return { ok: false, error: "Missing SUPABASE_ACCESS_TOKEN or project ref." };
  }

  const sql = readMigrationSql(PLATFORM_SIGNUP_PAYMENT_MIGRATION_PATH);
  const response = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: sql }),
    },
  );

  const data = await response.json();
  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      error: typeof data === "object" ? JSON.stringify(data) : String(data),
    };
  }

  await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query: `notify pgrst, 'reload schema'` }),
  });

  return { ok: true };
}

export async function ensurePlatformEmailVerificationTokensTable(): Promise<boolean> {
  const exists = await tableExistsViaManagementApi("platform_email_verification_tokens");
  if (exists === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
    try {
      await client.connect();
      if (await tableExists(client, "platform_email_verification_tokens")) {
        await reloadPostgrestSchema();
        return true;
      }
      await applyMigration(client, PLATFORM_SIGNUP_PAYMENT_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(PLATFORM_SIGNUP_PAYMENT_MIGRATION_PATH);
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  return false;
}

export async function ensurePlatformUsersEmailVerifiedColumn(): Promise<boolean> {
  await ensurePlatformEmailVerificationTokensTable().catch(() => false);
  return true;
}

export async function withPlatformEmailVerificationTokensTable<T>(
  operation: () => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingTableError(error, "platform_email_verification_tokens")) throw error;
      await ensurePlatformEmailVerificationTokensTable();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access platform_email_verification_tokens table.");
}

export async function ensurePlatformUsersCrmLeadIdColumn(): Promise<boolean> {
  const exists = await columnExistsViaManagementApi("platform_users", "crm_lead_id");
  if (exists === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      if (await columnExists(client, "platform_users", "crm_lead_id")) {
        await reloadPostgrestSchema();
        return true;
      }
      await applyMigration(client, PLATFORM_USERS_CRM_LEAD_ID_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(PLATFORM_USERS_CRM_LEAD_ID_MIGRATION_PATH);
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  return false;
}

export async function ensureClientBillingProfileColumns(): Promise<boolean> {
  const exists = await columnExistsViaManagementApi(
    "internal_clients",
    "primary_contact_first_name",
  );
  if (exists === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      if (await columnExists(client, "internal_clients", "primary_contact_first_name")) {
        await reloadPostgrestSchema();
        return true;
      }
      await applyMigration(client, CLIENT_BILLING_PROFILE_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(CLIENT_BILLING_PROFILE_MIGRATION_PATH);
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  return false;
}

export async function ensurePlatformUsersSignupBillingProfileColumn(): Promise<boolean> {
  const exists = await columnExistsViaManagementApi("platform_users", "signup_billing_profile");
  if (exists === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      if (await columnExists(client, "platform_users", "signup_billing_profile")) {
        await reloadPostgrestSchema();
        return true;
      }
      await applyMigration(client, CLIENT_BILLING_PROFILE_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(CLIENT_BILLING_PROFILE_MIGRATION_PATH);
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  return false;
}

export async function ensureWorkspaceOnboardingCompletedColumn(): Promise<boolean> {
  const exists = await columnExistsViaManagementApi("workspaces", "onboarding_completed");
  if (exists === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      if (await columnExists(client, "workspaces", "onboarding_completed")) {
        await reloadPostgrestSchema();
        return true;
      }
      await applyMigration(client, WORKSPACE_ONBOARDING_COMPLETED_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(
      WORKSPACE_ONBOARDING_COMPLETED_MIGRATION_PATH,
    );
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  return false;
}

export async function ensureSystemArchitectureDiagramsTable(): Promise<boolean> {
  const exists = await tableExistsViaManagementApi("system_architecture_diagrams");
  if (exists === true) {
    await reloadPostgrestSchema();
    return true;
  }

  const dbUrl = getDatabaseUrl();
  if (dbUrl) {
    const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

    try {
      await client.connect();
      const { rows } = await client.query<{ exists: boolean }>(
        `select exists (
          select 1 from information_schema.tables
          where table_schema = 'public' and table_name = 'system_architecture_diagrams'
        ) as exists`,
      );
      if (rows[0]?.exists) {
        await reloadPostgrestSchema();
        return true;
      }
      await applyMigration(client, SYSTEM_ARCHITECTURE_DIAGRAMS_MIGRATION_PATH);
      await reloadPostgrestSchema();
      return true;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  if (exists === false) {
    const applied = await applyMigrationViaManagementApi(
      SYSTEM_ARCHITECTURE_DIAGRAMS_MIGRATION_PATH,
    );
    if (applied) await reloadPostgrestSchema();
    return applied;
  }

  return false;
}

export async function ensureMarketingEventsTables(): Promise<boolean> {
  return onceEnsured("table:marketing_contacts", async () => {
    const exists = await tableExistsViaManagementApi("marketing_contacts");
    if (exists === true) {
      return true;
    }

    const dbUrl = getDatabaseUrl();
    if (dbUrl) {
      const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

      try {
        await client.connect();
        if (await tableExists(client, "marketing_contacts")) {
          await reloadPostgrestSchema();
          return true;
        }
        await applyMigration(client, MARKETING_EVENTS_MIGRATION_PATH);
        await reloadPostgrestSchema();
        return true;
      } finally {
        await client.end().catch(() => undefined);
      }
    }

    if (exists === false) {
      const applied = await applyMigrationViaManagementApi(MARKETING_EVENTS_MIGRATION_PATH);
      if (applied) await reloadPostgrestSchema();
      return applied;
    }

    return false;
  });
}

export async function withMarketingEventsTables<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isMissingTableError(error, "marketing_contacts")) throw error;
      await ensureMarketingEventsTables();
      await reloadPostgrestSchema();
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }

  throw new Error("Failed to access marketing tables.");
}

export async function ensureSalesManagementFoundationTables(): Promise<boolean> {
  return onceEnsured("table:sales_teams", async () => {
    const result = await applySalesManagementFoundationMigration();
    return result.ok;
  });
}

export async function applySalesManagementFoundationMigration(): Promise<{
  ok: boolean;
  method: string;
  ownerUserId: boolean;
  salesTeams: boolean;
  salesTeamMembers: boolean;
  salesTargets: boolean;
  salesCommissionRules: boolean;
  salesCommissions: boolean;
}> {
  const verifySql = `select
    (select exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'crm_leads' and column_name = 'owner_user_id'
    )) as owner_user_id,
    (select exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = 'sales_teams'
    )) as sales_teams,
    (select exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = 'sales_team_members'
    )) as sales_team_members,
    (select exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = 'sales_targets'
    )) as sales_targets,
    (select exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = 'sales_commission_rules'
    )) as sales_commission_rules,
    (select exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = 'sales_commissions'
    )) as sales_commissions`;

  const appliedViaResolved = await withResolvedDatabaseClient(async (client) => {
    const existing = await client.query<{
      owner_user_id: boolean;
      sales_teams: boolean;
      sales_team_members: boolean;
      sales_targets: boolean;
      sales_commission_rules: boolean;
      sales_commissions: boolean;
    }>(verifySql);
    const row = existing.rows[0];
    if (
      row?.owner_user_id &&
      row.sales_teams &&
      row.sales_team_members &&
      row.sales_targets &&
      row.sales_commission_rules &&
      row.sales_commissions
    ) {
      return { method: "postgres-verify", row };
    }

    await applyMigration(client, SALES_MANAGEMENT_FOUNDATION_MIGRATION_PATH);
    const verified = await client.query<typeof row>(verifySql);
    return { method: "postgres", row: verified.rows[0] };
  });

  if (!appliedViaResolved?.row) {
    return {
      ok: false,
      method: "none",
      ownerUserId: false,
      salesTeams: false,
      salesTeamMembers: false,
      salesTargets: false,
      salesCommissionRules: false,
      salesCommissions: false,
    };
  }

  await reloadPostgrestSchema();

  const row = appliedViaResolved.row;
  const ok = Boolean(
    row.owner_user_id &&
      row.sales_teams &&
      row.sales_team_members &&
      row.sales_targets &&
      row.sales_commission_rules &&
      row.sales_commissions,
  );

  return {
    ok,
    method: appliedViaResolved.method,
    ownerUserId: row.owner_user_id === true,
    salesTeams: row.sales_teams === true,
    salesTeamMembers: row.sales_team_members === true,
    salesTargets: row.sales_targets === true,
    salesCommissionRules: row.sales_commission_rules === true,
    salesCommissions: row.sales_commissions === true,
  };
}
