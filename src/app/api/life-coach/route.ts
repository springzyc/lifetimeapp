import { NextRequest, NextResponse } from 'next/server';
import { getAIModel } from '@/lib/ai/provider';
import { toStreamResponse } from '@/lib/ai/streamResponse';
import { lifeCoachSchema } from '@/lib/ai/schemas';
import { getSessionUser } from '@/lib/auth/jwt';

export async function POST(req: NextRequest) {
  if (process.env.NEXT_PUBLIC_FEATURE_AUTH_GATE === 'true') {
    const session = await getSessionUser();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { profile, nodes, locale } = await req.json();

  if (!profile?.birthYear || !Array.isArray(nodes) || nodes.length < 5) {
    return NextResponse.json({ error: 'Need at least 5 nodes for coaching' }, { status: 400 });
  }

  const model = getAIModel('smart');
  const isZh = locale !== 'en';

  // Sanitize profile strings to prevent prompt injection
  const birthYear = typeof profile?.birthYear === 'number' ? profile.birthYear : '?';
  const birthCity = typeof profile?.birthCity === 'string' ? profile.birthCity.slice(0, 50) : '?';
  const currentCity = typeof profile?.currentCity === 'string' ? profile.currentCity.slice(0, 50) : '?';

  const citySequence = (nodes as { city: string; year: number; category: string; emotionalTone: string; importance: number }[])
    .sort((a, b) => a.year - b.year)
    .map((n) => `${n.year}: ${String(n.city).slice(0, 30)}（${n.category}, ${n.emotionalTone}, 重要性${n.importance}）`)
    .join(' → ');

  const system = isZh
    ? `你是一位洞察人心的人生教练，善于从人生轨迹中发现规律、风险、机会和优势。请避免泛泛的鸡汤，要基于真实的数据给出具体的、有行动力的洞察。
洞察类型：pattern=人生规律, warning=风险预警, opportunity=机会窗口, strength=核心优势。
用户：${birthYear} 年生，${birthCity} → ${currentCity}，${nodes.length} 个人生节点。`
    : `You are an insightful life coach who finds patterns, risks, opportunities, and strengths in life trajectories. Be specific and actionable, not generic.
User: born ${birthYear} in ${birthCity}, now ${currentCity}, ${nodes.length} life nodes.`;

  void lifeCoachSchema;

  const prompt = isZh
    ? `人生轨迹序列：${citySequence}\n\n请提供3-6条深刻的人生教练洞察，类型要多样（规律、预警、机会、优势各1-2条）。`
    : `Life trajectory: ${citySequence}\n\nProvide 3-6 insightful coaching insights across different types.`;

  return toStreamResponse({ model, system, prompt });
}
