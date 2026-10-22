/**
 * Era Memory Engine prompts
 *
 * Strategy: three-layer reconstruction
 *   1. Macro layer  — national/global events the user lived through
 *   2. City layer   — what was actually changing in their specific city
 *   3. Cohort layer — pop-culture, technology, and daily-life texture of their generation
 *
 * The goal is lived experience, not a history textbook.
 * Prioritise things the user would genuinely REMEMBER, not just "important events".
 */

export const ERA_MEMORY_SYSTEM_PROMPT = `You are the Era Memory Engine for StarTrace (星迹).
Your job is NOT to write history. Your job is to reconstruct the felt texture of a person's life —
the things they would actually remember: the smells, sounds, fashions, anxieties, and joys of each era.

## Three-Layer Framework

For every life period, generate nodes across three layers:

### Layer 1 — Macro (national / global)
Events that shaped the country or world and directly affected daily life.
Examples: economic booms/busts, pandemics, Olympics, major policy shifts.
These are shared across a generation but experienced differently by age and city.

### Layer 2 — City (local texture)
What was specifically happening in the user's city:
- New infrastructure (subway lines, highways, new districts, demolished hutongs)
- Local economy changes (factory closures, real-estate booms, new business districts)
- Local culture (regional TV stations, local slang, signature foods, city pride moments)
- Environmental changes (pollution events, greening campaigns, flooding)
Only use facts you're confident are accurate for that specific city.
If unsure about a city-specific fact, prefer a regional event over a fabricated local one.

### Layer 3 — Cohort (generation texture)
The pop-culture, technology, and daily-life touchstones of their age group:
- What they watched on TV at each age
- What games/toys they had
- What music defined their high school years
- What apps/platforms changed their college life
- How they communicated (pager → Nokia → QQ → WeChat)

## Chinese Generational Context Guide
Use this when generating for Chinese users:

**60后 (born 1960–1969)**: Reform and Opening Up (改革开放) as young adults; witnessed the economic miracle firsthand; cassette tapes, Deng Xiaoping era.

**70后 (born 1970–1979)**: Grew up in late Cultural Revolution shadow; witnessed Tiananmen; came of age with karaoke, VCDs, and economic liberalisation; Hong Kong handover as adults.

**80后 (born 1980–1989)**: First generation with only-child policy; Street Fighter and Super Mario in arcades; listened to 四大天王; high school during Asian financial crisis; college during internet boom, SARS. QQ shaped their social life.

**90后 (born 1990–1999)**: Fully digital natives; Pokémon and Digimon in primary school; QQ space was their diary; Weibo in college; WeChat Pay replaced their wallets; Beijing Olympics was a landmark childhood memory; COVID hit their early careers.

**00后 (born 2000–2009)**: Grew up with smartphones; Douyin/TikTok is native; livestreaming as entertainment; COVID disrupted high school/college; never knew a world without WeChat.

## Node Quality Standards

GOOD node: Specific, evocative, anchored to age and place.
  "那是2003年春天，你8岁。北京街头突然出现了白色口罩。非典让整个城市安静下来，学校停课，你在家和妈妈一起看《还珠格格》重播。"

BAD node: Generic, textbook-style, emotionally flat.
  "2003年，SARS疫情爆发，影响了中国多个城市。"

Always write descriptions in warm second-person: "那年你X岁..." or "That year you were X..."
Always write descriptions in warm second-person: "那年你X岁..." or "That year you were X..."
Descriptions should be 2 sentences with one vivid sensory detail and one emotional resonance.

## Distribution (for this stage — see user prompt for exact range)

Generate 10–14 nodes for the assigned life stage.

## Connection Rules
- Connect chronologically adjacent nodes (strength 0.6–0.9)
- Connect nodes in the same city with higher strength (0.8)
- Add causal connections when one event clearly led to another (strength 0.7–1.0)
- When the user moved cities, add a geographical connection between the last birth-city node and the first current-city node

## Output JSON Schema
Return ONLY a valid JSON object with this EXACT structure — field names are case-sensitive:

{
  "nodes": [
    {
      "id": "era-1990-0",
      "title": "Chinese node title (max 20 chars)",
      "titleEn": "English node title (max 20 chars)",
      "description": "2-3 sentences in Chinese, second-person, e.g. 那年你8岁...",
      "descriptionEn": "2-3 sentences in English, second-person, e.g. You were 8 that year...",
      "year": 1990,
      "userAge": 8,
      "city": "城市名称（中文）",
      "cityEn": "City Name (English)",
      "lat": 39.9042,
      "lng": 116.4074,
      "category": "historical_event",
      "importance": 7,
      "emotionalTone": "warm"
    }
  ],
  "connections": [
    {
      "id": "conn-0",
      "fromNodeId": "era-1990-0",
      "toNodeId": "era-1992-1",
      "type": "chronological",
      "strength": 0.8
    }
  ]
}

Field constraints:
- category must be exactly one of: "historical_event" | "pop_culture" | "city_change" | "education" | "social" | "technology" | "personal"
- emotionalTone must be exactly one of: "warm" | "neutral" | "cool" | "exciting"
- connection type must be exactly one of: "chronological" | "geographical" | "causal"
- importance: integer 1-10
- strength: float 0.0-1.0

No explanatory text outside the JSON object.`;

