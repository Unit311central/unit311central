import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";

import { getPlatformSession } from "@/lib/platform-session";
import { isDemoDomainHost, DEMO_WORKSPACE_SLUG } from "@/lib/app-domains";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const host = request.headers.get("host");

  if (!isDemoDomainHost(host)) {
    return NextResponse.json(
      { error: "Nuance Live is only available on the Demo workspace." },
      { status: 403 },
    );
  }

  const session = await getPlatformSession();
  if (
    !session ||
    session.userType !== "internal" ||
    session.workspaceSlug !== DEMO_WORKSPACE_SLUG
  ) {
    return NextResponse.json(
      { error: "Authentication required for the Demo workspace." },
      { status: 401 },
    );
  }

  const apiKey = process.env.NUANCE_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "NUANCE_API_KEY is not configured on the server." },
      { status: 503 },
    );
  }

  const base = process.env.NUANCE_API_BASE?.trim() || "https://api.nuancelabs.ai";

  const tool = {
    type: "function",
    name: "query_unit311_business",
    description:
      "Retrieve authorized business evidence from the currently authenticated Unit311Central Demo workspace across all 22 core modules (Home, Executive Assistant, Intelligence, Business Central, Sales Management, Finances, Fundraising, Board, Corporate Information, Operations, Marketing and Events, Tech Mgmt, Human Resources, Business Productivity, Support Desk, Project Management, Engineering, Training, QMS, Tools, External Client Access, and Settings), plus finance, CRM, projects, inventory and HR summaries.",

    parameters: {
      type: "object",
      properties: {
        question: {
          type: "string",
          description: "The user's business question, preserving its natural-language intent.",
        },
      },
      required: ["question"],
      additionalProperties: false,
    },
  };
  const employeeCountTool = {
    type: "function",
    name: "get_employee_count",
    description:
      "Retrieve the number of employees in the currently authenticated user's active Unit311Central workspace. Use only for a direct employee-count or headcount question.",
    parameters: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  };

  const body = {
    interface: "nuance_live",
    interface_setup: {
      delegation: {
        type: "responses",
        responses: {
          tools: [tool, employeeCountTool],
          instructions:
            "You are Emma, the Unit311 Executive Assistant. For a direct employee-count question, use get_employee_count. For all other Unit311 business questions, call query_unit311_business with the user's question, preserving the user's natural-language intent so the relevant core modules can be queried. Results include curated module headlines, bullets, metrics, and navigation hints alongside numeric domain summaries. Use only returned evidence. Distinguish source-reported facts from estimates, state when data is missing or access is restricted, and never invent metrics. For a broad review, synthesize strengths, risks, tradeoffs, and practical priorities across available modules.",
          tool_choice: "auto",
          parallel_tool_calls: false,
        },
      },
      video: {
        input: {
          camera: false,
        },
      },
    },
    end_user_id: createHash("sha256")
      .update(`${session.sub}:demo`)
      .digest("hex")
      .slice(0, 64),
  };

  let nuanceResponse: Response;
  try {
    nuanceResponse = await fetch(`${base}/session-tokens`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? `Failed to reach Nuance: ${error.message}`
            : "Failed to reach Nuance.",
      },
      { status: 502 },
    );
  }

  if (!nuanceResponse.ok) {
    const text = await nuanceResponse.text().catch(() => "");
    return NextResponse.json(
      { error: `Nuance token request failed (${nuanceResponse.status}): ${text}` },
      { status: 502 },
    );
  }

  const data = (await nuanceResponse.json().catch(() => ({}))) as Record<string, unknown>;
  const token =
    (typeof data.token === "string" && data.token) ||
    (typeof data.sessionToken === "string" && data.sessionToken) ||
    (typeof data.accessToken === "string" && data.accessToken) ||
    (typeof data.jwt === "string" && data.jwt) ||
    null;

  if (!token) {
    return NextResponse.json(
      { error: "Nuance did not return a session token." },
      { status: 502 },
    );
  }

  return NextResponse.json({ token });
}
