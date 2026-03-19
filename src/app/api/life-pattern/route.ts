import { NextRequest, NextResponse } from 'next/server';
import { getAIModel } from '@/lib/ai/provider';
import { generateJSON } from '@/lib/ai/generateJSON';
import { getSessionUser } from '@/lib/auth/jwt';
import { z } from 'zod';

const schema = z.object({
  pattern: z.string(),
  patternEn: z.string(),
  emoji: z.string(),
});

const CURRENT_YEAR = new Date().getFullYear();

const VALID_CATEGORIES = ['personal', 'historical_event', 'pop_culture', 'city_change', 'education', 'social', 'technology'];
const VALID_TONES = ['warm', 'neutral', 'cool', 'exciting'];

function sanitizeEnum(val: unknown, allowed: string[], fallback: string): string {
  const s = String(val);
  return allowed.includes(s) ? s : fallback;
}

export async function POST(req: NextRequest) {
  if (process.env.NEXT_PUBLIC_FEATURE_AUTH_GATE === 'true') {
    const session = await getSessionUser();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { nodes, birthYear, locale } = await req.json();

  if (!Array.isArray(nodes) || nodes.length < 5) {
    return NextResponse.json({ error: 'Need at least 5 nodes' }, { status: 400 });
  }
  const by = Number(birthYear);
  if (!Number.isInteger(by) || by < 1900 || by >= CURRENT_YEAR) {
    return NextResponse.json({ error: 'Invalid birthYear' }, { status: 400 });
  }

  const isZh = locale !== 'en';
  const model = getAIModel();

  type RawNode = { year: unknown; city: unknown; category: unknown; emotionalTone: unknown; importance: unknown };
  const nodeSummary = (nodes as RawNode[])
    .sort((a, b) => Number(a.year) - Number(b.year))
    .slice(0, 80)
    .map((n) =>
      `${Number(n.year)}: ${String(n.city).slice(0, 30)} (${sanitizeEnum(n.category, VALID_CATEGORIES, 'personal')}, ${sanitizeEnum(n.emotionalTone, VALID_TONES, 'neutral')}, importance=${Math.min(10, Math.max(0, Number(n.importance)))})`
    )
    .join('\n');

  const systemZh = `你是一位人生轨迹分析师。请从用户的人生节点数据中发现一条用户自己可能没有意识到的、真实存在于数据中的规律或模式。要有洞察力，言简意赅，不超过两句话。不要给建议，只说发现。输出严格JSON：{"pattern":"...","patternEn":"...","emoji":"..."}`;
  const systemEn = `You are a life trajectory analyst. Find ONE non-obvious pattern that actually exists in the user's life node data — something they likely haven't noticed. Be specific, max 2 sentences. No advice, just observation. Output strict JSON: {"pattern":"...","patternEn":"...","emoji":"..."}`;

  const prompt = `Birth year: ${by}, Current year: ${CURRENT_YEAR}\n\nNodes:\n${nodeSummary}`;

  try {
    const result = await generateJSON({ model, schema, system: isZh ? systemZh : systemEn, prompt });
    return NextResponse.json(result);
  } catch (e) {
    console.error('[life-pattern]', e);
    return NextResponse.json({ error: 'Generation failed' }, { status: 500 });
  }
}