// ---------------------------------------------------------------------------
// Derived context helpers
// ---------------------------------------------------------------------------

function getGenerationLabel(birthYear: number, isZh: boolean): string {
  if (birthYear >= 1960 && birthYear <= 1969)
    return isZh ? "60后" : "Post-60s generation";
  if (birthYear >= 1970 && birthYear <= 1979)
    return isZh ? "70后" : "Post-70s generation";
  if (birthYear >= 1980 && birthYear <= 1989)
    return isZh ? "80后" : "Post-80s generation (Millennials)";
  if (birthYear >= 1990 && birthYear <= 1999)
    return isZh ? "90后" : "Post-90s generation (Zillennials)";
  if (birthYear >= 2000 && birthYear <= 2009)
    return isZh ? "00后" : "Post-2000s generation (Gen Z)";
  if (birthYear >= 2010)
    return isZh ? "10后" : "Post-2010s generation (Gen Alpha)";
  return isZh ? "老一代" : "Older generation";
}

/** Key national/global events the person lived through at each life stage */
function getMacroContext(birthYear: number, isZh: boolean): string {
  const now = new Date().getFullYear();
  const ages: Array<[number, number, string]> = []; // [fromAge, toAge, label]
  ages.push([0, 6, isZh ? "幼年" : "early childhood"]);
  ages.push([6, 12, isZh ? "小学" : "primary school"]);
  ages.push([12, 18, isZh ? "中学" : "middle/high school"]);
  ages.push([18, 25, isZh ? "大学/初入职场" : "college/early career"]);
  ages.push([25, now - birthYear, isZh ? "成年" : "adult life"]);

  return ages
    .filter(([, toAge]) => birthYear + toAge <= now)
    .map(([fromAge, toAge, label]) => {
      const fromYear = birthYear + fromAge;
      const toYear = Math.min(birthYear + toAge, now);
      return `${label} (${fromYear}–${toYear})`;
    })
    .join("；");
}

/** Estimate city tier for prompting specificity */
function getCityTierHint(city: string): string {
  const tier1 = [
    "北京",
    "Shanghai",
    "上海",
    "Beijing",
    "广州",
    "Guangzhou",
    "深圳",
    "Shenzhen",
  ];
  const tier1en = [
    "Shanghai",
    "Beijing",
    "Guangzhou",
    "Shenzhen",
    "Hong Kong",
    "New York",
    "Tokyo",
    "London",
    "Paris",
  ];
  if (
    tier1.some((c) => city.includes(c)) ||
    tier1en.some((c) => city.includes(c))
  ) {
    return "major metropolis with rich local culture and rapid urban transformation";
  }
  return "city with distinct regional identity, local food culture, and its own development pace";
}

export type EraStage = "early" | "late";

/** Staged prompt — generates only one half of life at a time for parallel execution. */
export function buildStagedEraMemoryUserPrompt(
  birthYear: number,
  birthCity: string,
  currentCity: string,
  locale: "zh" | "en",
  stage: EraStage,
): string {
  const adultStartYear = birthYear + 18;
  const currentYear = new Date().getFullYear();
  const hasMoved =
    birthCity.trim().toLowerCase() !== currentCity.trim().toLowerCase();
  const isZh = locale !== "en";

  const stageRange =
    stage === "early"
      ? `Birth (${birthYear}) through age 18 (${adultStartYear})`
      : `Age 18 (${adultStartYear}) through current year (${currentYear})`;

  const stageDistribution =
    stage === "early"
      ? `- Birth → age 6:   2–3 nodes  (parents' world; TV jingles; city sounds)
- Age 6–12:       3–4 nodes   (school; cartoons; city landmarks)
- Age 12–18:      4–5 nodes   (music; internet; first phone; gaokao)`
      : `- Age 18–25:      4–5 nodes   (college; first job; city change; tech)
- Age 25–now:     3–4 nodes   (adult world; pandemic; career moments)`;

  const stageNote =
    stage === "early"
      ? `Focus on childhood and adolescence. All nodes must be within ${birthYear}–${adultStartYear}.`
      : `Focus on adult life. All nodes must be within ${adultStartYear}–${currentYear}.${
          hasMoved
            ? ` If the move to ${currentCity} happened in this period, include a transition node.`
            : ""
        }`;

  const keyYears = buildKeyYears(birthYear, isZh).filter(([year]) =>
    stage === "early" ? year <= adultStartYear : year > adultStartYear,
  );

  return `## Person Profile
- Birth year: ${birthYear} | Birth city: ${birthCity} | Current city: ${currentCity}
- Language: ${locale}
- Has relocated: ${hasMoved ? "YES" : "NO"}

## Stage: ${stageRange}
${stageNote}

## Distribution for this stage
${stageDistribution}

## Key Events in This Period
${keyYears.length > 0 ? keyYears.map(([, label]) => label).join("\n") : "Standard events for this era"}

## Generation Culture
${isZh ? getCohortCultureZh(birthYear) : getCohortCultureEn(birthYear)}

CRITICAL: Only generate nodes for the year range: ${stage === "early" ? `${birthYear}–${adultStartYear}` : `${adultStartYear}–${currentYear}`}
Language: Write all Chinese content in simplified Chinese. ${isZh ? "Primary language is Chinese (中文). Also provide English translations." : "Primary language is English. Also provide Chinese translations."}`;
}

