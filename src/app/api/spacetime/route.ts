import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/jwt";
import { documentFromMap } from "@/lib/mapDocument";
import {
  canPublishSignal,
  cityMatchKey,
  signalInput,
  signalQuery,
} from "@/lib/spacetime";

const publicFields = {
  id: true,
  alias: true,
  message: true,
  year: true,
  city: true,
} as const;
const response = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: NextRequest) {
  const parsed = signalQuery.safeParse(
    Object.fromEntries(req.nextUrl.searchParams),
  );
  if (!parsed.success)
    return response(
      { error: "请选择有效的年份与城市。 / Choose a year and city." },
      400,
    );
  const user = await getSessionUser();
  const { year, city, nodeId } = parsed.data;
  try {
    const [signals, mine] = await Promise.all([
      prisma.spaceSignal.findMany({
        where: {
          year,
          cityKey: cityMatchKey(city),
          ...(user ? { userId: { not: user.userId } } : {}),
        },
        orderBy: { updatedAt: "desc" },
        distinct: ["userId"],
        take: 24,
        select: publicFields,
      }),
      user && nodeId
        ? prisma.spaceSignal.findUnique({
            where: { userId_nodeId: { userId: user.userId, nodeId } },
            select: publicFields,
          })
        : null,
    ]);
    return response({ signals, mine });
  } catch {
    return response(
      {
        error:
          "暂时无法接收时空信号，请稍后重试。 / Signals unavailable. Try again.",
      },
      503,
    );
  }
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user)
    return response(
      { error: "请登录后发布时空信号。 / Sign in to publish." },
      401,
    );
  let body;
  try {
    body = signalInput.safeParse(await req.json());
  } catch {
    return response({ error: "Invalid request" }, 400);
  }
  if (!body.success)
    return response(
      {
        error:
          "请填写昵称并确认公开范围。 / Add a name and confirm publication.",
      },
      400,
    );
  const { lifeMapId, nodeId, alias, message } = body.data;
  try {
    const map = await prisma.lifeMap.findFirst({
      where: { id: lifeMapId, userId: user.userId },
      include: {
        eraNodes: true,
        connections: true,
        memories: true,
        branches: { include: { nodes: true } },
      },
    });
    if (!map)
      return response({ error: "找不到你的星图。 / Map not found." }, 404);
    const doc = documentFromMap(map as unknown as Record<string, unknown>);
    const node = doc.nodes.find((n) => n.id === nodeId);
    if (!node || !canPublishSignal(node))
      return response(
        {
          error:
            "只能从已同步、时间地点明确的个人经历发布信号。 / Choose a synced personal memory with a known date and city.",
        },
        400,
      );
    const data = {
      alias,
      message,
      year: node.year,
      city: node.city,
      cityKey: cityMatchKey(node.city),
    };
    const mine = await prisma.spaceSignal.upsert({
      where: { userId_nodeId: { userId: user.userId, nodeId } },
      create: { userId: user.userId, nodeId, ...data },
      update: data,
      select: publicFields,
    });
    return response({ mine });
  } catch {
    return response(
      { error: "信号发布失败，请稍后重试。 / Could not publish. Try again." },
      503,
    );
  }
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return response({ error: "Unauthorized" }, 401);
  let nodeId;
  try {
    nodeId = (await req.json()).nodeId;
  } catch {
    return response({ error: "Invalid request" }, 400);
  }
  if (typeof nodeId !== "string" || nodeId.length > 160)
    return response({ error: "Invalid request" }, 400);
  try {
    await prisma.spaceSignal.deleteMany({
      where: { userId: user.userId, nodeId },
    });
    return response({ ok: true });
  } catch {
    return response(
      { error: "撤回失败，请重试。 / Could not withdraw. Try again." },
      503,
    );
  }
}
