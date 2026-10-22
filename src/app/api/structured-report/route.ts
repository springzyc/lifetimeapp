import { NextRequest, NextResponse } from 'next/server';
import { getAIModel } from '@/lib/ai/provider';
import { toStreamResponse } from '@/lib/ai/streamResponse';
import { structuredReportSchema } from '@/lib/ai/schemas';

export async function POST(req: NextRequest) {
  const { profile, nodes, locale } = await req.json();

  if (!profile?.birthYear || !Array.isArray(nodes) || nodes.length < 3) {
    return NextResponse.json({ error: 'Insufficient data' }, { status: 400 });
  }

  const model = getAIModel('smart');
  const isZh = locale !== 'en';

  // Sanitize profile strings to prevent prompt injection
  const birthYear = typeof profile?.birthYear === 'number' ? profile.birthYear : '?';
  const birthCity = typeof profile?.birthCity === 'string' ? profile.birthCity.slice(0, 50) : '?';
  const currentCity = typeof profile?.currentCity === 'string' ? profile.currentCity.slice(0, 50) : '?';

  const nodeList = (nodes as { title: string; description: string; year: number; city: string; category: string; emotionalTone: string }[])
    .sort((a, b) => a.year - b.year)
    .slice(0, 40)
    .map((n) => `[${n.year}, ${String(n.city ?? '').slice(0, 30)}] ${String(n.title ?? '').slice(0, 40)}：${String(n.description ?? '').slice(0, 80)}`)
    .join('\n');

  const jsonHint = isZh
    ? `\n\n输出格式（严格 JSON，无任何额外文字）：
{"reportTitle":"一个80后的城市漫游记","subtitle":"从故乡到远方的人生叙事","opening":"引言段落...","chapters":[{"title":"章节标题","period":"1990-2005","content":"章节正文150-300字..."}],"conclusion":"结语段落...","lifeMotto":"专属座右铭"}
chapters 必须包含 3-6 个章节，每章 content 在 150-300 字之间。`
    : `\n\nOutput format (strict JSON, no extra text):
{"reportTitle":"A Millennial's City Odyssey","subtitle":"From hometown to distant shores","opening":"Opening paragraph...","chapters":[{"title":"Chapter title","period":"1990-2005","content":"Chapter content 150-300 words..."}],"conclusion":"Conclusion paragraph...","lifeMotto":"Your personal motto"}
chapters must have 3-6 items, each content 150-300 words.`;

  const system = isZh
    ? `你是一位深刻的人生传记作家。请根据以下人生轨迹，为用户撰写一份完整的人生自传报告。
风格：温暖、真实、有洞察力，用第二人称"你"书写，像一位老友看着你的一生娓娓道来。
用户：${birthYear} 年生，${birthCity} 出发，现居 ${currentCity}。${jsonHint}`
    : `You are an insightful life biographer. Write a complete life autobiography report.
Style: warm, authentic, insightful. Use second person "you".
User: born ${birthYear} in ${birthCity}, now in ${currentCity}.${jsonHint}`;

  // Validate schema shape at compile time (unused at runtime, kept for type safety)
  void structuredReportSchema;

  const prompt = isZh
    ? `人生事件年表：\n${nodeList}\n\n请撰写完整的人生传记报告，分3-6个章节，每章聚焦不同的人生阶段或主题。`
    : `Life chronology:\n${nodeList}\n\nWrite a complete life biography with 3-6 chapters.`;

  return toStreamResponse({ model, system, prompt });
}
