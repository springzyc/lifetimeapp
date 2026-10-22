import { NextRequest, NextResponse } from 'next/server';
import { generateJSON } from '@/lib/ai/generateJSON';
import { z } from 'zod';
import { getAIModel } from '@/lib/ai/provider';
import { getSessionUser } from '@/lib/auth/jwt';

const branchNodeSchema = z.object({
  title: z.string().describe('Node title in Chinese (≤18 chars)'),
  titleEn: z.string().describe('Node title in English (≤18 chars)'),
  description: z.string().describe('2-3 sentence vivid description in Chinese'),
  descriptionEn: z.string().describe('2-3 sentence vivid description in English'),
  year: z.number().int().min(1900).max(2100),
  city: z.string(),
  cityEn: z.string(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  category: z.enum([
    'historical_event',
    'pop_culture',
    'city_change',
    'education',
    'social',
    'technology',
    'personal',
  ]),
  importance: z.number().int().min(1).max(10),
  emotionalTone: z.enum(['warm', 'neutral', 'cool', 'exciting']),
});

const simulateBranchResponseSchema = z.object({
  branchTitle: z.string().describe('Short branch label in Chinese (≤20 chars)'),
  branchTitleEn: z.string().describe('Short branch label in English (≤20 chars)'),
  nodes: z.array(branchNodeSchema).min(5).max(8),
});

export async function POST(request: NextRequest) {
  if (process.env.NEXT_PUBLIC_FEATURE_AUTH_GATE === 'true') {
    const session = await getSessionUser();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();

    const {
      branchType,
      hypothesis,
      birthYear,
      currentYear,
      anchorYear,
      anchorCity,
      anchorLat,
      anchorLng,
      userAge,
      existingLifeSummary,
      targetCity,
      locale,
    } = body;

    // Input validation
    if (!['parallel', 'future'].includes(branchType)) {
      return NextResponse.json({ error: 'Invalid branchType' }, { status: 400 });
    }
    if (!hypothesis || typeof hypothesis !== 'string' || hypothesis.length > 500) {
      return NextResponse.json({ error: 'Invalid hypothesis' }, { status: 400 });
    }
    if (typeof existingLifeSummary === 'string' && existingLifeSummary.length > 2000) {
      return NextResponse.json({ error: 'existingLifeSummary too long' }, { status: 400 });
    }
    if (!Number.isInteger(anchorYear) || anchorYear < 1900 || anchorYear > 2100) {
      return NextResponse.json({ error: 'Invalid anchorYear' }, { status: 400 });
    }
    if (!Number.isInteger(birthYear) || birthYear < 1900 || birthYear > 2010) {
      return NextResponse.json({ error: 'Invalid birthYear' }, { status: 400 });
    }
    if (!Number.isFinite(anchorLat) || anchorLat < -90 || anchorLat > 90) {
      return NextResponse.json({ error: 'Invalid anchorLat' }, { status: 400 });
    }
    if (!Number.isFinite(anchorLng) || anchorLng < -180 || anchorLng > 180) {
      return NextResponse.json({ error: 'Invalid anchorLng' }, { status: 400 });
    }

    const model = getAIModel('smart');
    const isZh = locale !== 'en';

    const jsonTemplate = `{
  "branchTitle": "分支标题（中文，≤20字）",
  "branchTitleEn": "Branch title (English, ≤20 chars)",
  "nodes": [
    {
      "title": "节点标题（中文，≤18字）",
      "titleEn": "Node title (English, ≤18 chars)",
      "description": "2-3句中文描述",
      "descriptionEn": "2-3 sentence English description",
      "year": 2024,
      "city": "城市名（中文）",
      "cityEn": "City name (English)",
      "lat": 39.9042,
      "lng": 116.4074,
      "category": "personal",
      "importance": 7,
      "emotionalTone": "warm"
    }
  ]
}
category must be one of: personal, education, city_change, social, technology, historical_event, pop_culture
emotionalTone must be one of: warm, neutral, cool, exciting
importance must be an integer 1-10
Use EXACT field names as shown above. Do not rename or add fields.`;

    const systemPrompt =
      branchType === 'parallel'
        ? `You are a thoughtful life narrative AI helping a user explore an alternate life path.
The user's real life so far: ${existingLifeSummary || 'not provided'}.
User context: born in ${birthYear}, currently ${currentYear}. Age at divergence point: ${userAge}.
Starting from ${anchorYear} in ${anchorCity} (lat ${anchorLat}, lng ${anchorLng}), the user asks: "${hypothesis}"

Generate 6-8 plausible life nodes showing how this alternate path unfolds from ${anchorYear} onward.
Rules:
- All node years must be >= ${anchorYear} and <= ${currentYear + 5}
- Nodes must be in strictly chronological order
- Use realistic, accurate lat/lng for each city
- Make the alternate life feel genuinely different yet psychologically coherent
- Show both gains and trade-offs — not a perfect fantasy

Output EXACTLY this JSON structure:
${jsonTemplate}`
        : `You are a thoughtful life narrative AI helping a user explore a possible future.
The user's life so far: ${existingLifeSummary || 'not provided'}.
User context: born in ${birthYear}, currently in ${anchorCity} (age ${userAge}, year ${anchorYear}).
${targetCity ? `They are considering moving to ${targetCity}.` : ''}
The user imagines: "${hypothesis}"

Generate 5-7 plausible future life nodes from ${anchorYear} onward, spanning 5-15 years.
Rules:
- All node years must be > ${anchorYear}
- Nodes must be in strictly chronological order
- Use realistic, accurate lat/lng for each city
- Make the future feel achievable yet surprising — grounded in reality, not fantasy
- Show realistic career, social, and geographical milestones

Output EXACTLY this JSON structure:
${jsonTemplate}`;

    const object = await generateJSON({
      model,
      schema: simulateBranchResponseSchema,
      system: systemPrompt,
      prompt: isZh
        ? `为这个假设生成人生推演节点。用中文为主要语言输出描述。`
        : `Generate life simulation nodes for this hypothesis. Use English as the primary language for descriptions.`,
    });

    // Post-validate: filter out-of-range years, sort, then ensure strictly increasing years
    const filteredNodes = object.nodes
      .filter((n) => n.year >= anchorYear)
      .sort((a, b) => a.year - b.year);

    // Ensure no two nodes share the same year (deduplicate by bumping duplicates by 1)
    for (let i = 1; i < filteredNodes.length; i++) {
      if (filteredNodes[i].year <= filteredNodes[i - 1].year) {
        filteredNodes[i] = { ...filteredNodes[i], year: filteredNodes[i - 1].year + 1 };
      }
    }

    const validated = { ...object, nodes: filteredNodes };

    if (validated.nodes.length < 3) {
      return NextResponse.json(
        { error: 'Simulation produced too few valid nodes' },
        { status: 422 }
      );
    }

    return NextResponse.json(validated);
  } catch (error) {
    console.error('Simulate branch failed:', error);
    return NextResponse.json({ error: 'Simulation failed' }, { status: 500 });
  }
}
