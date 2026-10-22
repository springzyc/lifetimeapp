import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateJSON } from "@/lib/ai/generateJSON";
import { getAIModel } from "@/lib/ai/provider";

// Simple in-memory IP rate limit: max 20 requests per IP per hour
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

export interface SeedCandidate {
  id: string;
  title: string;
  titleEn: string;
  year: number;
  userAge: number;
  emoji: string;
  description: string;
  descriptionEn: string;
  category:
    "era_moment" | "pop_culture" | "city_change" | "technology" | "social";
  lat: number;
  lng: number;
  city: string;
  cityEn: string;
}

const candidatesSchema = z.object({
  candidates: z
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
        category: z.enum([
          "era_moment",
          "pop_culture",
          "city_change",
          "technology",
          "social",
        ]),
        lat: z.number(),
        lng: z.number(),
        city: z.string(),
        cityEn: z.string(),
      }),
    )
    .min(8)
    .transform((arr) => arr.slice(0, 20)),
});

const SYSTEM_PROMPT = `你是星迹（StarTrace）的时代记忆引擎。

你的任务是：根据用户的出生年份和城市，生成一批他/她成长年代里可能亲历过、并在内心留下印记的时代文化节点。这些只是候选，用户会自己判断哪些真正影响过他/她。

## 好的候选节点

包括以下类型：
- 流行文化：那个年代家喻户晓的影视、音乐、游戏、综艺
- 科技变迁：改变日常生活的技术普及（手机、互联网、共享单车等）
- 城市印记：用户所在城市发生的标志性变化（地标建成、区域改造、城市扩张）
- 社会风潮：影响一代人观念的社会现象与文化热点
- 时代节点：改变生活方式、引发集体记忆的重要年份节点

## 注意事项

- 每个候选需要有具体年份
- 用户能切实感受到的，而非过于宏观抽象
- 不要重复相似内容
- 不包含用户5岁以前的事（太小记不清）
- 不超过 ${CURRENT_YEAR} 年

## 输出格式

返回 JSON，包含 "candidates" 数组，每项：
- id: "seed-{year}-{index}" 格式
- title: 简短中文标题（最多20字）
- titleEn: 简短英文标题（最多20字）
- year: 具体年份（数字）
- userAge: 用户当时的年龄
- emoji: 一个最能代表该节点的 emoji
- description: 1-2句中文描述，第二人称："那年你X岁，..."
- descriptionEn: 1-2句英文描述，第二人称："You were X that year..."
- category: "era_moment" | "pop_culture" | "city_change" | "technology" | "social" 之一
- lat/lng: 该事件发生地的大致坐标
- city: 城市中文名
- cityEn: 城市英文名

生成 12–18 个候选，覆盖童年、少年、青年、成年各阶段。
重要：只返回一个合法 JSON 对象，不要加 markdown 代码块。`;

function buildUserPrompt(
  birthYear: number,
  birthCity: string,
  currentCity: string,
  locale: string,
): string {
  const age = CURRENT_YEAR - birthYear;
  const hasMoved =
    birthCity.trim().toLowerCase() !== currentCity.trim().toLowerCase();
  const langNote =
    locale === "en"
      ? "（title/titleEn/description/descriptionEn 优先英文）"
      : "（title/description 优先中文）";
  return `用户信息：${birthYear}年出生，今年${age}岁，出生地${birthCity}${hasMoved ? `，现居${currentCity}` : ""}。${langNote}

请为这位用户生成 12–18 个时代记忆候选节点，覆盖以下阶段：
- 童年（5–12岁）
- 少年（12–18岁）
- 青年（18–25岁）
- 成年（25岁以上）

优先选取与${birthCity}${hasMoved ? `、${currentCity}` : ""}相关的文化节点。
只包含用户5岁及以上时发生的事（${birthYear + 5}年至${CURRENT_YEAR}年之间）。`;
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

    const { birthYear, birthCity, currentCity, locale } = await request.json();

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
      resolvedLocale,
    );

    const result = await generateJSON({
      model,
      schema: candidatesSchema,
      system: SYSTEM_PROMPT,
      prompt: userPrompt,
    });

    // Post-process: filter invalid years, add userAge
    const validCandidates = result.candidates
      .filter((c) => {
        const minYear = birthYear + 5;
        if (c.year < minYear || c.year > CURRENT_YEAR) return false;
        if (!Number.isFinite(c.lat) || !Number.isFinite(c.lng)) return false;
        return true;
      })
      .map((c, i) => ({
        ...c,
        id: `seed-${c.year}-${i}`,
        userAge: c.year - birthYear,
      }))
      .sort((a, b) => a.year - b.year);

    return NextResponse.json({ candidates: validCandidates });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("[era-seed-candidates] failed:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
