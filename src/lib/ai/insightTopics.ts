/**
 * 12 life insight topic definitions for LifeCoach panel.
 * Each topic generates a specialized AI analysis based on user's birth data + life nodes.
 */

export type InsightGroup = 'hot' | 'deep' | 'practical';

export interface InsightTopic {
  id: string;
  icon: string;           // Lucide icon name
  title: string;          // Chinese title
  titleEn: string;
  subtitle: string;       // Chinese one-liner
  subtitleEn: string;
  color: string;          // Accent color
  minNodes: number;       // Minimum nodes required (0 = birth data only)
  group: InsightGroup;    // For section grouping in the UI
  hot?: boolean;          // Show 🔥 badge
  promptZh: (ctx: PromptContext) => string;
  promptEn: (ctx: PromptContext) => string;
  systemZh: (ctx: PromptContext) => string;
  systemEn: (ctx: PromptContext) => string;
}

export const GROUP_LABELS: Record<InsightGroup, { zh: string; en: string }> = {
  hot:       { zh: '最受欢迎', en: 'Most Popular' },
  deep:      { zh: '深度洞察', en: 'Deep Insights' },
  practical: { zh: '实用指南', en: 'Practical Guides' },
};

export interface PromptContext {
  birthYear: number;
  birthCity: string;
  currentCity: string;
  currentYear: number;
  currentAge: number;
  nodeCount: number;
  citySequence: string;  // "YYYY: city(category, tone, 重要性N) → ..."
}

function buildBaseInfo(ctx: PromptContext, zh: boolean): string {
  if (zh) {
    return `用户信息：${ctx.birthYear}年生（${ctx.currentAge}岁），出生地${ctx.birthCity}，现居${ctx.currentCity}，共${ctx.nodeCount}个人生节点。`;
  }
  return `User: born ${ctx.birthYear} (age ${ctx.currentAge}), from ${ctx.birthCity}, now in ${ctx.currentCity}, ${ctx.nodeCount} life nodes.`;
}

