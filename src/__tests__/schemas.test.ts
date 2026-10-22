import { describe, it, expect } from 'vitest';
import {
  structuredReportSchema,
  knowledgeGraphSchema,
  lifeCoachSchema,
  lifeReportAISchema,
  reportChapterSchema,
  coachInsightSchema,
  graphEntitySchema,
  graphRelationSchema,
} from '@/lib/ai/schemas';

describe('reportChapterSchema', () => {
  it('parses valid chapter', () => {
    const result = reportChapterSchema.safeParse({
      title: '第一章',
      period: '1990-2000',
      content: '这是一段内容',
    });
    expect(result.success).toBe(true);
  });

  it('falls back on missing content field', () => {
    const result = reportChapterSchema.safeParse({ title: '章节' });
    expect(result.success).toBe(true);
    expect(result.data?.content).toBe('');
  });

  it('falls back on wrong content type', () => {
    const result = reportChapterSchema.safeParse({ title: '章节', content: 123 });
    expect(result.success).toBe(true);
    expect(result.data?.content).toBe('');
  });
});

describe('structuredReportSchema', () => {
  it('parses valid report', () => {
    const result = structuredReportSchema.safeParse({
      reportTitle: '测试报告',
      subtitle: '副标题',
      opening: '引言',
      chapters: [{ title: '章', content: '内容' }],
      conclusion: '结语',
      lifeMotto: '座右铭',
    });
    expect(result.success).toBe(true);
    expect(result.data?.chapters).toHaveLength(1);
  });

  it('falls back to defaults on empty input', () => {
    const result = structuredReportSchema.safeParse({});
    expect(result.success).toBe(true);
    expect(result.data?.reportTitle).toBe('我的人生传记');
    expect(result.data?.chapters).toEqual([]);
  });

  it('catches invalid chapters array', () => {
    const result = structuredReportSchema.safeParse({
      reportTitle: '报告',
      chapters: 'not-an-array',
    });
    expect(result.success).toBe(true);
    expect(result.data?.chapters).toEqual([]);
  });
});

describe('knowledgeGraphSchema', () => {
  it('parses valid graph', () => {
    const result = knowledgeGraphSchema.safeParse({
      entities: [{ id: '1', label: '北京', labelEn: 'Beijing', type: 'city', weight: 8 }],
      relations: [{ fromId: '1', toId: '2', label: '迁移', strength: 0.7 }],
      summary: '一段旅程',
    });
    expect(result.success).toBe(true);
  });

  it('falls back on empty entities', () => {
    const result = knowledgeGraphSchema.safeParse({});
    expect(result.success).toBe(true);
    expect(result.data?.entities).toEqual([]);
  });
});

describe('graphEntitySchema', () => {
  it('catches invalid type enum', () => {
    const result = graphEntitySchema.safeParse({
      id: '1', label: '测试', labelEn: 'test', type: 'invalid', weight: 5,
    });
    expect(result.success).toBe(true);
    expect(result.data?.type).toBe('theme');
  });

  it('catches out-of-range weight', () => {
    const result = graphEntitySchema.safeParse({
      id: '1', label: '测试', labelEn: 'test', type: 'city', weight: 99,
    });
    expect(result.success).toBe(true);
    expect(result.data?.weight).toBe(5);
  });
});

describe('coachInsightSchema', () => {
  it('catches invalid type enum', () => {
    const result = coachInsightSchema.safeParse({
      type: 'unknown', title: '测试', content: '内容',
    });
    expect(result.success).toBe(true);
    expect(result.data?.type).toBe('pattern');
  });
});

describe('lifeCoachSchema', () => {
  it('parses valid coach response', () => {
    const result = lifeCoachSchema.safeParse({
      insights: [{ type: 'pattern', title: '规律', content: '你一直在漂泊' }],
      overallPattern: '漂泊者',
      coachingQuestion: '你想安定吗？',
    });
    expect(result.success).toBe(true);
  });

  it('falls back on empty input', () => {
    const result = lifeCoachSchema.safeParse({});
    expect(result.success).toBe(true);
    expect(result.data?.insights).toEqual([]);
    expect(result.data?.overallPattern).toBe('');
  });
});

describe('lifeReportAISchema', () => {
  it('parses valid report', () => {
    const result = lifeReportAISchema.safeParse({
      openingLine: '开头',
      narrative: '叙事',
      insights: ['洞察1'],
      dominantEra: '90年代',
    });
    expect(result.success).toBe(true);
  });

  it('falls back on missing fields', () => {
    const result = lifeReportAISchema.safeParse({});
    expect(result.success).toBe(true);
    expect(result.data?.narrative).toBe('');
    expect(result.data?.insights).toEqual([]);
  });
});

describe('graphRelationSchema', () => {
  it('catches invalid strength', () => {
    const result = graphRelationSchema.safeParse({
      fromId: '1', toId: '2', label: '关系', strength: -5,
    });
    expect(result.success).toBe(true);
    expect(result.data?.strength).toBe(0.5);
  });
});
