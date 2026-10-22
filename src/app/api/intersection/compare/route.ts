import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { generateJSON } from '@/lib/ai/generateJSON';
import { getAIModel } from '@/lib/ai/provider';
import { getSessionUser } from '@/lib/auth/jwt';
import { SERVER_AUTH_GATE } from '@/lib/featureGate';
import { z } from 'zod';

const intersectionResultSchema = z.object({
  narrative: z.string().describe('温暖感人的"命运交集"故事（200-400字，中文）'),
  narrativeEn: z.string().describe('Warm destiny intersection story (200-400 words, English)'),
  overlaps: z.array(z.object({
    city: z.string(),
    yearA: z.number(),
    yearB: z.number(),
    description: z.string().describe('这次交集的浪漫描述（≤50字）'),
  })).describe('两人同城经历的列表'),
});

type CompactNode = { city: string; cityEn: string; year: number; lat: number; lng: number };

function findCityOverlaps(nodesA: CompactNode[], nodesB: CompactNode[]) {
  const overlaps: { city: string; yearA: number; yearB: number }[] = [];
  for (const a of nodesA) {
    for (const b of nodesB) {
      if (a.city === b.city && Math.abs(a.year - b.year) <= 3) {
        overlaps.push({ city: a.city, yearA: a.year, yearB: b.year });
      }
    }
  }
  return overlaps;
}

export async function POST(req: NextRequest) {
  if (SERVER_AUTH_GATE) {
    const session = await getSessionUser();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { code, myNodes } = await req.json();

  if (!code || !Array.isArray(myNodes)) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const invite = await prisma.intersectionInvite.findFirst({
    where: { code, expiresAt: { gt: new Date() } },
  });
  if (!invite) {
    return NextResponse.json({ error: '邀请码无效或已过期' }, { status: 404 });
  }

  const theirNodes = invite.nodesSummary as CompactNode[];
  const overlaps = findCityOverlaps(theirNodes, myNodes as CompactNode[]);

  if (overlaps.length === 0) {
    return NextResponse.json({
      narrative: '你们的人生轨迹像两颗平行的星，虽从未相交，却各自在不同的城市书写了同样美丽的故事。',
      narrativeEn: 'Your life paths are like two parallel stars — never crossing, yet each writing a beautiful story in different cities.',
      overlaps: [],
    });
  }

  const model = getAIModel('smart');
  const safeOverlaps = overlaps.map((o) => ({
    city: String(o.city).slice(0, 50),
    yearA: o.yearA,
    yearB: o.yearB,
  }));
  const prompt = `两人的人生轨迹在以下城市相遇：\n${JSON.stringify(safeOverlaps, null, 2)}\n\n请生成温暖感人的命运交集故事。`;

  try {
    const result = await generateJSON({ model, schema: intersectionResultSchema, system: '你是一位浪漫的人生故事作家。', prompt });
    return NextResponse.json(result);
  } catch (e) {
    console.error('[intersection/compare]', e);
    return NextResponse.json({ error: 'AI generation failed' }, { status: 500 });
  }
}
