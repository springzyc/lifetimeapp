import { NextRequest, NextResponse } from 'next/server';
import { generateJSON } from '@/lib/ai/generateJSON';
import { getAIModel } from '@/lib/ai/provider';
import { connectionSuggestionSchema } from '@/lib/ai/schemas';
import { getSessionUser } from '@/lib/auth/jwt';
import { SERVER_AUTH_GATE } from '@/lib/featureGate';

const SYSTEM_PROMPT = `You are an expert life analyst. Given a set of life events (nodes), discover meaningful connections between them.

## Rules:
- Only suggest connections that have genuine causal, geographical, or chronological significance
- Each suggestion must include a brief reason explaining WHY these events are connected
- Strength (0-1): 0.3=weak, 0.5=moderate, 0.8=strong, 1.0=definitive
- Types: "causal" (one led to another), "geographical" (same place), "chronological" (time-adjacent)
- Suggest 3-8 connections max
- Do NOT suggest trivial connections (e.g., "both happened in life")
- Provide bilingual reasons (reason in Chinese, reasonEn in English)

## Output format:
{
  "suggestions": [
    {
      "fromNodeId": "id1",
      "toNodeId": "id2",
      "type": "causal",
      "strength": 0.8,
      "reason": "留学经历直接导致了后来的海外职业选择",
      "reasonEn": "Study abroad directly led to overseas career choice"
    }
  ]
}`;

export async function POST(request: NextRequest) {
  try {
    if (SERVER_AUTH_GATE) {
      const session = await getSessionUser();
      if (!session) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    const { nodes, existingConnectionIds, locale } = await request.json();

    if (!Array.isArray(nodes) || nodes.length < 2) {
      return NextResponse.json({ error: 'Need at least 2 nodes' }, { status: 400 });
    }

    const nodesSummary = nodes.map((n: { id: string; title: string; titleEn: string; year: number; city: string; category: string; emotionalTone: string }) => {
      const id = String(n.id ?? '').slice(0, 50);
      const year = Number(n.year) || 0;
      const title = String(n.title ?? '').slice(0, 60);
      const titleEn = String(n.titleEn ?? '').slice(0, 60);
      const city = String(n.city ?? '').slice(0, 50);
      const category = String(n.category ?? '').slice(0, 30);
      const tone = String(n.emotionalTone ?? '').slice(0, 20);
      return `[${id}] ${year} - ${title} (${titleEn}) @ ${city}, category: ${category}, tone: ${tone}`;
    }).join('\n');

    const existingNote = existingConnectionIds?.length
      ? `\nAlready connected pairs (do NOT re-suggest): ${existingConnectionIds.join(', ')}`
      : '';

    const model = getAIModel('fast');
    const result = await generateJSON({
      model,
      schema: connectionSuggestionSchema,
      system: SYSTEM_PROMPT,
      prompt: `Language: ${locale === 'en' ? 'English' : 'Chinese'}\n\nLife events:\n${nodesSummary}${existingNote}\n\nDiscover meaningful connections between these events.`,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('Discover connections failed:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
