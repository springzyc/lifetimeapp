import { NextRequest, NextResponse } from 'next/server';
import { getAIModel } from '@/lib/ai/provider';
import { generateJSON } from '@/lib/ai/generateJSON';
import { z } from 'zod';

const schema = z.object({
  letter: z.string(),
  letterEn: z.string(),
});

const VALID_CATEGORIES = ['personal', 'historical_event', 'pop_culture', 'city_change', 'education', 'social', 'technology'];
const VALID_TONES = ['warm', 'neutral', 'cool', 'exciting'];

export async function POST(req: NextRequest) {
  const CURRENT_YEAR = new Date().getFullYear();
  const body = await req.json();

  const birthYear = Number(body.birthYear);
  const targetYear = Number(body.targetYear);
  const locale = String(body.locale ?? 'zh');
  const personalNote = String(body.personalNote ?? '').slice(0, 200);

  if (!Number.isInteger(birthYear) || birthYear < 1900 || birthYear > CURRENT_YEAR - 5) {
    return NextResponse.json({ error: 'Invalid birthYear' }, { status: 400 });
  }
  if (!Number.isInteger(targetYear) || targetYear < birthYear || targetYear > CURRENT_YEAR - 1) {
    return NextResponse.json({ error: 'Invalid targetYear' }, { status: 400 });
  }

  const rawNodes = Array.isArray(body.nodes) ? body.nodes : [];
  if (rawNodes.length === 0) {
    return NextResponse.json({ error: 'No nodes provided' }, { status: 400 });
  }

  type RawNode = { year: unknown; title: unknown; emotionalTone: unknown; importance: unknown; category: unknown };

  // Sort by proximity to targetYear, then by importance for far nodes
  const nodes = (rawNodes as RawNode[])
    .map((n) => ({
      year: Number(n.year),
      title: String(n.title).slice(0, 50),
      emotionalTone: VALID_TONES.includes(String(n.emotionalTone)) ? String(n.emotionalTone) : 'neutral',
      importance: Math.min(10, Math.max(0, Number(n.importance))),
      category: VALID_CATEGORIES.includes(String(n.category)) ? String(n.category) : 'personal',
    }))
    .filter((n) => n.year >= birthYear && n.year <= CURRENT_YEAR);

  // Nodes from targetYear onwards (the "future" the past self doesn't know yet)
  const futureNodes = nodes
    .filter((n) => n.year > targetYear)
    .sort((a, b) => a.year - b.year || b.importance - a.importance)
    .slice(0, 20);

  // A few context nodes before targetYear
  const pastContext = nodes
    .filter((n) => n.year <= targetYear)
    .sort((a, b) => b.importance - a.importance)
    .slice(0, 5);

  const currentAge = CURRENT_YEAR - birthYear;
  const targetAge = targetYear - birthYear;

  const nodesSummary = futureNodes
    .map((n) => `${n.year} (age ${n.year - birthYear}): ${n.title} [${n.emotionalTone}]`)
    .join('\n');

  const contextSummary = pastContext
    .map((n) => `${n.year}: ${n.title}`)
    .join('\n');

  const isZh = locale !== 'en';

  const systemZh = `你是一位擅长以第一人称写作的生命叙事者。

任务：以现在的我（${currentAge}岁）的视角，写一封信给过去的自己（${targetAge}岁，${targetYear}年）。

写作要求：
- 第一人称，用"你"称呼过去的自己
- 温暖、诚实，像老朋友对话
- 引用真实的人生节点细节
- 不预言未来，只分享感受和领悟
- 250-380字，有开头问候、正文感悟、结尾祝福
- 结尾签名："${CURRENT_YEAR}年的你"

输出严格JSON：{"letter":"...","letterEn":"..."}`;

  const systemEn = `You are a skilled first-person life narrator.

Task: Write a letter from present you (age ${currentAge}) to your past self (age ${targetAge}, year ${targetYear}).

Writing guidelines:
- First person, address your past self as "you"
- Warm, honest, like talking to an old friend
- Reference real life events from the nodes
- Don't predict the future — share feelings and insights
- 250-380 words with an opening, reflection body, and closing wish
- Sign off: "You in ${CURRENT_YEAR}"

Output strict JSON: {"letter":"...","letterEn":"..."}`;

  const prompt = `${personalNote ? `Personal note from the user: "${personalNote}"\n\n` : ''}Context (what past-self was already living through):
${contextSummary || 'No specific context nodes.'}

What happened after ${targetYear} (things past-self doesn't know yet):
${nodesSummary || 'Limited future data.'}`;

  try {
    const model = getAIModel('smart');
    const result = await generateJSON({ model, schema, system: isZh ? systemZh : systemEn, prompt });
    return NextResponse.json(result);
  } catch (e) {
    console.error('[past-self-letter]', e);
    return NextResponse.json({ error: 'Generation failed' }, { status: 500 });
  }
}