export const INSIGHT_TOPICS: InsightTopic[] = [
  // ── Hot ─────────────────────────────────────────────────
  {
    id: 'future_letter',
    icon: 'Mail',
    title: '未来的信',
    titleEn: 'Letter from Future',
    subtitle: '20年后的你想对现在说什么？',
    subtitleEn: 'What does your future self want to tell you?',
    color: '#00B4D8',
    minNodes: 3,
    group: 'hot',
    hot: true,
    systemZh: (ctx) => `你是${ctx.currentYear + 20}年的「未来版本」的用户自己。${buildBaseInfo(ctx, true)}
请以第一人称写一封温暖但真实的信，像一个经历了更多人生的自己回望当下。信中要有具体的人生细节，不要空洞。
语气要私密、真挚，像写给最亲密的人。可以包含一些善意的"剧透"和警告。`,
    systemEn: (ctx) => `You are the "future version" of the user from the year ${ctx.currentYear + 20}. ${buildBaseInfo(ctx, false)}
Write a warm but honest first-person letter, looking back at the present from a life with more experience. Include specific life details. Be intimate and genuine. You may include gentle "spoilers" and warnings.`,
    promptZh: (ctx) => `人生轨迹：${ctx.citySequence}

请以20年后的我（${ctx.currentAge + 20}岁）的口吻，给现在的我写一封信：
- 回忆现在这个阶段在未来看来意味着什么
- 有哪些事现在觉得重要、未来觉得不重要
- 有哪些事现在忽略了、未来会后悔
- 最想叮嘱现在的自己的一件事
- 信的结尾要有力量感`,
    promptEn: (ctx) => `Life trajectory: ${ctx.citySequence}

Write a letter as my future self (age ${ctx.currentAge + 20}) to my current self:
- What this current phase looks like from the future
- Things that seem important now but won't matter later
- Things being overlooked now that will be regretted later
- The one thing you most want to tell your current self
- End the letter with something powerful`,
  },

  {
    id: 'watershed',
    icon: 'GitBranch',
    title: '人生分水岭',
    titleEn: 'Pivotal Moments',
    subtitle: '哪个决定彻底改变了你的人生？',
    subtitleEn: 'Which decision changed everything?',
    color: '#E040FB',
    minNodes: 5,
    group: 'hot',
    hot: true,
    systemZh: (ctx) => `你是一位人生叙事分析师，擅长从平凡事件中发现命运转折点。${buildBaseInfo(ctx, true)}
请像侦探一样审视人生轨迹，找出那些看似不起眼但实际改变一切的关键时刻。要有故事感和震撼力。`,
    systemEn: (ctx) => `You are a life narrative analyst who finds fate-changing moments in ordinary events. ${buildBaseInfo(ctx, false)}
Examine the life trajectory like a detective — find seemingly insignificant moments that actually changed everything. Be dramatic and compelling.`,
    promptZh: (ctx) => `人生轨迹：${ctx.citySequence}

请找出我人生中的分水岭时刻：
1. 最关键的一个决定——如果不做这个选择，人生会完全不同
2. 一个"看似小事、实则改命"的隐藏转折点
3. 如果在那个节点做出相反选择，现在的人生会怎样？（写一段平行宇宙的简短描述）
4. 下一个即将到来的分水岭可能是什么`,
    promptEn: (ctx) => `Life trajectory: ${ctx.citySequence}

Find the watershed moments in my life:
1. The single most critical decision — how life would be completely different without it
2. A "seemed small but actually life-changing" hidden turning point
3. If I had made the opposite choice at that moment, what would life look like now? (Brief parallel universe description)
4. What might be the next approaching watershed moment`,
  },

  {
    id: 'easter_eggs',
    icon: 'Sparkles',
    title: '人生彩蛋',
    titleEn: 'Life Easter Eggs',
    subtitle: '你没注意到的命运巧合',
    subtitleEn: 'Coincidences of fate you never noticed',
    color: '#FFD700',
    minNodes: 5,
    group: 'hot',
    hot: true,
    systemZh: (ctx) => `你是一位叙事心理学家和模式识别大师。${buildBaseInfo(ctx, true)}
请从人生轨迹中找出令人惊叹的巧合、隐藏的规律和意想不到的关联。要有"恍然大悟"的效果。`,
    systemEn: (ctx) => `You are a narrative psychologist and pattern recognition master. ${buildBaseInfo(ctx, false)}
Find stunning coincidences, hidden patterns, and unexpected connections in the life trajectory. Create "aha" moments.`,
    promptZh: (ctx) => `人生轨迹：${ctx.citySequence}

请找出我人生中隐藏的"彩蛋"：
1. 两个看似无关的人生事件之间惊人的隐藏关联
2. 反复出现的数字、时间间隔或模式（如每N年就发生转变）
3. 人生中一个"如果早知道就不会那么焦虑"的巧合
4. 一个关于我人生叙事的"彩蛋"——像电影里的伏笔一样，早期的某个事件已经暗示了后来的走向`,
    promptEn: (ctx) => `Life trajectory: ${ctx.citySequence}

Find hidden "easter eggs" in my life:
1. A stunning hidden connection between two seemingly unrelated events
2. Recurring numbers, time intervals, or patterns (e.g., major shifts every N years)
3. A coincidence that would have reduced anxiety if known earlier
4. A narrative "easter egg" — like movie foreshadowing, where an early event hinted at a later direction`,
  },

  {
    id: 'peer_compare',
    icon: 'Users',
    title: '同龄人对比',
    titleEn: 'Peer Comparison',
    subtitle: '你在同龄人中是什么位置？',
    subtitleEn: 'Where do you stand among your peers?',
    color: '#7C7CFF',
    minNodes: 5,
    group: 'hot',
    hot: true,
    systemZh: (ctx) => `你是一位社会学研究员，专精中国代际研究和同龄群体分析。${buildBaseInfo(ctx, true)}
请基于${ctx.birthYear}年前后出生人群的统计数据和社会学研究，客观分析用户在同龄人中的位置。不要讨好用户，要诚实。`,
    systemEn: (ctx) => `You are a sociologist specializing in generational research and peer cohort analysis. ${buildBaseInfo(ctx, false)}
Analyze the user's position among peers born around ${ctx.birthYear} based on statistical data and sociological research. Be honest, not flattering.`,
    promptZh: (ctx) => `人生轨迹：${ctx.citySequence}

请客观分析我在同龄人中的位置：
1. 与${ctx.birthYear}年前后出生的人比较，我的人生节奏是快是慢
2. 城市选择（${ctx.birthCity} → ${ctx.currentCity}）在同龄人中属于什么模式
3. 我走的是"主流路径"还是"非主流路径"？各占同龄人多少比例
4. 与同龄人相比，我最大的差异化优势是什么`,
    promptEn: (ctx) => `Life trajectory: ${ctx.citySequence}

Objectively analyze my position among peers:
1. Compared to people born around ${ctx.birthYear}, is my life pace faster or slower
2. What pattern does my city path (${ctx.birthCity} → ${ctx.currentCity}) represent among peers
3. Am I on a "mainstream" or "alternative" path? What percentage of peers take each
4. What is my biggest differentiating advantage compared to peers`,
  },

  // ── Deep ────────────────────────────────────────────────
  {
    id: 'childhood',
    icon: 'Baby',
    title: '童年背景解码',
    titleEn: 'Childhood Decoder',
    subtitle: '你的童年时代塑造了怎样的你？',
    subtitleEn: 'How did your era shape your childhood?',
    color: '#FF9F43',
    minNodes: 0,
    group: 'deep',
    systemZh: (ctx) => `你是一位代际心理学和文化分析专家。${buildBaseInfo(ctx, true)}
请结合${ctx.birthYear}年前后的全球事件、文化变迁和代际心理学，分析这一时期出生的人的童年经历。
要具体、有洞察力，避免泛泛而谈。每个小节要有标题。`,
    systemEn: (ctx) => `You are an expert in generational psychology and cultural analysis. ${buildBaseInfo(ctx, false)}
Analyze the childhood experiences of people born around ${ctx.birthYear}, combining global events, cultural shifts, and generational psychology.
Be specific and insightful. Each section needs a heading.`,
    promptZh: (ctx) => `人生轨迹：${ctx.citySequence || '暂无节点数据'}

请分析我（${ctx.birthYear}年出生在${ctx.birthCity}）的童年背景：
1. 那个时代的社会环境和文化氛围
2. 这代人共同的童年记忆和影响因素
3. 这些经历如何塑造了性格底色
4. 与上一代和下一代的童年有什么关键差异`,
    promptEn: (ctx) => `Life trajectory: ${ctx.citySequence || 'No node data yet'}

Analyze my childhood background (born ${ctx.birthYear} in ${ctx.birthCity}):
1. Social environment and cultural atmosphere of that era
2. Common childhood memories and influences for this generation
3. How these experiences shaped core personality traits
4. Key differences from previous and next generations`,
  },

  {
    id: 'personality',
    icon: 'Fingerprint',
    title: '人格演化图谱',
    titleEn: 'Personality Evolution',
    subtitle: '你的性格如何随时代演变？',
    subtitleEn: 'How has your personality evolved with the times?',
    color: '#C77DFF',
    minNodes: 3,
    group: 'deep',
    systemZh: (ctx) => `你是一位人格发展心理学家。${buildBaseInfo(ctx, true)}
请从人生轨迹出发，分析性格特征的演化过程。避免占星术等伪科学，只基于心理学和社会学。`,
    systemEn: (ctx) => `You are a personality development psychologist. ${buildBaseInfo(ctx, false)}
Analyze personality trait evolution based on life trajectory. Avoid astrology — use only psychology and sociology.`,
    promptZh: (ctx) => `人生轨迹：${ctx.citySequence}

请分析我的人格演化：
1. 不同人生阶段的核心性格变化
2. 哪些关键事件催化了性格转变
3. 与同龄人相比独特的思维方式
4. 当前阶段的人格优势和盲点`,
    promptEn: (ctx) => `Life trajectory: ${ctx.citySequence}

Analyze my personality evolution:
1. Core personality changes across life stages
2. Key events that catalyzed personality shifts
3. Unique mindset compared to peers
4. Current personality strengths and blind spots`,
  },

  {
    id: 'struggles',
    icon: 'Eye',
    title: '隐性斗争查找器',
    titleEn: 'Hidden Struggles',
    subtitle: '你不知道自己在对抗什么',
    subtitleEn: 'What you don\'t know you\'re fighting against',
    color: '#FBBF24',
    minNodes: 3,
    group: 'deep',
    systemZh: (ctx) => `你是一位深度心理分析师，专精代际创伤和潜意识模式研究。${buildBaseInfo(ctx, true)}
请温和但直接地指出盲点，并提供实用的克服策略。`,
    systemEn: (ctx) => `You are a depth psychologist specializing in generational patterns and unconscious behaviors. ${buildBaseInfo(ctx, false)}
Point out blind spots gently but directly, and provide practical strategies to overcome them.`,
    promptZh: (ctx) => `人生轨迹：${ctx.citySequence}

请分析我这代人的隐性斗争：
1. 代际经历造成的 2-3 个核心盲点
2. 这些盲点如何在日常生活中无形显现
3. 最容易被忽视的内在冲突是什么
4. 如何将每个盲点转化为优势的具体策略`,
    promptEn: (ctx) => `Life trajectory: ${ctx.citySequence}

Analyze hidden struggles for my generation:
1. 2-3 core blind spots created by generational experiences
2. How these blind spots manifest invisibly in daily life
3. The most easily overlooked internal conflicts
4. Specific strategies to transform each blind spot into a strength`,
  },

  {
    id: 'era_dna',
    icon: 'Dna',
    title: '时代印记 DNA',
    titleEn: 'Era DNA',
    subtitle: '哪个时代在你身上刻下最深的烙印？',
    subtitleEn: 'Which era left the deepest mark on you?',
    color: '#FF7EB3',
    minNodes: 5,
    group: 'deep',
    systemZh: (ctx) => `你是一位文化人类学家和代际记忆研究专家。${buildBaseInfo(ctx, true)}
请深入分析不同时代在用户身上留下的文化印记，找出塑造其核心价值观的关键时期。`,
    systemEn: (ctx) => `You are a cultural anthropologist and generational memory researcher. ${buildBaseInfo(ctx, false)}
Deeply analyze the cultural imprints of different eras on the user. Find the key period that shaped core values.`,
    promptZh: (ctx) => `人生轨迹：${ctx.citySequence}

请分析时代在我身上留下的DNA印记：
1. 对我影响最深的一个时代/阶段是什么？为什么？
2. 那个时代给我植入了哪些"出厂设置"（默认信念和行为模式）
3. 这些"出厂设置"中哪些是优势、哪些已经过时需要升级
4. 我身上有哪些"跨时代"的罕见特质——既不像上一代也不像下一代`,
    promptEn: (ctx) => `Life trajectory: ${ctx.citySequence}

Analyze the era DNA imprinted on me:
1. Which era/phase had the deepest impact on me? Why?
2. What "factory settings" (default beliefs and behaviors) did that era install
3. Which of these "factory settings" are strengths vs. outdated and needing an upgrade
4. What "cross-generational" rare traits do I have — unlike either previous or next generation`,
  },

  // ── Practical ───────────────────────────────────────────
  {
    id: 'career',
    icon: 'Compass',
    title: '职业指南针',
    titleEn: 'Career Compass',
    subtitle: '你的时代基因适合什么赛道？',
    subtitleEn: 'Which career paths align with your generational DNA?',
    color: '#48CAE4',
    minNodes: 0,
    group: 'practical',
    systemZh: (ctx) => `你是一位职业发展策略师和行业分析师。${buildBaseInfo(ctx, true)}
请基于出生年代的经济周期、技术发展和文化趋势，给出具体可执行的职业建议。`,
    systemEn: (ctx) => `You are a career strategist and industry analyst. ${buildBaseInfo(ctx, false)}
Provide specific, actionable career advice based on the economic cycles, tech developments, and cultural trends of their birth era.`,
    promptZh: (ctx) => `人生轨迹：${ctx.citySequence || '暂无节点数据'}

请为我（${ctx.birthYear}年生，现居${ctx.currentCity}）推荐：
1. 最契合这代人优势的 3-4 个职业方向
2. 每个方向为什么适合我们这代人
3. 需要警惕的职业陷阱
4. 未来 5 年的关键机会窗口`,
    promptEn: (ctx) => `Life trajectory: ${ctx.citySequence || 'No node data yet'}

Recommend for me (born ${ctx.birthYear}, living in ${ctx.currentCity}):
1. 3-4 career paths that leverage our generational strengths
2. Why each path suits our generation
3. Career traps to watch out for
4. Key opportunity windows in the next 5 years`,
  },

  {
    id: 'money',
    icon: 'Banknote',
    title: '金钱思维矩阵',
    titleEn: 'Money Mindset',
    subtitle: '你与金钱的隐藏关系',
    subtitleEn: 'Your hidden relationship with money',
    color: '#4ADE80',
    minNodes: 0,
    group: 'practical',
    systemZh: (ctx) => `你是一位行为金融学家和代际财富研究专家。${buildBaseInfo(ctx, true)}
请基于经济周期和代际心理分析金钱观念，给出有针对性的建议。`,
    systemEn: (ctx) => `You are a behavioral finance expert and generational wealth researcher. ${buildBaseInfo(ctx, false)}
Analyze money mindsets based on economic cycles and generational psychology. Give targeted advice.`,
    promptZh: (ctx) => `人生轨迹：${ctx.citySequence || '暂无节点数据'}

请分析我（${ctx.birthYear}年生）的金钱思维：
1. 这代人对金钱、风险和储蓄的典型态度
2. 影响财务决策的潜在心理模式
3. 常见的财务盲点和认知偏差
4. 适合这代人的长期财富策略`,
    promptEn: (ctx) => `Life trajectory: ${ctx.citySequence || 'No node data yet'}

Analyze my money mindset (born ${ctx.birthYear}):
1. Typical attitudes toward money, risk, and savings for this generation
2. Underlying psychological patterns affecting financial decisions
3. Common financial blind spots and cognitive biases
4. Long-term wealth strategies suited for this generation`,
  },

  {
    id: 'relationship',
    icon: 'Heart',
    title: '关系模式扫描',
    titleEn: 'Relationship Patterns',
    subtitle: '你的依恋模式和沟通密码',
    subtitleEn: 'Your attachment style and communication code',
    color: '#FF6B6B',
    minNodes: 3,
    group: 'practical',
    systemZh: (ctx) => `你是一位关系心理学家和依恋理论专家。${buildBaseInfo(ctx, true)}
请基于实证心理学分析恋爱和社交模式，完全避免占星术。`,
    systemEn: (ctx) => `You are a relationship psychologist and attachment theory expert. ${buildBaseInfo(ctx, false)}
Analyze relationship and social patterns based on evidence-based psychology. Completely avoid astrology.`,
    promptZh: (ctx) => `人生轨迹：${ctx.citySequence}

请分析我这代人的关系模式：
1. 典型的依恋风格和沟通方式
2. 恋爱中常见的行为模式和痛点
3. 冲突应对方式的优劣势
4. 具体可操作的关系提升建议`,
    promptEn: (ctx) => `Life trajectory: ${ctx.citySequence}

Analyze relationship patterns for my generation:
1. Typical attachment styles and communication methods
2. Common behavioral patterns and pain points in relationships
3. Conflict resolution strengths and weaknesses
4. Specific actionable relationship improvement advice`,
  },

  {
    id: 'roadmap',
    icon: 'Map',
    title: '人生路线图',
    titleEn: 'Life Roadmap',
    subtitle: '你的下一个十年地图',
    subtitleEn: 'Your next decade mapped out',
    color: '#06D6A0',
    minNodes: 3,
    group: 'practical',
    systemZh: (ctx) => `你是一位人生规划大师和发展心理学家。${buildBaseInfo(ctx, true)}
请基于已有轨迹预测未来阶段的关键机遇和挑战。`,
    systemEn: (ctx) => `You are a life planning master and developmental psychologist. ${buildBaseInfo(ctx, false)}
Predict key opportunities and challenges for future stages based on the existing trajectory.`,
    promptZh: (ctx) => `人生轨迹：${ctx.citySequence}

请为我（${ctx.currentAge}岁）制定人生路线图：
1. 当前阶段（${ctx.currentAge}-${ctx.currentAge + 5}岁）的核心任务和优先级
2. 下一阶段（${ctx.currentAge + 5}-${ctx.currentAge + 10}岁）的关键机遇
3. 需要提前准备的 2-3 个重要决策
4. 这个年龄段最容易后悔的事情`,
    promptEn: (ctx) => `Life trajectory: ${ctx.citySequence}

Create a life roadmap for me (age ${ctx.currentAge}):
1. Core tasks and priorities for current phase (${ctx.currentAge}-${ctx.currentAge + 5})
2. Key opportunities in next phase (${ctx.currentAge + 5}-${ctx.currentAge + 10})
3. 2-3 important decisions to prepare for
4. Most commonly regretted things at this age`,
  },
];

/** Find a topic by ID */
export function getTopicById(id: string): InsightTopic | undefined {
  return INSIGHT_TOPICS.find((t) => t.id === id);
}
