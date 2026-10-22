import { NextRequest, NextResponse } from 'next/server';
import { getAIModel } from '@/lib/ai/provider';
import { generateJSON } from '@/lib/ai/generateJSON';
import { knowledgeGraphSchema } from '@/lib/ai/schemas';

export async function POST(req: NextRequest) {
  const { nodes, profile, locale } = await req.json();

  if (!Array.isArray(nodes) || nodes.length < 3) {
    return NextResponse.json({ error: 'Need at least 3 nodes' }, { status: 400 });
  }

  const model = getAIModel('fast');
  const isZh = locale !== 'en';

  // Sanitize profile strings to prevent prompt injection
  const birthYear = typeof profile?.birthYear === 'number' ? profile.birthYear : '?';
  const birthCity = typeof profile?.birthCity === 'string' ? profile.birthCity.slice(0, 50) : '?';
  const currentCity = typeof profile?.currentCity === 'string' ? profile.currentCity.slice(0, 50) : '?';

  const nodesSummary = (nodes as { title: string; year: number; city: string; category: string; importance: number }[])
    .slice(0, 30)
    .map((n) => `${n.year}年 ${String(n.city).slice(0, 30)} - ${String(n.title).slice(0, 60)}（${n.category}，重要性${n.importance}）`)
    .join('\n');

  const system = isZh
    ? `你是一位人生知识图谱分析师。请从用户的人生轨迹中提取关键实体（城市、时代、主题、情感、里程碑）和它们之间的关系，构建一张人生知识图谱。
实体类型说明：city=城市节点, era=人生阶段, theme=核心主题（如"求学"、"漂泊"）, emotion=情感主题, milestone=重要里程碑。
用户背景：出生于 ${birthYear} 年，${birthCity} → ${currentCity}。`
    : `You are a life knowledge graph analyst. Extract key entities and relationships from the user's life trajectory to build a knowledge graph.
User: born ${birthYear}, ${birthCity} → ${currentCity}.`;

  try {
    const result = await generateJSON({
      model,
      schema: knowledgeGraphSchema,
      system,
      prompt: isZh
        ? `人生节点（按时间排序）：\n${nodesSummary}\n\n请提取实体和关系，构建知识图谱。`
        : `Life nodes:\n${nodesSummary}\n\nExtract entities and relations.`,
    });
    return NextResponse.json(result);
  } catch (e) {
    console.error('[knowledge-graph]', e);
    return NextResponse.json({ error: 'AI generation failed' }, { status: 500 });
  }
}
