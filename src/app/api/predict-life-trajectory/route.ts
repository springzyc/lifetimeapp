import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateJSON } from "@/lib/ai/generateJSON";
import { getAIModel } from "@/lib/ai/provider";

const ipHits = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 20;
const WINDOW_MS = 60 * 60 * 1000;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || now > entry.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  if (entry.count >= RATE_LIMIT) return true;
  entry.count += 1;
  return false;
}

const CURRENT_YEAR = new Date().getFullYear();

// Personal-life predictions only — distinct from era-seed (which surfaces cultural moments).
// Each candidate is a likely personal milestone the user can confirm/edit/skip.
export interface PredictedNode {
  id: string;
  title: string;
  titleEn: string;
  year: number;
  userAge: number;
  emoji: string;
  description: string;
  descriptionEn: string;
  category: "education" | "city_change" | "personal" | "social";
  lat: number;
  lng: number;
  city: string;
  cityEn: string;
  /** AI-inferred — user must confirm before this becomes a real node */
  confidence: "high" | "medium" | "low";
}

const predictionSchema = z.object({
  predictions: z
    .array(
      z.object({
        id: z.string(),
        title: z.string().transform((s) => s.slice(0, 30)),
        titleEn: z.string().transform((s) => s.slice(0, 30)),
        year: z.number().int(),
        userAge: z.number().int(),
        emoji: z.string(),
        description: z.string(),
        descriptionEn: z.string(),
        category: z.enum(["education", "city_change", "personal", "social"]),
        lat: z.number(),
        lng: z.number(),
        city: z.string(),
        cityEn: z.string(),
        confidence: z.enum(["high", "medium", "low"]),
      }),
    )
    .min(6)
    .transform((arr) => arr.slice(0, 18)),
});

const SYSTEM_PROMPT = `你是星迹（StarTrace）的人生轨迹推测引擎。

任务：根据用户基础信息（出生年/出生地/现居地/可选职业），推测他/她人生中**最可能发生**的个人里程碑节点。用户会逐张确认/修正/跳过——你的输出只是候选，不是结论。

## 你应该推测的节点类型

1. **教育路径**（最可推测）
   - 6 岁：上小学（${"${birthCity}"}附近）
   - 12 岁：上初中
   - 15 岁：中考 / 升高中
   - 18 岁：高考 / 考大学
   - 22 岁：大学毕业
   - 25 岁：可能读研 / 出国进修

2. **城市迁移**（如果 birthCity ≠ currentCity）
   - 推测一个最可能的迁移年（通常对应 18 岁高考、22 岁工作、25-28 岁定居）

3. **职业里程碑**（已知职业时）
   - 22-25 岁：第一份工作
   - 28-32 岁：可能的职业转折 / 跳槽 / 晋升
   - 30+ 岁：行业稳定期

4. **人生大事**（合理猜测）
   - 25-32 岁：可能的成家年（结婚/同居）
   - 28-35 岁：可能的为人父母节点（如果有迹象）

## 重要规则

- **绝对不能编造细节**：标题保持模糊（"上大学"而非"考入清华"）
- 每条用第二人称（"那一年你..."）
- 节点年份不能超过 ${CURRENT_YEAR}
- 不能早于用户 5 岁（${"${birthYear + 5}"}）
- confidence 字段：
  - high：基于年龄强相关（上学、毕业、可能的高考年）
  - medium：合理推测（迁移、初次就业）
  - low：开放猜测（结婚、生子等）
- 不重复 era-seed 已覆盖的集体记忆类节点
- 12-15 个候选，覆盖童年到成年

## 输出格式

返回 JSON，包含 "predictions" 数组。每项：
- id: "pred-{year}-{index}"
- title / titleEn: 简短标题（最多 25 字）
- year: 推测年份
- userAge: 该年龄
- emoji: 代表 emoji
- description / descriptionEn: 1-2 句第二人称描述
- category: "education" | "city_change" | "personal" | "social"
- lat / lng / city / cityEn: 该事件最可能发生的城市
- confidence: "high" | "medium" | "low"

只返回一个合法 JSON 对象，不要 markdown 代码块。`;

function buildUserPrompt(
  birthYear: number,
  birthCity: string,
  currentCity: string,
  occupation: string | null,
  locale: string,
): string {
  const age = CURRENT_YEAR - birthYear;
  const hasMoved =
    birthCity.trim().toLowerCase() !== currentCity.trim().toLowerCase();
  const langNote =
    locale === "en"
      ? "（输出优先英文：title/titleEn 都给，但 description 偏英文表达）"
      : "（输出优先中文：title/description 偏中文表达）";

  const occHint =
    occupation && occupation.trim() ? `\n职业线索：${occupation}` : "";

  return `用户基础信息：
- 出生年份：${birthYear}
- 当前年龄：${age}
- 出生地：${birthCity}
- 现居地：${currentCity}${hasMoved ? `（曾迁移）` : `（未迁移过）`}${occHint}

${langNote}

请生成 12-15 个个人轨迹候选节点：
- 优先教育路径（${birthYear + 6} 年起每个学龄阶段）
- 如果迁移过（${hasMoved ? "是" : "否"}），加 1-2 个迁移节点
- 加 2-3 个职业 / 人生大事节点（基于当前年龄）
- 节点要符合该出生年代的普遍生活轨迹（${birthYear}年代生人的普遍人生路径）

记住：所有推测都要标 confidence，让用户能识别确定性。`;
}

export async function POST(request: NextRequest) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
      request.headers.get("x-real-ip") ??
      "unknown";
    if (isRateLimited(ip)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = (await request.json()) as {
      birthYear?: number;
      birthCity?: string;
      currentCity?: string;
      occupation?: string;
      locale?: string;
    };

    const { birthYear, birthCity, currentCity, occupation, locale } = body;

    if (!birthYear || !birthCity || !currentCity) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }
    if (!Number.isInteger(birthYear) || birthYear < 1940 || birthYear > 2015) {
      return NextResponse.json({ error: "Invalid birthYear" }, { status: 400 });
    }
    if (typeof birthCity !== "string" || birthCity.length > 100) {
      return NextResponse.json({ error: "Invalid birthCity" }, { status: 400 });
    }
    if (typeof currentCity !== "string" || currentCity.length > 100) {
      return NextResponse.json(
        { error: "Invalid currentCity" },
        { status: 400 },
      );
    }

    const resolvedLocale = locale === "en" ? "en" : "zh";
    const model = getAIModel("fast");
    const userPrompt = buildUserPrompt(
      birthYear,
      birthCity,
      currentCity,
      typeof occupation === "string" ? occupation : null,
      resolvedLocale,
    );

    const result = await generateJSON({
      model,
      schema: predictionSchema,
      system: SYSTEM_PROMPT,
      prompt: userPrompt,
    });

    const minYear = birthYear + 5;
    const validPredictions = result.predictions
      .filter((p) => {
        if (p.year < minYear || p.year > CURRENT_YEAR) return false;
        if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return false;
        return true;
      })
      .map((p, i) => ({
        ...p,
        id: `pred-${p.year}-${i}`,
        userAge: p.year - birthYear,
      }))
      .sort((a, b) => a.year - b.year);

    return NextResponse.json({ predictions: validPredictions });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("[predict-life-trajectory] failed:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