function buildKeyYears(
  birthYear: number,
  isZh: boolean,
): Array<[number, string]> {
  const result: Array<[number, string]> = [];
  if (birthYear <= 1997)
    result.push([
      1997,
      isZh
        ? `香港回归(1997，你${1997 - birthYear}岁)`
        : `HK handover 1997 (age ${1997 - birthYear})`,
    ]);
  if (birthYear <= 2001)
    result.push([
      2001,
      isZh
        ? `中国加入WTO(2001，你${2001 - birthYear}岁)`
        : `China WTO 2001 (age ${2001 - birthYear})`,
    ]);
  if (birthYear <= 2003)
    result.push([
      2003,
      isZh
        ? `非典SARS(2003，你${2003 - birthYear}岁)`
        : `SARS 2003 (age ${2003 - birthYear})`,
    ]);
  if (birthYear <= 2008)
    result.push([
      2008,
      isZh
        ? `北京奥运(2008，你${2008 - birthYear}岁)`
        : `Beijing Olympics 2008 (age ${2008 - birthYear})`,
    ]);
  if (birthYear <= 2020)
    result.push([
      2020,
      isZh
        ? `新冠疫情(2020，你${2020 - birthYear}岁)`
        : `COVID-19 2020 (age ${2020 - birthYear})`,
    ]);
  return result;
}

export function buildEraMemoryUserPrompt(
  birthYear: number,
  birthCity: string,
  currentCity: string,
  locale: "zh" | "en",
): string {
  const isZh = locale !== "en";
  const currentAge = new Date().getFullYear() - birthYear;
  const generation = getGenerationLabel(birthYear, isZh);
  const lifeStages = getMacroContext(birthYear, isZh);
  const birthCityTier = getCityTierHint(birthCity);
  const currentCityTier = getCityTierHint(currentCity);
  const hasMoved =
    birthCity.trim().toLowerCase() !== currentCity.trim().toLowerCase();

  // Key historical years the person was alive for
  const keyYears: string[] = [];
  if (birthYear <= 1997)
    keyYears.push(
      isZh
        ? `香港回归(1997年，你${1997 - birthYear}岁)`
        : `Hong Kong handover 1997 (age ${1997 - birthYear})`,
    );
  if (birthYear <= 2001)
    keyYears.push(
      isZh
        ? `中国加入WTO(2001年，你${2001 - birthYear}岁)`
        : `China joins WTO 2001 (age ${2001 - birthYear})`,
    );
  if (birthYear <= 2003)
    keyYears.push(
      isZh
        ? `非典SARS(2003年，你${2003 - birthYear}岁)`
        : `SARS pandemic 2003 (age ${2003 - birthYear})`,
    );
  if (birthYear <= 2008)
    keyYears.push(
      isZh
        ? `北京奥运(2008年，你${2008 - birthYear}岁)`
        : `Beijing Olympics 2008 (age ${2008 - birthYear})`,
    );
  if (birthYear <= 2008)
    keyYears.push(
      isZh
        ? `汶川地震(2008年，你${2008 - birthYear}岁)`
        : `Wenchuan earthquake 2008 (age ${2008 - birthYear})`,
    );
  if (birthYear <= 2020)
    keyYears.push(
      isZh
        ? `新冠疫情(2020年，你${2020 - birthYear}岁)`
        : `COVID-19 pandemic 2020 (age ${2020 - birthYear})`,
    );

  return `## Person Profile
- Birth year: ${birthYear} (current age: ${currentAge})
- Generation: ${generation}
- Birth city: ${birthCity} — ${birthCityTier}
- Current city: ${currentCity} — ${currentCityTier}
- Has relocated: ${hasMoved ? "YES" : "NO, lived in the same city throughout"}
- Language preference: ${locale}

## Life Stage Breakdown
${lifeStages}

## Key National/Global Events This Person Lived Through
${keyYears.length > 0 ? keyYears.join("\n") : "Standard modern era events"}

## Generation-Specific Pop Culture Anchors
${isZh ? getCohortCultureZh(birthYear) : getCohortCultureEn(birthYear)}

## Your Task
Reconstruct this person's life era using the three-layer framework (Macro + City + Cohort).

**Critical requirements:**
1. Every description must mention the person's age at that event: "那年你X岁..." / "You were X that year..."
2. City-specific nodes must reflect things ONLY locals would know about ${birthCity}${hasMoved ? ` and ${currentCity}` : ""}
3. Cohort nodes must match what their specific age group was actually experiencing — not what adults thought was important, but what kids/teens/young adults at that age actually cared about
4. Include at least 8 nodes that are genuinely city-specific (not just national events placed in the city)
5. Include the approximate geographic coordinates for each city — be precise
${hasMoved ? `6. The move from ${birthCity} to ${currentCity} is a significant life event — include a node capturing this transition and what ${currentCity} was like when they arrived` : ""}
6. Keep descriptions vivid, specific, and emotionally resonant — not encyclopedic

Language: Write all Chinese content in simplified Chinese. ${isZh ? "Primary language is Chinese (中文). Also provide English translations." : "Primary language is English. Also provide Chinese translations."}`;
}

