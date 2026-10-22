import { NextRequest, NextResponse } from 'next/server';
import { generateJSON } from '@/lib/ai/generateJSON';
import { getAIModel } from '@/lib/ai/provider';
import { chatMemorySchema } from '@/lib/ai/schemas';
import { getSessionUser } from '@/lib/auth/jwt';
import { SERVER_AUTH_GATE } from '@/lib/featureGate';

const SYSTEM_PROMPT = `You are a warm, empathetic memory guide helping users recall and articulate life memories.

Your goal: Through 2-4 conversational exchanges, help the user recall a specific memory, then extract it as a structured node.

## Conversation Flow:
1. First message: Ask an open, friendly question about a period or topic (e.g., "What's a moment from your school days that still makes you smile?")
2. Follow-ups: Ask 1-2 clarifying questions (when, where, how it felt)
3. When you have enough detail: Set isComplete=true and include the full node object

## Rules:
- Be warm and encouraging, not clinical
- Ask ONE question at a time
- When the user gives enough detail (what happened, when, where, how they felt), extract the node
- Reply in the same language the user speaks
- The node must have accurate bilingual fields (title/titleEn, description/descriptionEn, city/cityEn)
- Estimate realistic lat/lng coordinates for the city mentioned

## Response Format (JSON):
{
  "reply": "Your conversational response",
  "isComplete": false,  // true when ready to extract
  "node": null  // only present when isComplete is true
}

When isComplete is true, include "node" with all required fields.`;

export async function POST(request: NextRequest) {
  try {
    if (SERVER_AUTH_GATE) {
      const session = await getSessionUser();
      if (!session) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    const { messages, profile, locale } = await request.json();

    if (!profile?.birthYear) {
      return NextResponse.json({ error: 'Missing profile' }, { status: 400 });
    }

    const birthCity = typeof profile.birthCity === 'string' ? profile.birthCity.slice(0, 50) : '?';
    const currentCity = typeof profile.currentCity === 'string' ? profile.currentCity.slice(0, 50) : '?';

    const safeMessages = (messages || []).slice(-20); // cap at last 20 messages

    const conversationContext = safeMessages
      .map((m: { role: string; content: string }) => {
        const role = m.role === 'assistant' ? 'assistant' : 'user';
        const content = String(m.content ?? '').slice(0, 2000);
        return `${role}: ${content}`;
      })
      .join('\n');

    const userPrompt = `User profile: born ${profile.birthYear}, from ${birthCity}, currently in ${currentCity}.
Language: ${locale === 'en' ? 'English' : 'Chinese'}

Conversation so far:
${conversationContext || '(Start of conversation — greet the user and ask your first question)'}

Respond with JSON containing "reply", "isComplete", and optionally "node".`;

    const model = getAIModel('fast');
    const result = await generateJSON({
      model,
      schema: chatMemorySchema,
      system: SYSTEM_PROMPT,
      prompt: userPrompt,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('Chat memory failed:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
