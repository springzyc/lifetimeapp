import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/jwt';
import { prisma } from '@/lib/db';

/**
 * GET /api/lifemap/primary
 * Returns the user's most recently updated life map with all related data in one query.
 * Replaces the previous two-request flow: GET /api/lifemap → GET /api/lifemap/{id}
 */
export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const lifeMap = await prisma.lifeMap.findFirst({
    where: { userId: session.userId },
    orderBy: { updatedAt: 'desc' },
    include: {
      eraNodes: { orderBy: { year: 'asc' } },
      connections: true,
      memories: { orderBy: { year: 'asc' } },
      branches: { include: { nodes: { orderBy: { year: 'asc' } } } },
    },
  });

  if (!lifeMap) return NextResponse.json({ lifeMap: null });
  return NextResponse.json({ lifeMap });
}
