import { NextRequest, NextResponse } from 'next/server';
import { getAIModel } from '@/lib/ai/provider';
import { generateJSON } from '@/lib/ai/generateJSON';
import { z } from 'zod';

const schema = z.object({
  insight: z.string(),
  insightEn: z.string(),
  emoji: z.string(),
});

const VALID_CATEGORIES = ['personal', 'historical_event', 'pop_culture', 'city_change', 'education', 'social', 'technology'];

export async function POST(req: NextRequest) {
  const { nodes, locale } = await req.json();

  if (!Array.isArray(nodes) || nodes.length < 1) {
    return NextResponse.json({ error: 'Need at least 1 node' }, { status: 400 });
  }

  const model = getAIModel('fast');

  type RawNode = { year: unknown; title: unknown; city: unknown; category: unknown };
  const nodeSummary = (nodes as RawNode[])
    .sort((a, b) => Number(a.year) - Number(b.year))
    .slice(0, 50)
    .map((n) => {
      const cat = VALID_CATEGORIES.includes(String(n.category)) ? n.category : 'personal';
      return `${Number(n.year)}: ${String(n.title).slice(0, 40)} [${cat}]`;
    })
    .join('\n');

  const today = new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' });
  const todayEn = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

  const systemZh = `你是用户的专属人生观察员，每天发现一条关于用户生命轨迹的独特洞察。

今天是${today}，请基于用户的人生节点，生成一条今日发现。

要求：
- 用温暖、惊喜的语气，像老朋友一样对用户说话
- 可以是某个有趣的巧合、某种隐藏的规律、某段值得回顾的时光
- 一句话，不超过30个字
- 不要说"你好"或问候语，直接说发现
- 选一个匹配情感的 emoji

输出严格JSON：{"insight":"...","insightEn":"...","emoji":"..."}`;

  const systemEn = `You are the user's personal life observer, discovering one unique insight about their life journey each day.

Today is ${todayEn}. Based on the user's life nodes, generate today's discovery.

Rules:
- Warm, surprising tone — speak like an old friend
- Can be an interesting coincidence, hidden pattern, or memory worth revisiting
- One sentence, under 20 words
- No greetings, just the discovery
- Pick a matching emoji

Output strict JSON: {"insight":"...","insightEn":"...","emoji":"..."}`;

  const isZh = locale !== 'en';
  const prompt = `Life nodes:\n${nodeSummary}`;

  try {
    const result = await generateJSON({ model, schema, system: isZh ? systemZh : systemEn, prompt });
    return NextResponse.json(result);
  } catch (e) {
    console.error('[daily-discovery]', e);
    return NextResponse.json({ error: 'Generation failed' }, { status: 500 });
  }
}