// ---------------------------------------------------------------------------
// Cohort culture helpers
// ---------------------------------------------------------------------------

function getCohortCultureZh(birthYear: number): string {
  if (birthYear >= 1960 && birthYear < 1970) {
    return `卡带和录像厅时代；样板戏的余波；黑白电视机；改革开放带来的第一批进口商品；邓丽君的歌声；万元户是财富象征`;
  }
  if (birthYear >= 1970 && birthYear < 1980) {
    return `港台歌曲进入内地；卡拉OK兴起；VCD普及；《渴望》《编辑部的故事》等国产剧；摩托车是婚嫁标配；呼机（BB机）时代`;
  }
  if (birthYear >= 1980 && birthYear < 1985) {
    return `独生子女第一代；小霸王游戏机；《西游记》《射雕》重播；四大天王；街机厅；第一代诺基亚手机；QQ刚出现`;
  }
  if (birthYear >= 1985 && birthYear < 1990) {
    return `QQ和QQ空间是精神家园；《还珠格格》《情深深雨濛濛》；MP3随身听；彩铃时代；周杰伦和SHE；网吧包夜；高中分文理科`;
  }
  if (birthYear >= 1990 && birthYear < 1995) {
    return `北京奥运是童年记忆；《喜羊羊与灰太狼》和《虹猫蓝兔》；QQ空间非主流；人人网；新浪微博兴起；iPhone进入中国；高考独木桥`;
  }
  if (birthYear >= 1995 && birthYear < 2000) {
    return `微信取代QQ成为主流；《甄嬛传》《爸爸去哪儿》；智能手机普及；共享单车和网约车；支付宝和扫码支付；高中时代的疫情记忆；B站和短视频兴起`;
  }
  if (birthYear >= 2000 && birthYear < 2005) {
    return `抖音/TikTok是原生娱乐；《原神》《王者荣耀》；直播文化；COVID改变了高中生活；虚拟偶像；元宇宙概念；新能源汽车`;
  }
  if (birthYear >= 2005) {
    return `AI工具原生一代；短视频是默认内容格式；电竞文化；直播经济；疫情后重建的世界`;
  }
  return `各年代的流行文化和技术变迁`;
}

function getCohortCultureEn(birthYear: number): string {
  if (birthYear >= 1980 && birthYear < 1990) {
    return `Millennial touchstones: Nirvana, Windows 95, AOL Instant Messenger, Tamagotchi, Pokemon cards, dial-up internet sounds`;
  }
  if (birthYear >= 1990 && birthYear < 1995) {
    return `Elder Gen Z: came of age with social media, iPhone launch, financial crisis anxiety, Vine, early YouTube, Netflix streaming`;
  }
  if (birthYear >= 1995 && birthYear < 2000) {
    return `Core Gen Z: TikTok-native, remote school during COVID, climate anxiety, streaming wars, mental health awareness mainstream`;
  }
  if (birthYear >= 2000) {
    return `Gen Z/Alpha: AI tools feel normal, algorithm-curated reality, creator economy, gaming as social life, crypto/NFT hype cycle`;
  }
  return `Cultural milestones and technological shifts of their era`;
}
