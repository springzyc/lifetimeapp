import { NextRequest, NextResponse } from "next/server";
import { loadSharedMap } from "@/lib/sharedMap";
import { getSessionUser } from "@/lib/auth/jwt";
import { prisma } from "@/lib/db";
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ shortcode: string }> },
) {
  const { shortcode } = await params;
  const data = await loadSharedMap(shortcode);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(
    {
      share: {
        shortcode,
        title: data.link.title,
        description: data.link.description,
      },
      document: data.document,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ shortcode: string }> },
) {
  const user = await getSessionUser();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { shortcode } = await params;
  const result = await prisma.shareLink.updateMany({
    where: { shortcode, userId: user.userId },
    data: { isActive: false },
  });
  return result.count
    ? NextResponse.json({ ok: true })
    : NextResponse.json({ error: "Not found" }, { status: 404 });
}
