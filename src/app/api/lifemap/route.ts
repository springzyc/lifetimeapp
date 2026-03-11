import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/jwt';
import { prisma } from '@/lib/db';

// GET /api/lifemap — list user's life maps
export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const maps = await prisma.lifeMap.findMany({
    where: { userId: session.userId },
    select: {
      id: true,
      birthYear: true,
      birthCity: true,
      currentCity: true,
      locale: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { eraNodes: true, memories: true, branches: true } },
    },
    orderBy: { updatedAt: 'desc' },
  });
  return NextResponse.json({ maps });
}

// POST /api/lifemap — create or update life map
export async function POST(req: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: {
    lifeMapId?: string;
    profile: Record<string, unknown>;
    nodes?: Record<string, unknown>[];
    connections?: Record<string, unknown>[];
    memories?: Record<string, unknown>[];
    branches?: Array<Record<string, unknown> & { nodes?: Record<string, unknown>[] }>;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求格式错误' }, { status: 400 });
  }

  const { lifeMapId, profile, nodes, connections, memories, branches } = body;

  if (!profile?.birthYear || !profile?.birthCity || !profile?.currentCity) {
    return NextResponse.json({ error: '缺少必要的地图信息' }, { status: 400 });
  }

  let lifeMap;
  if (lifeMapId) {
    const existing = await prisma.lifeMap.findFirst({
      where: { id: lifeMapId, userId: session.userId },
    });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    lifeMap = await prisma.lifeMap.update({
      where: { id: lifeMapId },
      data: {
        birthYear: profile.birthYear as number,
        birthCity: profile.birthCity as string,
        birthCityEn: (profile.birthCityEn as string) ?? (profile.birthCity as string),
        currentCity: profile.currentCity as string,
        currentCityEn: (profile.currentCityEn as string) ?? (profile.currentCity as string),
        locale: (profile.locale as string) ?? 'zh',
      },
    });
  } else {
    lifeMap = await prisma.lifeMap.create({
      data: {
        userId: session.userId,
        birthYear: profile.birthYear as number,
        birthCity: profile.birthCity as string,
        birthCityEn: (profile.birthCityEn as string) ?? (profile.birthCity as string),
        currentCity: profile.currentCity as string,
        currentCityEn: (profile.currentCityEn as string) ?? (profile.currentCity as string),
        locale: (profile.locale as string) ?? 'zh',
      },
    });
  }

  if (nodes?.length) {
    await prisma.eraNode.deleteMany({ where: { lifeMapId: lifeMap.id } });
    await prisma.eraNode.createMany({
      data: nodes.map((n) => ({
        lifeMapId: lifeMap.id,
        externalId: n.id as string,
        title: n.title as string,
        titleEn: n.titleEn as string,
        description: n.description as string,
        descriptionEn: n.descriptionEn as string,
        year: n.year as number,
        userAge: n.userAge as number,
        city: n.city as string,
        cityEn: n.cityEn as string,
        lat: n.lat as number,
        lng: n.lng as number,
        category: n.category as string,
        importance: n.importance as number,
        emotionalTone: n.emotionalTone as string,
        isUserAdded: (n.isUserAdded as boolean) ?? false,
      })),
    });
  }

  if (connections?.length) {
    await prisma.connection.deleteMany({ where: { lifeMapId: lifeMap.id } });
    await prisma.connection.createMany({
      data: connections.map((c) => ({
        lifeMapId: lifeMap.id,
        externalId: c.id as string,
        fromNodeId: c.fromNodeId as string,
        toNodeId: c.toNodeId as string,
        type: c.type as string,
        strength: c.strength as number,
      })),
    });
  }

  if (memories !== undefined) {
    const keepIds = (memories as Record<string, unknown>[])
      .filter((m) => m.dbId)
      .map((m) => m.dbId as string);
    // Delete memories that no longer exist in the frontend state
    await prisma.memory.deleteMany({
      where: { lifeMapId: lifeMap.id, ...(keepIds.length ? { id: { notIn: keepIds } } : {}) },
    });
    // Create new memories (those without a dbId)
    for (const m of memories as Record<string, unknown>[]) {
      if (m.dbId) continue;
      await prisma.memory.create({
        data: {
          lifeMapId: lifeMap.id,
          title: m.title as string,
          titleEn: m.titleEn as string,
          description: m.description as string,
          descriptionEn: m.descriptionEn as string,
          year: m.year as number,
          userAge: m.userAge as number,
          city: m.city as string,
          cityEn: m.cityEn as string,
          lat: m.lat as number,
          lng: m.lng as number,
          category: m.category as string,
          importance: m.importance as number,
          emotionalTone: m.emotionalTone as string,
          imageUrl: (m.imageUrl as string) ?? null,
        },
      });
    }
  }

  if (branches?.length) {
    for (const b of branches) {
      let branch;
      if (b.dbId) {
        branch = await prisma.branch.update({
          where: { id: b.dbId as string, lifeMapId: lifeMap.id },
          data: { isVisible: b.isVisible as boolean },
        });
      } else {
        branch = await prisma.branch.create({
          data: {
            lifeMapId: lifeMap.id,
            type: b.type as string,
            title: b.title as string,
            titleEn: b.titleEn as string,
            hypothesis: (b.hypothesis as string) ?? '',
            anchorYear: (b.anchorYear as number) ?? 2000,
            isVisible: (b.isVisible as boolean) ?? true,
          },
        });
      }
      if (b.nodes?.length) {
        await prisma.branchNode.deleteMany({ where: { branchId: branch.id } });
        await prisma.branchNode.createMany({
          data: b.nodes.map((n) => ({
            branchId: branch.id,
            externalId: n.id as string,
            title: n.title as string,
            titleEn: n.titleEn as string,
            description: n.description as string,
            descriptionEn: n.descriptionEn as string,
            year: n.year as number,
            city: n.city as string,
            cityEn: n.cityEn as string,
            lat: n.lat as number,
            lng: n.lng as number,
            category: n.category as string,
            isGhost: (n.isGhost as boolean) ?? false,
          })),
        });
      }
    }
  }

  return NextResponse.json({ lifeMapId: lifeMap.id });
}
