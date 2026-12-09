import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

import { getFileDownloadUrl } from "@/lib/internal-files-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const WORKSPACE_ID = "cd5c37a5-add4-4a8b-830c-6d26b775f62c";
// 9 Dec 2027 (one year from the client deck upload).
const SHARE_EXPIRES_AT = Date.UTC(2027, 11, 9);

const SHARES: Record<string, string> = {
  // New Nottingham deck.pptx
  a1Rqv5u0x4LdfyUZcU2p0z65rMSWbhhgld575i5BkFY: "1d15f4ed-8e51-47f4-8a09-39c2539444bb",
  // New Nottingham deck - CLIENT.pptx
  WDShONP3fjsNgIr6YiYTTfMR61JwTe1qGuejHYhRlM8: "9a2bf63b-7a78-484d-99c8-3007cb7eb093",
};

function resolveShareFileId(candidate: string) {
  const supplied = Buffer.from(candidate);
  for (const [token, fileId] of Object.entries(SHARES)) {
    const expected = Buffer.from(token);
    if (supplied.length === expected.length && timingSafeEqual(supplied, expected)) {
      return fileId;
    }
  }
  return null;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const fileId = resolveShareFileId(token);
  if (!fileId) {
    return new NextResponse("Not found", { status: 404 });
  }
  if (Date.now() >= SHARE_EXPIRES_AT) {
    return new NextResponse("This download link has expired.", { status: 410 });
  }

  try {
    const download = await getFileDownloadUrl(fileId, { workspaceId: WORKSPACE_ID });
    const signedUrl = new URL(download.url);
    signedUrl.searchParams.set("download", download.name);
    return NextResponse.redirect(signedUrl, {
      status: 302,
      headers: {
        "cache-control": "private, no-store",
        "x-robots-tag": "noindex, nofollow, noarchive",
      },
    });
  } catch {
    return new NextResponse("Download temporarily unavailable.", { status: 503 });
  }
}
