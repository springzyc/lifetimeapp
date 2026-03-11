import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/jwt';
import { prisma } from '@/lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const lifeMap = await prisma.lifeMap.findFirst({
    where: { id, userId: session.userId },
    include: {
      eraNodes: { orderBy: { year: 'asc' } },
      connections: true,
      memories: { orderBy: { year: 'asc' } },
      branches: { include: { nodes: { orderBy: { year: 'asc' } } } },
    },
  });

  if (!lifeMap) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ lifeMap });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const existing = await prisma.lifeMap.findFirst({
    where: { id, userId: session.userId },
  });
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  await prisma.lifeMap.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
