import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { getSessionUser } from "@/lib/auth/jwt";
import { prisma } from "@/lib/db";
import { mapDocumentSchema } from "@/lib/mapDocument";

const requestSchema = z.object({
  lifeMapId: z.string().min(8).max(160),
  revision: z.number().int().min(0),
  document: mapDocumentSchema,
});
export async function GET() {
  const session = await getSessionUser();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const maps = await prisma.lifeMap.findMany({
    where: { userId: session.userId },
    select: {
      id: true,
      birthYear: true,
      birthCity: true,
      currentCity: true,
      locale: true,
      updatedAt: true,
      revision: true,
    },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json({ maps });
}
/** The aggregate is written atomically. Revisions prevent lost updates. */
export async function POST(req: NextRequest) {
  const session = await getSessionUser();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body: unknown;
  try {
    const raw = await req.text();
    if (raw.length > 12000000)
      return NextResponse.json({ error: "Map is too large" }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json(
      { error: "Invalid map document" },
      { status: 400 },
    );
  const { lifeMapId, revision, document } = parsed.data;
  const { profile } = document;
  const data = {
    birthYear: profile.birthYear,
    birthCity: profile.birthCity,
    birthCityEn: profile.birthCity,
    currentCity: profile.currentCity,
    currentCityEn: profile.currentCity,
    locale: document.locale,
    snapshot: document as unknown as Prisma.InputJsonValue,
  };
  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.lifeMap.findUnique({
        where: { id: lifeMapId },
      });
      if (existing && existing.userId !== session.userId)
        return { status: 404 };
      if (!existing) {
        if (revision !== 0) return { status: 409 };
        const created = await tx.lifeMap.create({
          data: { id: lifeMapId, userId: session.userId, ...data, revision: 1 },
        });
        return { status: 200, revision: created.revision };
      }
      const changed = await tx.lifeMap.updateMany({
        where: { id: lifeMapId, userId: session.userId, revision },
        data: { ...data, revision: { increment: 1 } },
      });
      if (changed.count) return { status: 200, revision: revision + 1 };
      // Lost-response retry: compare normalized JSON independent of database key order.
      const stable = (x: unknown): string =>
        JSON.stringify(x, (_k, v) =>
          v && typeof v === "object" && !Array.isArray(v)
            ? Object.fromEntries(
                Object.entries(v).sort(([a], [b]) => a.localeCompare(b)),
              )
            : v,
        );
      if (stable(existing.snapshot) === stable(document))
        return { status: 200, revision: existing.revision };
      return { status: 409 };
    });
    return NextResponse.json(
      result.status === 200
        ? { lifeMapId, revision: result.revision }
        : {
            error:
              result.status === 409
                ? "Map changed on another device"
                : "Not found",
          },
      { status: result.status },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2002", "P2034"].includes(error.code)
    )
      return NextResponse.json(
        { error: "Please reload the latest map" },
        { status: 409 },
      );
    console.error(
      "[map-save]",
      error instanceof Error ? error.message : "Failed",
    );
    return NextResponse.json(
      { error: "Could not sync. Your local copy is unchanged." },
      { status: 503 },
    );
  }
}
