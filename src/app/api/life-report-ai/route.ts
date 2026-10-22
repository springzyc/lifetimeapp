import { NextRequest, NextResponse } from 'next/server';
import { getAIModel } from '@/lib/ai/provider';
import { generateJSON } from '@/lib/ai/generateJSON';
import { lifeReportAISchema } from '@/lib/ai/schemas';

export async function POST(req: NextRequest) {
  const { profile, nodesSummary, locale } = await req.json();

  if (!profile?.birthYear || !Array.isArray(nodesSummary) || nodesSummary.length < 2) {
    return NextResponse.json({ error: 'Insufficient data' }, { status: 400 });
  }

  const isZh = locale !== 'en';
  const model = getAIModel('smart');

  // Sanitize profile strings to prevent prompt injection
  const birthYear = typeof profile?.birthYear === 'number' ? profile.birthYear : '?';
  const birthCity = typeof profile?.birthCity === 'string' ? profile.birthCity.slice(0, 50) : '?';
  const currentCity = typeof profile?.currentCity === 'string' ? profile.currentCity.slice(0, 50) : '?';

  const cities = [...new Set((nodesSummary as { city: string }[]).map((n) => String(n.city).slice(0, 30)))].join('、');
  const years = (nodesSummary as { year: number }[]).map((n) => n.year);
  const span = Math.max(...years) - Math.min(...years);

  const system = isZh
    ? `你是一位温暖的人生叙事作家。请根据以下人生轨迹，用第二人称（"你"）写一份感人的人生洞察报告。语气温暖、真诚，像老朋友在聊天。
用户信息：出生于 ${birthYear} 年，出生地：${birthCity}，现居：${currentCity}。
人生跨越 ${span} 年，经过了这些城市：${cities}。
共有 ${nodesSummary.length} 个人生节点。`
    : `You are a warm life narrative writer. Write a touching life insight report in second person ("you"), using a warm and sincere tone.
User: born ${birthYear} in ${birthCity}, now in ${currentCity}.
Life spans ${span} years, across cities: ${cities}. ${nodesSummary.length} life nodes.`;

  const safeNodes = (nodesSummary as Record<string, unknown>[]).slice(0, 30).map((n) => ({
    year: typeof n.year === 'number' ? n.year : 0,
    title: String(n.title ?? '').slice(0, 60),
    titleEn: String(n.titleEn ?? '').slice(0, 60),
    city: String(n.city ?? '').slice(0, 50),
    category: String(n.category ?? '').slice(0, 30),
    emotionalTone: String(n.emotionalTone ?? '').slice(0, 20),
    importance: typeof n.importance === 'number' ? n.importance : 5,
  }));

  const prompt = isZh
    ? `人生节点摘要（按时间排序）：\n${JSON.stringify(safeNodes, null, 2)}\n\n请生成温暖的人生报告。`
    : `Life nodes summary (chronological):\n${JSON.stringify(safeNodes, null, 2)}\n\nGenerate a warm life report.`;

  try {
    const result = await generateJSON({ model, schema: lifeReportAISchema, system, prompt });
    return NextResponse.json(result);
  } catch (e) {
    console.error('[life-report-ai]', e);
    return NextResponse.json({ error: 'AI generation failed' }, { status: 500 });
  }
}
