import { NextResponse, type NextRequest } from "next/server";

import { isSupabaseConfigured } from "@/lib/supabase/server";
import { createSupportTicket } from "@/lib/support-tickets-service";
import type { SupportTicketPriority } from "@/lib/support-data";
import { IVANHOE_CLIENT_ID, IVANHOE_DISPLAY_NAME, IVANHOE_REALTIME_ORIGIN } from "@/lib/wolf/ivanhoe-surface";
import { findWorkspaceBySlug, INTERNAL_WORKSPACE_SLUG } from "@/lib/workspace-host";

export const dynamic = "force-dynamic";

const VALID_PRIORITIES = new Set<SupportTicketPriority>(["low", "medium", "high", "urgent"]);

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function splitName(value: string): { firstName: string; lastName: string } {
  const parts = value.split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { firstName: parts[0] ?? "", lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

function isAllowedOrigin(origin: string): boolean {
  const normalized = origin.trim().replace(/\/$/, "").toLowerCase();
  if (normalized === IVANHOE_REALTIME_ORIGIN.toLowerCase()) return true;
  if (process.env.VERCEL_ENV === "production") return false;
  return (
    normalized.startsWith("http://localhost:") ||
    normalized.startsWith("http://127.0.0.1:") ||
    /\.vercel\.app$/.test(normalized)
  );
}

/**
 * Public intake for the Ivanhoe WOLF Realtime support page. The browser talks to
 * the Ivanhoe host's same-origin proxy; that proxy calls this route server-side.
 * Tickets are written to the Internal (unit311) workspace and tagged with the
 * WOLF/Ivanhoe client so they appear in the Internal Support Desk.
 */
export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const origin = request.headers.get("origin")?.trim() ?? "";
  if (!origin || !isAllowedOrigin(origin)) {
    return NextResponse.json({ error: "Origin not allowed." }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    body = parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const name = cleanText(body.name, 120);
  const email = cleanText(body.email, 200);
  const subject = cleanText(body.subject, 200);
  const description = cleanText(body.description, 6000);
  const rawPriority = cleanText(body.priority, 20);
  const priority: SupportTicketPriority = VALID_PRIORITIES.has(rawPriority as SupportTicketPriority)
    ? (rawPriority as SupportTicketPriority)
    : "medium";

  if (!name || !isEmail(email) || !subject || !description) {
    return NextResponse.json(
      { error: "Name, email, subject and description are required." },
      { status: 400 },
    );
  }

  const workspace = await findWorkspaceBySlug(INTERNAL_WORKSPACE_SLUG);
  if (!workspace) {
    return NextResponse.json({ error: "Internal workspace not found." }, { status: 503 });
  }

  const requester = splitName(name);
  const composedDescription = [
    "Source: Ivanhoe WOLF Realtime support page",
    `Subject: ${subject}`,
    `Requester: ${name} <${email}>`,
    "",
    description,
  ].join("\n");

  try {
    const ticket = await createSupportTicket(
      {
        name,
        organisation: IVANHOE_DISPLAY_NAME,
        priority,
        description: composedDescription,
        clientId: IVANHOE_CLIENT_ID,
        requesterEmail: email,
        requesterFirstName: requester.firstName,
        requesterLastName: requester.lastName || null,
        requesterDepartment: IVANHOE_DISPLAY_NAME,
        requesterRole: "WOLF Realtime user",
        ticketKind: "new",
        status: "open",
        source: "ivanhoe-realtime",
      },
      { workspaceId: workspace.id },
    );

    return NextResponse.json(
      {
        ticket: {
          id: ticket.id,
          name: ticket.name,
          organisation: ticket.organisation,
          priority: ticket.priority,
          status: ticket.status,
          createdAt: ticket.createdAt,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create support ticket.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
