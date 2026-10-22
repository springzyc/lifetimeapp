import { NextRequest, NextResponse } from 'next/server';
import { generateJSON } from '@/lib/ai/generateJSON';
import { getAIModel } from '@/lib/ai/provider';
import { guidedQuestionsResponseSchema } from '@/lib/ai/schemas';
import {
  GUIDED_QUESTIONS_SYSTEM_PROMPT,
  buildGuidedQuestionsUserPrompt,
} from '@/lib/ai/prompts/guided-questions';

export async function POST(request: NextRequest) {
  try {
    const { profile, existingAnswers, locale } = await request.json();

    if (!profile?.birthYear || !profile?.birthCity) {
      return NextResponse.json(
        { error: 'Missing profile data' },
        { status: 400 }
      );
    }

    const model = getAIModel('fast');
    const userPrompt = buildGuidedQuestionsUserPrompt(
      profile.birthYear,
      profile.birthCity,
      profile.currentCity,
      existingAnswers || {},
      locale || 'zh'
    );

    const object = await generateJSON({
      model,
      schema: guidedQuestionsResponseSchema,
      system: GUIDED_QUESTIONS_SYSTEM_PROMPT,
      prompt: userPrompt,
    });

    return NextResponse.json(object);
  } catch (error) {
    console.error('Guided questions generation failed:', error);
    return NextResponse.json(
      { error: 'Failed to generate questions' },
      { status: 500 }
    );
  }
}
