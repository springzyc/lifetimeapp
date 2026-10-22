import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/jwt";
import { documentFromMap } from "@/lib/mapDocument";
import { selectShareDocument } from "@/lib/sharedMap";
const createSchema = z.object({
  lifeMapId: z.string(),
  nodeIds: z.array(z.string()).min(1).max(200),
  revision: z.number().int().min(0),
  title: z.string().max(120).optional(),
  description: z.string().max(500).optional(),
});
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user)
    return NextResponse.json(
      { error: "请登录后创建分享。 / Sign in to share." },
      { status: 401 },
    );
  let parsed;
  try {
    parsed = createSchema.safeParse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!parsed.success)
    return NextResponse.json(
      { error: "请选择要公开的记忆。 / Select memories to share." },
      { status: 400 },
    );
  const input = parsed.data;
  const map = await prisma.lifeMap.findFirst({
    where: { id: input.lifeMapId, userId: user.userId },
    include: {
      eraNodes: true,
      connections: true,
      memories: true,
      branches: { include: { nodes: true } },
    },
  });
  if (!map)
    return NextResponse.json({ error: "Map not found" }, { status: 404 });
  if (map.revision !== input.revision)
    return NextResponse.json(
      {
        error:
          "地图已更新，请同步后重新预览。 / Sync and review the latest map first.",
      },
      { status: 409 },
    );
  const doc = selectShareDocument(
    documentFromMap(map as unknown as Record<string, unknown>),
    input.nodeIds,
  );
  if (doc.nodes.length !== new Set(input.nodeIds).size)
    return NextResponse.json(
      {
        error:
          "草稿、时间胶囊或已删除条目不能公开。 / Drafts, time capsules and deleted entries cannot be shared.",
      },
      { status: 400 },
    );
  const shortcode = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
  const share = await prisma.shareLink.create({
    data: {
      shortcode,
      userId: user.userId,
      lifeMapId: map.id,
      title: input.title ?? null,
      description: input.description ?? null,
      privacy: "unlisted",
      snapshot: doc as unknown as Prisma.InputJsonValue,
    },
  });
  return NextResponse.json({ shortcode: share.shortcode });
}
export async function GET() {
  const user = await getSessionUser();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const links = await prisma.shareLink.findMany({
    where: { userId: user.userId, isActive: true },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { shortcode: true, title: true, createdAt: true },
  });
  return NextResponse.json({ links });
}
