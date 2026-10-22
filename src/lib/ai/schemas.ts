import { z } from 'zod';

export const eraNodeSchema = z.object({
  id: z.string(),
  title: z.string(),
  titleEn: z.string(),
  description: z.string(),
  descriptionEn: z.string(),
  year: z.number(),
  userAge: z.number(),
  city: z.string(),
  cityEn: z.string(),
  lat: z.number(),
  lng: z.number(),
  category: z.enum([
    'historical_event',
    'pop_culture',
    'city_change',
    'education',
    'social',
    'technology',
    'personal',
  ]).catch('personal'),
  importance: z.number().min(1).max(10).catch(5),
  emotionalTone: z.enum(['warm', 'neutral', 'cool', 'exciting']).catch('neutral'),
});

export const connectionSchema = z.object({
  id: z.string(),
  fromNodeId: z.string(),
  toNodeId: z.string(),
  type: z.enum(['chronological', 'geographical', 'causal']).catch('chronological'),
  strength: z.number().min(0).max(1).catch(0.5),
});

export const eraMemoryResponseSchema = z.object({
  nodes: z.array(eraNodeSchema),
  connections: z.array(connectionSchema),
});

export const guidedOptionSchema = z.object({
  id: z.string().catch(() => crypto.randomUUID()),
  label: z.string().catch(''),
  labelEn: z.string().catch(''),
  value: z.string().catch(''),
  city: z.string().optional().catch(undefined),
  cityLat: z.number().optional().catch(undefined),
  cityLng: z.number().optional().catch(undefined),
});

export const guidedQuestionSchema = z.object({
  id: z.string().catch(() => crypto.randomUUID()),
  question: z.string().catch(''),
  questionEn: z.string().catch(''),
  options: z.array(guidedOptionSchema).catch([]),
  category: z.enum(['location', 'education', 'career', 'lifestyle']).catch('lifestyle'),
});

export const guidedQuestionsResponseSchema = z.object({
  questions: z.array(guidedQuestionSchema).catch([]),
});

// Knowledge Graph schemas
export const graphEntitySchema = z.object({
  id: z.string().catch(''),
  label: z.string().catch('').describe('实体名称（城市/人生阶段/核心主题）'),
  labelEn: z.string().catch(''),
  type: z.enum(['city', 'era', 'theme', 'emotion', 'milestone']).catch('theme'),
  weight: z.number().min(1).max(10).catch(5).describe('重要性权重'),
});

export const graphRelationSchema = z.object({
  fromId: z.string().catch(''),
  toId: z.string().catch(''),
  label: z.string().catch('').describe('关系描述（≤10字）'),
  strength: z.number().min(0.1).max(1).catch(0.5),
});

export const knowledgeGraphSchema = z.object({
  entities: z.array(graphEntitySchema).min(1).max(15).catch([]),
  relations: z.array(graphRelationSchema).min(0).max(20).catch([]),
  summary: z.string().catch('').describe('一句话概括这张人生知识图谱的核心主题（≤40字）'),
});

export type KnowledgeGraph = z.infer<typeof knowledgeGraphSchema>;

// Structured Report schemas
export const reportChapterSchema = z.object({
  title: z.string().catch('').describe('章节标题（≤15字）'),
  period: z.string().optional().catch(undefined).describe('时间段，如"1990-2005"'),
  content: z.string().catch('').describe('章节内容（150-300字）'),
});

export const structuredReportSchema = z.object({
  reportTitle: z.string().catch('我的人生传记').describe('报告标题（≤30字，如"一个80后的城市漫游记"）'),
  subtitle: z.string().catch('').describe('副标题（≤30字）'),
  opening: z.string().catch('').describe('引言（100-200字）'),
  chapters: z.array(reportChapterSchema).min(1).max(6).catch([]),
  conclusion: z.string().catch('').describe('结语（100-200字）'),
  lifeMotto: z.string().catch('').describe('专属座右铭（≤30字）'),
});

export type StructuredReport = z.infer<typeof structuredReportSchema>;

// Life Coach schemas
export const coachInsightSchema = z.object({
  type: z.enum(['pattern', 'warning', 'opportunity', 'strength']).catch('pattern'),
  title: z.string().catch('').describe('洞察标题（≤20字）'),
  content: z.string().catch('').describe('洞察内容（80-150字）'),
  actionable: z.string().optional().catch(undefined).describe('可操作建议（≤50字，可选）'),
});

export const lifeCoachSchema = z.object({
  insights: z.array(coachInsightSchema).min(1).max(6).catch([]),
  overallPattern: z.string().catch('').describe('总体人生模式概括（≤60字）'),
  coachingQuestion: z.string().catch('').describe('给用户的一个深刻反思问题（≤50字）'),
});

export type LifeCoach = z.infer<typeof lifeCoachSchema>;

// Life Report AI schema
export const lifeReportAISchema = z.object({
  openingLine: z.string().catch('').describe('一句令人动容的开场白，概括这段人生（≤40字）'),
  narrative: z.string().catch('').describe('2-3段温暖的人生叙事，串联主要城市和时代（300-500字）'),
  insights: z.array(z.string()).min(1).max(4).catch([]).describe('2-4个人生规律洞察，每条≤60字'),
  dominantEra: z.string().catch('').describe('对这个人影响最深的时代或阶段（≤20字）'),
});
export type LifeReportAI = z.infer<typeof lifeReportAISchema>;

// Life Insight Topic schemas (for the 12-topic insight toolbox)
export const insightSectionSchema = z.object({
  heading: z.string().catch(''),
  content: z.string().catch(''),
});

export const lifeInsightSchema = z.object({
  title: z.string().catch(''),
  sections: z.array(insightSectionSchema).min(1).catch([]),
  keyTakeaway: z.string().catch(''),
  reflectionQuestion: z.string().catch(''),
});

export type LifeInsight = z.infer<typeof lifeInsightSchema>;

// ── Chat memory extraction ──

export const chatMemorySchema = z.object({
  reply: z.string().catch(''),
  isComplete: z.boolean().catch(false),
  node: z.object({
    title: z.string().catch(''),
    titleEn: z.string().catch(''),
    description: z.string().catch(''),
    descriptionEn: z.string().catch(''),
    year: z.number().catch(2000),
    city: z.string().catch(''),
    cityEn: z.string().catch(''),
    lat: z.number().catch(35),
    lng: z.number().catch(105),
    category: z.enum(['historical_event', 'pop_culture', 'city_change', 'education', 'social', 'technology', 'personal']).catch('personal'),
    importance: z.number().min(1).max(10).catch(5),
    emotionalTone: z.enum(['warm', 'neutral', 'cool', 'exciting']).catch('neutral'),
  }).optional().catch(undefined),
});

// ── Connection suggestion ──

export const connectionSuggestionSchema = z.object({
  suggestions: z.array(z.object({
    fromNodeId: z.string().catch(''),
    toNodeId: z.string().catch(''),
    type: z.enum(['chronological', 'geographical', 'causal']).catch('causal'),
    strength: z.number().min(0).max(1).catch(0.5),
    reason: z.string().catch(''),
    reasonEn: z.string().catch(''),
  })).catch([]),
});
