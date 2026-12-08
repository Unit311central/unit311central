import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

import { getFileDownloadUrl } from "@/lib/internal-files-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const FILE_ID = "1d15f4ed-8e51-47f4-8a09-39c2539444bb";
const WORKSPACE_ID = "cd5c37a5-add4-4a8b-830c-6d26b775f62c";
const SHARE_TOKEN = "a1Rqv5u0x4LdfyUZcU2p0z65rMSWbhhgld575i5BkFY";
const SHARE_EXPIRES_AT = Date.UTC(2027, 0, 8);

function isValidShareToken(candidate: string) {
  const expected = Buffer.from(SHARE_TOKEN);
  const supplied = Buffer.from(candidate);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  if (!isValidShareToken(token)) {
    return new NextResponse("Not found", { status: 404 });
  }
  if (Date.now() >= SHARE_EXPIRES_AT) {
    return new NextResponse("This download link has expired.", { status: 410 });
  }

  try {
    const download = await getFileDownloadUrl(FILE_ID, { workspaceId: WORKSPACE_ID });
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
