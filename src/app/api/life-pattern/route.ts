import { NextRequest, NextResponse } from "next/server";
import { getAIModel } from "@/lib/ai/provider";
import { generateJSON } from "@/lib/ai/generateJSON";
import { getSessionUser } from "@/lib/auth/jwt";
import { z } from "zod";

const schema = z.object({
  pattern: z.string(),
  patternEn: z.string(),
  emoji: z.string(),
});

const VALID_CATEGORIES = [
  "personal",
  "historical_event",
  "pop_culture",
  "city_change",
  "education",
  "social",
  "technology",
];
const VALID_TONES = ["warm", "neutral", "cool", "exciting"];

function sanitizeEnum(
  val: unknown,
  allowed: string[],
  fallback: string,
): string {
  const s = String(val);
  return allowed.includes(s) ? s : fallback;
}

export async function POST(req: NextRequest) {
  if (process.env.NEXT_PUBLIC_FEATURE_AUTH_GATE === "true") {
    const session = await getSessionUser();
    if (!session)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const CURRENT_YEAR = new Date().getFullYear(); // I5 fix: per-request to avoid stale year across midnight
  const { nodes, birthYear, locale } = await req.json();

  if (!Array.isArray(nodes) || nodes.length < 5) {
    return NextResponse.json(
      { error: "Need at least 5 nodes" },
      { status: 400 },
    );
  }
  const by = Number(birthYear);
  if (!Number.isInteger(by) || by < 1900 || by >= CURRENT_YEAR) {
    return NextResponse.json({ error: "Invalid birthYear" }, { status: 400 });
  }

  const isZh = locale !== "en";
  const model = getAIModel("fast");

  type RawNode = {
    title: unknown;
    description: unknown;
    rawText: unknown;
    year: unknown;
    city: unknown;
    category: unknown;
    emotionalTone: unknown;
    importance: unknown;
  };
  const nodeSummary = (nodes as RawNode[])
    .sort((a, b) => Number(a.year) - Number(b.year))
    .slice(0, 80)
    .map(
      (n) =>
        `${Number(n.year)}: ${String(n.city).slice(0, 30)} — ${String(n.title ?? "").slice(0, 100)} — ${String(n.rawText ?? n.description ?? "").slice(0, 1600)} (${sanitizeEnum(n.category, VALID_CATEGORIES, "personal")}, ${sanitizeEnum(n.emotionalTone, VALID_TONES, "neutral")}, importance=${Math.min(10, Math.max(0, Number(n.importance)))})`,
    )
    .join("\n");

  const systemZh = `你是一位人生叙事分析师，用温暖而有洞察力的语气与用户说话。

从数据中找出一条真实存在、用户可能从未意识到的规律，然后用「你」来直接对用户说。

要求：
- 用叙事语气，不超过两句话
- 直接说感受或规律，不要统计数字（不要写"共X个"、不要括号里列举年份）
- 不给建议，只描述发现
- 举例：✅「你每次离开一座城市，往往都是在完成了一件重要的事之后——好像你天生知道何时该告别。」
- 反例：❌「共7个节点发生在武汉或温州，交替出现：武汉（1995,2003...）→ 温州（2020,2026）」

输出严格JSON：{"pattern":"...","patternEn":"...","emoji":"..."}`;

  const systemEn = `You are a life narrative analyst who speaks directly to the user with warmth and insight.

Find ONE real pattern in the data that the user likely hasn't noticed, then speak directly to them using "you".

Rules:
- Use narrative voice, max 2 sentences
- Describe the feeling or pattern — no statistics, no lists of years in parentheses, no counts like "X out of Y"
- No advice, only observation
- Good: "Every time you've left a city, you were already done with what you came to do — as if you always knew when it was time to go."
- Bad: "7 nodes occurred in two cities alternating: CityA (1995, 2003...) → CityB (2020)"

Output strict JSON: {"pattern":"...","patternEn":"...","emoji":"..."}`;

  const prompt = `Only use the supplied personal records. Present tentative interpretations, not diagnoses, predictions or certain causal conclusions. Do not invent details.\nBirth year: ${by}, Current year: ${CURRENT_YEAR}\n\nNodes:\n${nodeSummary}`;

  try {
    const result = await generateJSON({
      model,
      schema,
      system: isZh ? systemZh : systemEn,
      prompt,
    });
    return NextResponse.json(result);
  } catch (e) {
    console.error("[life-pattern]", e);
    return NextResponse.json({ error: "Generation failed" }, { status: 500 });
  }
}
