# Phase 3 AI Features Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 实现 LifeMap 的六个深度 AI 功能：AI 报告叙事、照片显示、命运交集点、人生知识图谱、AI 结构化报告（PDF）、AI 人生教练。

**Architecture:** Next.js API Routes + generateJSON（统一 AI 调用模式）+ Zustand 状态管理 + SVG/React 可视化。命运交集点使用 Prisma 新增 `IntersectionInvite` 表实现邀请码机制。PDF 导出使用浏览器原生 `window.print()` + 打印专用 CSS（零依赖）。

**Tech Stack:** 现有栈（Next.js 15, TypeScript, Zustand, Prisma, `generateJSON`, `z` (zod)）；无需新增依赖。

---

## 已实现状态说明

- **照片上传 + AI 分析**：AddMemoryPanel 已有文字/照片两个 Tab，API `/api/add-memory` 已支持 `imageBase64` 多模态分析。**Gap**：分析结果未保存 `imageUrl`，NodeDetailCard 不显示照片。Task 2 修复此 gap。
- **其余 5 个功能**：全部未实现，需从零创建。

---

## Task 1: LifeReportPanel AI 叙事

**Files:**
- Modify: `src/lib/ai/schemas.ts`（新增 schema）
- Create: `src/app/api/life-report-ai/route.ts`
- Modify: `src/components/ui/LifeReportPanel.tsx`

### Step 1: 在 `src/lib/ai/schemas.ts` 追加 schema

```typescript
export const lifeReportAISchema = z.object({
  openingLine: z.string().describe('一句令人动容的开场白，概括这段人生（≤40字）'),
  narrative: z.string().describe('2-3段温暖的人生叙事，串联主要城市和时代（300-500字）'),
  insights: z.array(z.string()).min(2).max(4).describe('2-4个人生规律洞察，每条≤60字'),
  dominantEra: z.string().describe('对这个人影响最深的时代或阶段（≤20字）'),
});
export type LifeReportAI = z.infer<typeof lifeReportAISchema>;
```

### Step 2: 创建 `src/app/api/life-report-ai/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { getAIModel } from '@/lib/ai/provider';
import { generateJSON } from '@/lib/ai/generateJSON';
import { lifeReportAISchema } from '@/lib/ai/schemas';

export async function POST(req: NextRequest) {
  const { profile, nodesSummary, locale } = await req.json();

  if (!profile?.birthYear || !Array.isArray(nodesSummary) || nodesSummary.length < 2) {
    return NextResponse.json({ error: 'Insufficient data' }, { status: 400 });
  }

  const isZh = locale !== 'en';
  const model = getAIModel();

  const cities = [...new Set((nodesSummary as { city: string }[]).map((n) => n.city))].join('、');
  const years = (nodesSummary as { year: number }[]).map((n) => n.year);
  const span = Math.max(...years) - Math.min(...years);

  const system = isZh
    ? `你是一位温暖的人生叙事作家。请根据以下人生轨迹，用第二人称（"你"）写一份感人的人生洞察报告。语气温暖、真诚，像老朋友在聊天。
用户信息：出生于 ${profile.birthYear} 年，出生地：${profile.birthCity}，现居：${profile.currentCity}。
人生跨越 ${span} 年，经过了这些城市：${cities}。
共有 ${nodesSummary.length} 个人生节点。`
    : `You are a warm life narrative writer. Write a touching life insight report in second person ("you"), using a warm and sincere tone.
User: born ${profile.birthYear} in ${profile.birthCity}, now in ${profile.currentCity}.
Life spans ${span} years, across cities: ${cities}. ${nodesSummary.length} life nodes.`;

  const prompt = isZh
    ? `人生节点摘要（按时间排序）：\n${JSON.stringify(nodesSummary.slice(0, 30), null, 2)}\n\n请生成温暖的人生报告。`
    : `Life nodes summary (chronological):\n${JSON.stringify(nodesSummary.slice(0, 30), null, 2)}\n\nGenerate a warm life report.`;

  try {
    const result = await generateJSON({ model, schema: lifeReportAISchema, system, prompt });
    return NextResponse.json(result);
  } catch (e) {
    console.error('[life-report-ai]', e);
    return NextResponse.json({ error: 'AI generation failed' }, { status: 500 });
  }
}
```

### Step 3: 修改 `src/components/ui/LifeReportPanel.tsx`

在文件顶部 import 区加：
```typescript
import { useState, useRef, useMemo, useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import type { LifeReportAI } from '@/lib/ai/schemas';
```

在组件内增加 state（紧接 `const stats = useMemo(...)`之后）：
```typescript
const [aiReport, setAiReport] = useState<LifeReportAI | null>(null);
const [aiLoading, setAiLoading] = useState(false);
const [activeTab, setActiveTab] = useState<'stats' | 'ai'>('stats');
```

当 panel 打开时自动触发（在 `if (!isReportOpen || !stats) return null;` 之前插入）：
```typescript
useEffect(() => {
  if (!isReportOpen || !stats || aiReport) return;
  setAiLoading(true);
  const nodesSummary = nodes.map((n) => ({
    title: n.title,
    year: n.year,
    city: n.city,
    category: n.category,
    emotionalTone: n.emotionalTone,
    importance: n.importance,
  }));
  fetch('/api/life-report-ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profile, nodesSummary, locale }),
  })
    .then((r) => r.json())
    .then((d) => { if (d.narrative) setAiReport(d); })
    .catch(() => {})
    .finally(() => setAiLoading(false));
}, [isReportOpen]);
```

在 Header 内（标题下方）添加 Tab 切换器：
```tsx
{/* Tab switcher */}
<div className="flex gap-1 px-6 pt-0 pb-4">
  {(['stats', 'ai'] as const).map((tab) => (
    <button
      key={tab}
      onClick={() => setActiveTab(tab)}
      className="px-4 py-1.5 rounded-full text-xs font-medium transition-all"
      style={{
        background: activeTab === tab ? 'rgba(201,168,76,0.15)' : 'transparent',
        color: activeTab === tab ? '#C9A84C' : 'rgba(255,255,255,0.4)',
        border: activeTab === tab ? '1px solid rgba(201,168,76,0.3)' : '1px solid transparent',
      }}
    >
      {tab === 'stats' ? (isZh ? '数据统计' : 'Stats') : (isZh ? 'AI 叙事' : 'AI Narrative')}
    </button>
  ))}
</div>
```

在 `<div className="p-6 space-y-6">` 包裹整个内容区，并根据 `activeTab` 条件渲染：
- `activeTab === 'stats'`：显示现有所有 sections（不变）
- `activeTab === 'ai'`：显示 AI 叙事内容

AI 叙事 section：
```tsx
{activeTab === 'ai' && (
  <div className="space-y-4">
    {aiLoading && (
      <div className="flex items-center gap-3 text-white/40 py-8 justify-center">
        <Sparkles size={16} className="animate-pulse" />
        <span className="text-sm">{isZh ? 'AI 正在解读你的人生...' : 'AI is reading your life...'}</span>
      </div>
    )}
    {aiReport && (
      <>
        {/* Opening line */}
        <div className="bg-white/5 rounded-2xl p-5 border-l-2 border-[#C9A84C]/40">
          <p className="text-base text-white/90 italic leading-relaxed">"{aiReport.openingLine}"</p>
        </div>
        {/* Narrative */}
        <div className="bg-white/5 rounded-2xl p-5">
          <div className="text-xs text-white/40 mb-3">{isZh ? '人生叙事' : 'Life Narrative'}</div>
          <p className="text-sm text-white/70 leading-relaxed whitespace-pre-line">{aiReport.narrative}</p>
        </div>
        {/* Insights */}
        <div className="bg-white/5 rounded-2xl p-5">
          <div className="text-xs text-white/40 mb-3">{isZh ? '人生洞察' : 'Life Insights'}</div>
          <div className="space-y-2">
            {aiReport.insights.map((insight, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className="text-[#C9A84C] mt-0.5 shrink-0">◆</span>
                <p className="text-sm text-white/70">{insight}</p>
              </div>
            ))}
          </div>
        </div>
        {/* Dominant era */}
        <div className="text-center py-2">
          <span className="text-xs text-white/30">{isZh ? '定义你的时代：' : 'Your defining era: '}</span>
          <span className="text-xs text-white/60">{aiReport.dominantEra}</span>
        </div>
      </>
    )}
  </div>
)}
```

### Step 4: TypeScript 检查 & Commit

```bash
npx tsc --noEmit
git add src/lib/ai/schemas.ts src/app/api/life-report-ai/ src/components/ui/LifeReportPanel.tsx
git commit -m "feat: add AI narrative tab to LifeReportPanel"
```

---

## Task 2: 照片显示完善

**Files:**
- Modify: `src/components/ui/AddMemoryPanel.tsx`（保留图片 URL 到节点）
- Modify: `src/components/ui/NodeDetailCard.tsx`（显示照片）

### Step 1: 修改 AddMemoryPanel — 保留 imageUrl

在 `AddMemoryPanel.tsx` 的 `handleSubmit` 函数内，`const newNode: EraNode = { ... }` 中，在 `emotionalTone` 之后追加：

```typescript
// Attach local preview URL so NodeDetailCard can show the photo
imageUrl: tab === 'photo' && imagePreview ? imagePreview : undefined,
```

完整 newNode 构建（替换原有的）：
```typescript
const newNode: EraNode = {
  id: crypto.randomUUID(),
  title: String(data.title ?? ''),
  titleEn: String(data.titleEn ?? ''),
  description: String(data.description ?? ''),
  descriptionEn: String(data.descriptionEn ?? ''),
  year: Number(data.year),
  userAge: Number(data.year) - profile.birthYear,
  city: String(data.city ?? ''),
  cityEn: String(data.cityEn ?? ''),
  lat,
  lng,
  category: data.category ?? 'personal',
  importance: Math.min(10, Math.max(1, Number(data.importance) || 5)),
  emotionalTone: data.emotionalTone ?? 'neutral',
  imageUrl: tab === 'photo' && imagePreview ? imagePreview : undefined,
  position: geoToScene(lat, lng, Number(data.year), profile.birthYear, centerLat, centerLng),
};
```

### Step 2: 修改 NodeDetailCard — 显示照片

在 `NodeDetailCard.tsx` 中，在 Header `<div className="p-5 pb-3">` 之前插入照片展示块：

```tsx
{/* Photo (if present) */}
{node.imageUrl && (
  <div className="relative w-full h-36 overflow-hidden rounded-t-2xl">
    <img
      src={node.imageUrl}
      alt={title}
      className="w-full h-full object-cover"
    />
    <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#070714]/80" />
  </div>
)}
```

### Step 3: TypeScript 检查 & Commit

```bash
npx tsc --noEmit
git add src/components/ui/AddMemoryPanel.tsx src/components/ui/NodeDetailCard.tsx
git commit -m "feat: preserve and display photo in memory nodes"
```

---

## Task 3: 命运交集点（Destiny Intersection）

**Files:**
- Modify: `prisma/schema.prisma`（新增 `IntersectionInvite` 模型）
- Create: `src/app/api/intersection/invite/route.ts`
- Create: `src/app/api/intersection/compare/route.ts`
- Create: `src/components/ui/DestinyIntersectionPanel.tsx`
- Modify: `src/store/useFlyoverStore.ts`（新增 `isIntersectionOpen`）
- Modify: `src/components/ui/BottomToolbar.tsx`（新增按钮）
- Modify: `src/app/[locale]/page.tsx`（挂载面板）

### Step 1: 修改 `prisma/schema.prisma` — 新增模型

在 `OtpCode` 模型之后追加：

```prisma
model IntersectionInvite {
  id           String   @id @default(cuid())
  code         String   @unique
  nodesSummary Json     @map("nodes_summary")
  expiresAt    DateTime @map("expires_at")
  createdAt    DateTime @default(now()) @map("created_at")

  @@index([code])
  @@map("intersection_invites")
}
```

然后运行：
```bash
npx prisma generate
npx prisma db push
```

### Step 2: 创建 `src/app/api/intersection/invite/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth/jwt';
import { nanoid } from 'nanoid';

function compressNodes(nodes: Record<string, unknown>[]) {
  return nodes.map((n) => ({
    city: n.city,
    cityEn: n.cityEn,
    year: n.year,
    lat: n.lat,
    lng: n.lng,
  }));
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { nodes } = await req.json();
  if (!Array.isArray(nodes) || nodes.length < 2) {
    return NextResponse.json({ error: 'Need at least 2 nodes' }, { status: 400 });
  }

  const code = nanoid(8).toUpperCase();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60_000); // 24h TTL

  await prisma.intersectionInvite.create({
    data: { code, nodesSummary: compressNodes(nodes), expiresAt },
  });

  return NextResponse.json({ code });
}
```

**注意：** `nanoid` 已在 Next.js 依赖中可用，无需单独安装。如不可用，替换为：
```typescript
const code = Math.random().toString(36).substring(2, 10).toUpperCase();
```

### Step 3: 创建 `src/app/api/intersection/compare/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { generateJSON } from '@/lib/ai/generateJSON';
import { getAIModel } from '@/lib/ai/provider';
import { z } from 'zod';

const intersectionResultSchema = z.object({
  narrative: z.string().describe('温暖感人的"命运交集"故事（200-400字，中文）'),
  narrativeEn: z.string().describe('Warm destiny intersection story (200-400 words, English)'),
  overlaps: z.array(z.object({
    city: z.string(),
    yearA: z.number(),
    yearB: z.number(),
    description: z.string().describe('这次交集的浪漫描述（≤50字）'),
  })).describe('两人同城经历的列表'),
});

type CompactNode = { city: string; cityEn: string; year: number; lat: number; lng: number };

function findCityOverlaps(nodesA: CompactNode[], nodesB: CompactNode[]) {
  const overlaps: { city: string; yearA: number; yearB: number }[] = [];
  for (const a of nodesA) {
    for (const b of nodesB) {
      if (a.city === b.city && Math.abs(a.year - b.year) <= 3) {
        overlaps.push({ city: a.city, yearA: a.year, yearB: b.year });
      }
    }
  }
  return overlaps;
}

export async function POST(req: NextRequest) {
  const { code, myNodes } = await req.json();

  if (!code || !Array.isArray(myNodes)) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const invite = await prisma.intersectionInvite.findFirst({
    where: { code, expiresAt: { gt: new Date() } },
  });
  if (!invite) {
    return NextResponse.json({ error: '邀请码无效或已过期' }, { status: 404 });
  }

  const theirNodes = invite.nodesSummary as CompactNode[];
  const overlaps = findCityOverlaps(theirNodes, myNodes as CompactNode[]);

  if (overlaps.length === 0) {
    return NextResponse.json({
      narrative: '你们的人生轨迹像两颗平行的星，虽从未相交，却各自在不同的城市书写了同样美丽的故事。',
      narrativeEn: 'Your life paths are like two parallel stars — never crossing, yet each writing a beautiful story in different cities.',
      overlaps: [],
    });
  }

  const model = getAIModel();
  const overlapSummary = overlaps.map((o) => `${o.city}（A: ${o.yearA}年，B: ${o.yearB}年）`).join('、');

  const result = await generateJSON({
    model,
    schema: intersectionResultSchema,
    system: `你是一位善于发现命运交集的诗意叙事者。两个人的人生轨迹有以下重叠：${overlapSummary}。请生成温暖感人的"命运交集"故事。`,
    prompt: `A的人生节点：${JSON.stringify(theirNodes.slice(0, 20))}\nB的人生节点：${JSON.stringify((myNodes as CompactNode[]).slice(0, 20))}\n\n请生成命运交集叙事。`,
  });

  return NextResponse.json({ ...result, overlaps });
}
```

### Step 4: 更新 `src/store/useFlyoverStore.ts`

在 `FlyoverState` interface 中追加：
```typescript
isIntersectionOpen: boolean;
setIntersectionOpen: (v: boolean) => void;
```

在 `create` 初始值中追加：
```typescript
isIntersectionOpen: false,
setIntersectionOpen: (v) => set({ isIntersectionOpen: v }),
```

### Step 5: 创建 `src/components/ui/DestinyIntersectionPanel.tsx`

```typescript
'use client';

import { useState } from 'react';
import { X, Heart, Copy, Check, Loader2 } from 'lucide-react';
import { useFlyoverStore } from '@/store/useFlyoverStore';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useUserStore } from '@/store/useUserStore';

const GOLD = '#C9A84C';
const CARD_BG = 'rgba(9,9,21,0.97)';
const FIELD_BORDER = 'rgba(255,255,255,0.07)';
const TEXT_PRIMARY = 'rgba(255,252,245,0.92)';
const TEXT_DIM = 'rgba(255,252,245,0.38)';

interface Overlap { city: string; yearA: number; yearB: number; description: string; }
interface CompareResult {
  narrative: string;
  narrativeEn: string;
  overlaps: Overlap[];
}

interface DestinyIntersectionPanelProps { locale: string; }

export function DestinyIntersectionPanel({ locale }: DestinyIntersectionPanelProps) {
  const { isIntersectionOpen, setIntersectionOpen } = useFlyoverStore();
  const nodes = useLifeMapStore((s) => s.nodes);
  const { user } = useUserStore();

  const [mode, setMode] = useState<'menu' | 'invite' | 'join' | 'result'>('menu');
  const [inviteCode, setInviteCode] = useState('');
  const [inputCode, setInputCode] = useState('');
  const [result, setResult] = useState<CompareResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const isZh = locale !== 'en';

  if (!isIntersectionOpen) return null;

  const compactNodes = nodes.map((n) => ({
    city: n.city, cityEn: n.cityEn, year: n.year, lat: n.lat, lng: n.lng,
  }));

  const handleCreateInvite = async () => {
    if (!user) { setError(isZh ? '请先登录' : 'Please login first'); return; }
    setLoading(true); setError('');
    try {
      const res = await fetch('/api/intersection/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nodes: compactNodes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setInviteCode(data.code);
      setMode('invite');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(inviteCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleJoin = async () => {
    if (!inputCode.trim()) return;
    setLoading(true); setError('');
    try {
      const res = await fetch('/api/intersection/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: inputCode.trim().toUpperCase(), myNodes: compactNodes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult(data);
      setMode('result');
    } catch (e) {
      setError((e as Error).message || (isZh ? '查询失败' : 'Failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => { setIntersectionOpen(false); setMode('menu'); setResult(null); setError(''); setInviteCode(''); setInputCode(''); };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(3,3,12,0.82)', backdropFilter: 'blur(4px)' }}>
      <div style={{ background: CARD_BG, border: `1px solid ${FIELD_BORDER}`, borderRadius: 20, boxShadow: '0 40px 100px rgba(0,0,0,0.8)', maxWidth: 440, width: '90%', padding: 32, position: 'relative' }}>
        {/* Gold hairline */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1, background: `linear-gradient(90deg, transparent 0%, ${GOLD} 50%, transparent 100%)`, borderRadius: '20px 20px 0 0' }} />

        <button onClick={handleClose} style={{ position: 'absolute', top: 16, right: 16, color: TEXT_DIM, background: 'none', border: 'none', cursor: 'pointer' }}><X size={18} /></button>

        <div className="flex items-center gap-2 mb-6">
          <Heart size={20} style={{ color: GOLD }} />
          <h2 style={{ color: TEXT_PRIMARY, fontSize: 18, fontWeight: 700 }}>
            {isZh ? '命运交集点' : 'Destiny Intersection'}
          </h2>
        </div>

        {mode === 'menu' && (
          <div className="space-y-3">
            <p style={{ color: TEXT_DIM, fontSize: 13, lineHeight: 1.6, marginBottom: 20 }}>
              {isZh
                ? '也许在你们相识之前，你们曾在同一座城市擦肩而过。生成邀请码，分享给对方，发现你们的命运交集。'
                : 'Perhaps you were in the same city before you even met. Generate an invite code and find your destiny intersection.'}
            </p>
            <button
              onClick={handleCreateInvite}
              disabled={loading || nodes.length < 2}
              style={{ width: '100%', padding: '12px 0', background: `linear-gradient(135deg, ${GOLD} 0%, #E8C06A 100%)`, border: 'none', borderRadius: 12, color: '#1a1206', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}
            >
              {loading ? <Loader2 size={16} className="animate-spin inline" /> : (isZh ? '生成我的邀请码' : 'Generate My Code')}
            </button>
            <div style={{ textAlign: 'center', color: TEXT_DIM, fontSize: 12, margin: '8px 0' }}>
              {isZh ? '— 或者 —' : '— or —'}
            </div>
            <div className="flex gap-2">
              <input
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                placeholder={isZh ? '输入对方的邀请码' : "Enter their code"}
                maxLength={8}
                style={{ flex: 1, background: 'rgba(255,255,255,0.04)', border: `1px solid ${FIELD_BORDER}`, borderRadius: 10, padding: '10px 14px', color: TEXT_PRIMARY, fontSize: 14, letterSpacing: 2 }}
              />
              <button
                onClick={handleJoin}
                disabled={loading || inputCode.length < 4}
                style={{ padding: '10px 16px', background: 'rgba(201,168,76,0.15)', border: `1px solid rgba(201,168,76,0.3)`, borderRadius: 10, color: GOLD, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
              >
                {loading ? <Loader2 size={14} className="animate-spin" /> : (isZh ? '查找' : 'Find')}
              </button>
            </div>
            {error && <p style={{ color: '#F87171', fontSize: 12, marginTop: 8 }}>{error}</p>}
          </div>
        )}

        {mode === 'invite' && (
          <div className="space-y-4 text-center">
            <p style={{ color: TEXT_DIM, fontSize: 13 }}>{isZh ? '你的邀请码（24小时有效）：' : 'Your invite code (valid 24h):'}</p>
            <div style={{ background: 'rgba(201,168,76,0.08)', border: `1px solid ${GOLD}30`, borderRadius: 12, padding: '16px 0', letterSpacing: 6, fontSize: 28, fontWeight: 700, color: GOLD }}>
              {inviteCode}
            </div>
            <button
              onClick={handleCopy}
              style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '0 auto', padding: '8px 16px', background: 'rgba(255,255,255,0.06)', border: `1px solid ${FIELD_BORDER}`, borderRadius: 8, color: TEXT_DIM, fontSize: 13, cursor: 'pointer' }}
            >
              {copied ? <><Check size={14} />{isZh ? '已复制' : 'Copied'}</> : <><Copy size={14} />{isZh ? '复制邀请码' : 'Copy Code'}</>}
            </button>
            <p style={{ color: TEXT_DIM, fontSize: 12, lineHeight: 1.6 }}>
              {isZh ? '将邀请码发给对方，让他们在自己的人生地图中输入，即可发现你们的命运交集。' : 'Share this code with them. They enter it in their own LifeMap to find your destiny intersection.'}
            </p>
            <button onClick={() => { setMode('menu'); setError(''); }} style={{ color: TEXT_DIM, fontSize: 12, background: 'none', border: 'none', cursor: 'pointer', marginTop: 8 }}>← {isZh ? '返回' : 'Back'}</button>
          </div>
        )}

        {mode === 'result' && result && (
          <div className="space-y-4">
            <div style={{ background: 'rgba(201,168,76,0.06)', border: `1px solid ${GOLD}20`, borderRadius: 12, padding: 16 }}>
              <p style={{ color: TEXT_PRIMARY, fontSize: 13, lineHeight: 1.7 }}>{isZh ? result.narrative : result.narrativeEn}</p>
            </div>
            {result.overlaps.length > 0 && (
              <div>
                <p style={{ color: TEXT_DIM, fontSize: 11, marginBottom: 8 }}>{isZh ? '命运交集时刻' : 'Intersection Moments'}</p>
                {result.overlaps.map((o, i) => (
                  <div key={i} style={{ display: 'flex', gap: 10, padding: '8px 0', borderBottom: `1px solid ${FIELD_BORDER}` }}>
                    <Heart size={12} style={{ color: GOLD, marginTop: 2, flexShrink: 0 }} />
                    <div>
                      <span style={{ color: TEXT_PRIMARY, fontSize: 13 }}>{o.city}</span>
                      <span style={{ color: TEXT_DIM, fontSize: 11, marginLeft: 8 }}>{o.yearA} & {o.yearB}</span>
                      {o.description && <p style={{ color: TEXT_DIM, fontSize: 11, marginTop: 2 }}>{o.description}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <button onClick={() => { setMode('menu'); setResult(null); }} style={{ color: TEXT_DIM, fontSize: 12, background: 'none', border: 'none', cursor: 'pointer' }}>← {isZh ? '再试一次' : 'Try Again'}</button>
          </div>
        )}
      </div>
    </div>
  );
}
```

### Step 6: 更新 BottomToolbar — 新增命运交集按钮

在 `BottomToolbar.tsx` import 中加 `Heart`，在 store 解构中加 `setIntersectionOpen`，在按钮行末尾（Parallel Life 按钮之后）加：

```tsx
{/* Destiny Intersection */}
<button
  onClick={() => setIntersectionOpen(true)}
  disabled={nodes.length < 2}
  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed"
  style={{
    background: 'rgba(236,72,153,0.12)',
    border: '1px solid rgba(236,72,153,0.35)',
    color: '#F472B6',
  }}
  title={isZh ? '命运交集点' : 'Destiny Intersection'}
>
  <Heart size={13} />
  <span className="hidden sm:inline">{isZh ? '命运' : 'Destiny'}</span>
</button>
```

### Step 7: 在 `src/app/[locale]/page.tsx` 挂载面板

```tsx
import { DestinyIntersectionPanel } from '@/components/ui/DestinyIntersectionPanel';
// 在 JSX 中加：
<DestinyIntersectionPanel locale={locale} />
```

### Step 8: TypeScript 检查 & Commit

```bash
npx tsc --noEmit
git add prisma/ src/app/api/intersection/ src/components/ui/DestinyIntersectionPanel.tsx src/store/useFlyoverStore.ts src/components/ui/BottomToolbar.tsx src/app/[locale]/page.tsx
git commit -m "feat: add destiny intersection (invite code + AI comparison)"
```

---

## Task 4: 人生知识图谱

**Files:**
- Create: `src/app/api/knowledge-graph/route.ts`
- Modify: `src/lib/ai/schemas.ts`（新增 schema）
- Create: `src/components/ui/KnowledgeGraphPanel.tsx`
- Modify: `src/store/useFlyoverStore.ts`
- Modify: `src/components/ui/BottomToolbar.tsx`
- Modify: `src/app/[locale]/page.tsx`

### Step 1: 在 `src/lib/ai/schemas.ts` 追加 schema

```typescript
export const graphEntitySchema = z.object({
  id: z.string(),
  label: z.string().describe('实体名称（城市/人生阶段/核心主题）'),
  labelEn: z.string(),
  type: z.enum(['city', 'era', 'theme', 'emotion', 'milestone']),
  weight: z.number().min(1).max(10).describe('重要性权重'),
});

export const graphRelationSchema = z.object({
  fromId: z.string(),
  toId: z.string(),
  label: z.string().describe('关系描述（≤10字）'),
  strength: z.number().min(0.1).max(1),
});

export const knowledgeGraphSchema = z.object({
  entities: z.array(graphEntitySchema).min(5).max(20),
  relations: z.array(graphRelationSchema).min(3).max(25),
  summary: z.string().describe('一句话概括这张人生知识图谱的核心主题（≤40字）'),
});

export type KnowledgeGraph = z.infer<typeof knowledgeGraphSchema>;
```

### Step 2: 创建 `src/app/api/knowledge-graph/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { getAIModel } from '@/lib/ai/provider';
import { generateJSON } from '@/lib/ai/generateJSON';
import { knowledgeGraphSchema } from '@/lib/ai/schemas';

export async function POST(req: NextRequest) {
  const { nodes, profile, locale } = await req.json();

  if (!Array.isArray(nodes) || nodes.length < 3) {
    return NextResponse.json({ error: 'Need at least 3 nodes' }, { status: 400 });
  }

  const model = getAIModel();
  const isZh = locale !== 'en';

  const nodesSummary = (nodes as { title: string; year: number; city: string; category: string; importance: number }[])
    .slice(0, 30)
    .map((n) => `${n.year}年 ${n.city} - ${n.title}（${n.category}，重要性${n.importance}）`)
    .join('\n');

  const system = isZh
    ? `你是一位人生知识图谱分析师。请从用户的人生轨迹中提取关键实体（城市、时代、主题、情感、里程碑）和它们之间的关系，构建一张人生知识图谱。
实体类型说明：city=城市节点, era=人生阶段, theme=核心主题（如"求学"、"漂泊"）, emotion=情感主题, milestone=重要里程碑。
用户背景：出生于 ${profile?.birthYear} 年，${profile?.birthCity} → ${profile?.currentCity}。`
    : `You are a life knowledge graph analyst. Extract key entities and relationships from the user's life trajectory to build a knowledge graph.
User: born ${profile?.birthYear}, ${profile?.birthCity} → ${profile?.currentCity}.`;

  try {
    const result = await generateJSON({
      model,
      schema: knowledgeGraphSchema,
      system,
      prompt: isZh
        ? `人生节点（按时间排序）：\n${nodesSummary}\n\n请提取实体和关系，构建知识图谱。`
        : `Life nodes:\n${nodesSummary}\n\nExtract entities and relations.`,
    });
    return NextResponse.json(result);
  } catch (e) {
    console.error('[knowledge-graph]', e);
    return NextResponse.json({ error: 'AI generation failed' }, { status: 500 });
  }
}
```

### Step 3: 更新 `src/store/useFlyoverStore.ts`

```typescript
// 在 FlyoverState interface 追加：
isKnowledgeGraphOpen: boolean;
setKnowledgeGraphOpen: (v: boolean) => void;

// 在 create 初始值追加：
isKnowledgeGraphOpen: false,
setKnowledgeGraphOpen: (v) => set({ isKnowledgeGraphOpen: v }),
```

### Step 4: 创建 `src/components/ui/KnowledgeGraphPanel.tsx`

SVG 圆形布局知识图谱（无需 D3）：

```typescript
'use client';

import { useState, useEffect, useRef } from 'react';
import { X, Network, Loader2 } from 'lucide-react';
import { useFlyoverStore } from '@/store/useFlyoverStore';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import type { KnowledgeGraph } from '@/lib/ai/schemas';

const GOLD = '#C9A84C';
const CARD_BG = 'rgba(5,5,16,0.97)';

const ENTITY_COLORS: Record<string, string> = {
  city: '#48CAE4',
  era: '#C9A84C',
  theme: '#C77DFF',
  emotion: '#FF6B9D',
  milestone: '#7CFC00',
};

interface KnowledgeGraphPanelProps { locale: string; }

function computeCircleLayout(count: number, cx: number, cy: number, r: number) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (2 * Math.PI * i) / count - Math.PI / 2;
    return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
  });
}

export function KnowledgeGraphPanel({ locale }: KnowledgeGraphPanelProps) {
  const { isKnowledgeGraphOpen, setKnowledgeGraphOpen } = useFlyoverStore();
  const nodes = useLifeMapStore((s) => s.nodes);
  const profile = useOnboardingStore((s) => s.profile);

  const [graph, setGraph] = useState<KnowledgeGraph | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState<string | null>(null);
  const hasLoaded = useRef(false);
  const isZh = locale !== 'en';

  useEffect(() => {
    if (!isKnowledgeGraphOpen || hasLoaded.current || nodes.length < 3) return;
    hasLoaded.current = true;
    setLoading(true);
    fetch('/api/knowledge-graph', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nodes, profile, locale }),
    })
      .then((r) => r.json())
      .then((d) => { if (d.entities) setGraph(d); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isKnowledgeGraphOpen]);

  if (!isKnowledgeGraphOpen) return null;

  const W = 500, H = 380, CX = 250, CY = 190, R = 150;
  const positions = graph ? computeCircleLayout(graph.entities.length, CX, CY, R) : [];
  const entityMap = graph ? Object.fromEntries(graph.entities.map((e, i) => [e.id, i])) : {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(3,3,12,0.85)', backdropFilter: 'blur(4px)' }}>
      <div style={{ background: CARD_BG, border: '1px solid rgba(255,255,255,0.07)', borderRadius: 20, boxShadow: '0 40px 100px rgba(0,0,0,0.8)', width: '90%', maxWidth: 560, padding: 24, position: 'relative', maxHeight: '90vh', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        {/* Gold hairline */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1, background: `linear-gradient(90deg, transparent, ${GOLD}, transparent)`, borderRadius: '20px 20px 0 0' }} />

        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Network size={18} style={{ color: GOLD }} />
            <h2 style={{ color: 'rgba(255,252,245,0.92)', fontSize: 16, fontWeight: 700 }}>
              {isZh ? '人生知识图谱' : 'Life Knowledge Graph'}
            </h2>
          </div>
          <button onClick={() => setKnowledgeGraphOpen(false)} style={{ color: 'rgba(255,252,245,0.38)', background: 'none', border: 'none', cursor: 'pointer' }}><X size={16} /></button>
        </div>

        {loading && (
          <div className="flex items-center justify-center py-16 gap-3" style={{ color: 'rgba(255,255,255,0.4)' }}>
            <Loader2 size={18} className="animate-spin" />
            <span className="text-sm">{isZh ? 'AI 正在构建你的人生知识图谱...' : 'AI is building your knowledge graph...'}</span>
          </div>
        )}

        {graph && !loading && (
          <>
            <p style={{ fontSize: 12, color: 'rgba(255,252,245,0.4)', marginBottom: 12, textAlign: 'center' }}>{graph.summary}</p>
            {/* SVG graph */}
            <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ flex: 1, maxHeight: 320 }}>
              {/* Relations */}
              {graph.relations.map((rel, i) => {
                const fi = entityMap[rel.fromId];
                const ti = entityMap[rel.toId];
                if (fi === undefined || ti === undefined) return null;
                const fp = positions[fi], tp = positions[ti];
                return (
                  <line key={i} x1={fp.x} y1={fp.y} x2={tp.x} y2={tp.y}
                    stroke={`rgba(201,168,76,${rel.strength * 0.4})`} strokeWidth={rel.strength * 2}
                  />
                );
              })}
              {/* Entity nodes */}
              {graph.entities.map((entity, i) => {
                const pos = positions[i];
                const color = ENTITY_COLORS[entity.type] || GOLD;
                const r = 6 + entity.weight * 1.5;
                const isSelected = selectedEntity === entity.id;
                return (
                  <g key={entity.id} style={{ cursor: 'pointer' }} onClick={() => setSelectedEntity(isSelected ? null : entity.id)}>
                    <circle cx={pos.x} cy={pos.y} r={r + 4} fill={`${color}15`} />
                    <circle cx={pos.x} cy={pos.y} r={r} fill={`${color}80`} stroke={color} strokeWidth={isSelected ? 2 : 0.5} />
                    <text x={pos.x} y={pos.y + r + 12} textAnchor="middle" fontSize={9} fill="rgba(255,255,255,0.6)" style={{ userSelect: 'none' }}>
                      {isZh ? entity.label : entity.labelEn}
                    </text>
                  </g>
                );
              })}
            </svg>
            {/* Legend */}
            <div className="flex flex-wrap gap-3 mt-3 justify-center">
              {Object.entries(ENTITY_COLORS).map(([type, color]) => (
                <div key={type} className="flex items-center gap-1">
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
                  <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)' }}>
                    {isZh ? { city: '城市', era: '时代', theme: '主题', emotion: '情感', milestone: '里程碑' }[type] : type}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
```

### Step 5: 更新 BottomToolbar + page.tsx

BottomToolbar 中在现有按钮组后追加（使用 `Network` icon from lucide-react）：
```tsx
<button
  onClick={() => setKnowledgeGraphOpen(true)}
  disabled={nodes.length < 3}
  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed"
  style={{ background: 'rgba(199,125,255,0.12)', border: '1px solid rgba(199,125,255,0.35)', color: '#C77DFF' }}
  title={isZh ? '知识图谱' : 'Knowledge Graph'}
>
  <Network size={13} />
</button>
```

page.tsx 中追加：
```tsx
import { KnowledgeGraphPanel } from '@/components/ui/KnowledgeGraphPanel';
<KnowledgeGraphPanel locale={locale} />
```

### Step 6: TypeScript 检查 & Commit

```bash
npx tsc --noEmit
git add src/lib/ai/schemas.ts src/app/api/knowledge-graph/ src/components/ui/KnowledgeGraphPanel.tsx src/store/useFlyoverStore.ts src/components/ui/BottomToolbar.tsx src/app/[locale]/page.tsx
git commit -m "feat: add life knowledge graph (SVG entity-relation visualization)"
```

---

## Task 5: AI 结构化人生报告 + PDF 导出

**Files:**
- Modify: `src/lib/ai/schemas.ts`
- Create: `src/app/api/structured-report/route.ts`
- Create: `src/components/ui/StructuredReportPanel.tsx`
- Modify: `src/store/useFlyoverStore.ts`
- Modify: `src/components/ui/BottomToolbar.tsx`
- Modify: `src/app/[locale]/page.tsx`

### Step 1: 在 `src/lib/ai/schemas.ts` 追加 schema

```typescript
export const reportChapterSchema = z.object({
  title: z.string().describe('章节标题（≤15字）'),
  period: z.string().optional().describe('时间段，如"1990-2005"'),
  content: z.string().describe('章节内容（150-300字）'),
});

export const structuredReportSchema = z.object({
  reportTitle: z.string().describe('报告标题（≤30字，如"一个80后的城市漫游记"）'),
  subtitle: z.string().describe('副标题（≤30字）'),
  opening: z.string().describe('引言（100-200字）'),
  chapters: z.array(reportChapterSchema).min(3).max(6),
  conclusion: z.string().describe('结语（100-200字）'),
  lifeMotto: z.string().describe('专属座右铭（≤30字）'),
});

export type StructuredReport = z.infer<typeof structuredReportSchema>;
```

### Step 2: 创建 `src/app/api/structured-report/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { getAIModel } from '@/lib/ai/provider';
import { generateJSON } from '@/lib/ai/generateJSON';
import { structuredReportSchema } from '@/lib/ai/schemas';

export async function POST(req: NextRequest) {
  const { profile, nodes, locale } = await req.json();

  if (!profile?.birthYear || !Array.isArray(nodes) || nodes.length < 3) {
    return NextResponse.json({ error: 'Insufficient data' }, { status: 400 });
  }

  const model = getAIModel();
  const isZh = locale !== 'en';

  // Build chronological narrative input
  const nodeList = (nodes as { title: string; description: string; year: number; city: string; category: string; emotionalTone: string }[])
    .sort((a, b) => a.year - b.year)
    .slice(0, 40)
    .map((n) => `[${n.year}, ${n.city}] ${n.title}：${n.description.slice(0, 80)}`)
    .join('\n');

  const system = isZh
    ? `你是一位深刻的人生传记作家。请根据以下人生轨迹，为用户撰写一份完整的人生自传报告。
风格：温暖、真实、有洞察力，用第二人称"你"书写，像一位老友看着你的一生娓娓道来。
用户：${profile.birthYear} 年生，${profile.birthCity} 出发，现居 ${profile.currentCity}。`
    : `You are an insightful life biographer. Write a complete life autobiography report.
Style: warm, authentic, insightful. Use second person "you".
User: born ${profile.birthYear} in ${profile.birthCity}, now in ${profile.currentCity}.`;

  try {
    const result = await generateJSON({
      model,
      schema: structuredReportSchema,
      system,
      prompt: isZh
        ? `人生事件年表：\n${nodeList}\n\n请撰写完整的人生传记报告，分3-6个章节，每章聚焦不同的人生阶段或主题。`
        : `Life chronology:\n${nodeList}\n\nWrite a complete life biography with 3-6 chapters.`,
    });
    return NextResponse.json(result);
  } catch (e) {
    console.error('[structured-report]', e);
    return NextResponse.json({ error: 'Generation failed' }, { status: 500 });
  }
}
```

### Step 3: 更新 `src/store/useFlyoverStore.ts`

```typescript
// 追加：
isStructuredReportOpen: boolean;
setStructuredReportOpen: (v: boolean) => void;

// 初始值：
isStructuredReportOpen: false,
setStructuredReportOpen: (v) => set({ isStructuredReportOpen: v }),
```

### Step 4: 创建 `src/components/ui/StructuredReportPanel.tsx`

```typescript
'use client';

import { useState, useRef, useEffect } from 'react';
import { X, BookOpen, Printer, Loader2 } from 'lucide-react';
import { useFlyoverStore } from '@/store/useFlyoverStore';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import type { StructuredReport } from '@/lib/ai/schemas';

const GOLD = '#C9A84C';

interface StructuredReportPanelProps { locale: string; }

export function StructuredReportPanel({ locale }: StructuredReportPanelProps) {
  const { isStructuredReportOpen, setStructuredReportOpen } = useFlyoverStore();
  const nodes = useLifeMapStore((s) => s.nodes);
  const profile = useOnboardingStore((s) => s.profile);

  const [report, setReport] = useState<StructuredReport | null>(null);
  const [loading, setLoading] = useState(false);
  const hasLoaded = useRef(false);
  const isZh = locale !== 'en';

  useEffect(() => {
    if (!isStructuredReportOpen || hasLoaded.current || nodes.length < 3) return;
    hasLoaded.current = true;
    setLoading(true);
    fetch('/api/structured-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile, nodes, locale }),
    })
      .then((r) => r.json())
      .then((d) => { if (d.reportTitle) setReport(d); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isStructuredReportOpen]);

  const handlePrint = () => window.print();

  if (!isStructuredReportOpen) return null;

  return (
    <>
      {/* Print CSS — injected globally when panel is open */}
      <style>{`
        @media print {
          body > *:not(#structured-report-print) { display: none !important; }
          #structured-report-print {
            position: fixed; inset: 0; background: white; color: black;
            font-family: 'Georgia', serif; padding: 40px 60px; font-size: 13pt;
            line-height: 1.8;
          }
          #structured-report-print h1 { font-size: 22pt; margin-bottom: 4px; }
          #structured-report-print h2 { font-size: 14pt; margin-top: 24px; margin-bottom: 8px; }
          #structured-report-print .print-meta { color: #666; font-size: 10pt; margin-bottom: 24px; }
          #structured-report-print .chapter-period { color: #888; font-size: 10pt; }
        }
      `}</style>

      <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(3,3,12,0.85)', backdropFilter: 'blur(4px)' }}>
        <div
          id="structured-report-print"
          style={{ background: 'rgba(6,6,18,0.97)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 20, width: '90%', maxWidth: 640, maxHeight: '90vh', overflow: 'hidden', display: 'flex', flexDirection: 'column', position: 'relative', boxShadow: '0 40px 100px rgba(0,0,0,0.8)' }}
        >
          {/* Gold hairline */}
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1, background: `linear-gradient(90deg, transparent, ${GOLD}, transparent)` }} />

          {/* Header */}
          <div style={{ padding: '20px 24px 12px', borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
            <div className="flex items-center gap-2">
              <BookOpen size={16} style={{ color: GOLD }} />
              <span style={{ color: 'rgba(255,252,245,0.92)', fontSize: 15, fontWeight: 700 }}>
                {isZh ? 'AI 全景人生报告' : 'AI Life Biography'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {report && (
                <button onClick={handlePrint} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '6px 12px', background: 'rgba(201,168,76,0.12)', border: '1px solid rgba(201,168,76,0.3)', borderRadius: 8, color: GOLD, fontSize: 12, cursor: 'pointer' }}>
                  <Printer size={13} />
                  {isZh ? '打印/PDF' : 'Print/PDF'}
                </button>
              )}
              <button onClick={() => setStructuredReportOpen(false)} style={{ color: 'rgba(255,252,245,0.38)', background: 'none', border: 'none', cursor: 'pointer' }}><X size={16} /></button>
            </div>
          </div>

          {/* Content */}
          <div style={{ overflowY: 'auto', padding: '24px', flex: 1 }}>
            {loading && (
              <div className="flex items-center justify-center py-16 gap-3" style={{ color: 'rgba(255,255,255,0.4)' }}>
                <Loader2 size={18} className="animate-spin" />
                <span className="text-sm">{isZh ? 'AI 正在撰写你的人生传记...' : 'AI is writing your biography...'}</span>
              </div>
            )}
            {report && !loading && (
              <div className="space-y-6">
                {/* Title block */}
                <div className="text-center pb-6" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <h1 style={{ color: 'rgba(255,252,245,0.95)', fontSize: 22, fontWeight: 700, lineHeight: 1.3 }}>{report.reportTitle}</h1>
                  <p style={{ color: 'rgba(255,252,245,0.4)', fontSize: 13, marginTop: 6 }}>{report.subtitle}</p>
                  <p style={{ color: 'rgba(255,252,245,0.25)', fontSize: 11, marginTop: 4 }}>
                    {profile?.birthCity} · {profile?.birthYear} — {new Date().getFullYear()} · {profile?.currentCity}
                  </p>
                </div>
                {/* Opening */}
                <div style={{ background: 'rgba(201,168,76,0.05)', borderLeft: `3px solid ${GOLD}40`, borderRadius: '0 8px 8px 0', padding: '14px 16px' }}>
                  <p style={{ color: 'rgba(255,252,245,0.7)', fontSize: 13, lineHeight: 1.8 }}>{report.opening}</p>
                </div>
                {/* Chapters */}
                {report.chapters.map((ch, i) => (
                  <div key={i}>
                    <div className="flex items-baseline gap-3 mb-3">
                      <span style={{ color: GOLD, fontSize: 11, fontWeight: 700, letterSpacing: 1 }}>
                        {isZh ? `第${['一','二','三','四','五','六'][i]}章` : `Chapter ${i + 1}`}
                      </span>
                      {ch.period && <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: 11 }}>{ch.period}</span>}
                    </div>
                    <h2 style={{ color: 'rgba(255,252,245,0.9)', fontSize: 16, fontWeight: 600, marginBottom: 10 }}>{ch.title}</h2>
                    <p style={{ color: 'rgba(255,252,245,0.65)', fontSize: 13, lineHeight: 1.9 }}>{ch.content}</p>
                  </div>
                ))}
                {/* Conclusion */}
                <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 12, padding: 16 }}>
                  <p style={{ color: 'rgba(255,252,245,0.65)', fontSize: 13, lineHeight: 1.8 }}>{report.conclusion}</p>
                </div>
                {/* Motto */}
                <div className="text-center py-4">
                  <p style={{ color: GOLD, fontSize: 15, fontStyle: 'italic' }}>「{report.lifeMotto}」</p>
                  <p style={{ color: 'rgba(255,255,255,0.2)', fontSize: 10, marginTop: 8 }}>LifeMap AI · {new Date().getFullYear()}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
```

### Step 5: 更新 BottomToolbar + page.tsx

BottomToolbar 加按钮（`BookOpen` icon）：
```tsx
<button
  onClick={() => setStructuredReportOpen(true)}
  disabled={nodes.length < 3}
  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed"
  style={{ background: 'rgba(139,92,246,0.12)', border: '1px solid rgba(139,92,246,0.35)', color: '#A78BFA' }}
  title={isZh ? 'AI 全景报告' : 'AI Biography'}
>
  <BookOpen size={13} />
</button>
```

page.tsx：
```tsx
import { StructuredReportPanel } from '@/components/ui/StructuredReportPanel';
<StructuredReportPanel locale={locale} />
```

### Step 6: TypeScript 检查 & Commit

```bash
npx tsc --noEmit
git add src/lib/ai/schemas.ts src/app/api/structured-report/ src/components/ui/StructuredReportPanel.tsx src/store/useFlyoverStore.ts src/components/ui/BottomToolbar.tsx src/app/[locale]/page.tsx
git commit -m "feat: add AI structured life biography report with print/PDF export"
```

---

## Task 6: AI 人生教练

**Files:**
- Modify: `src/lib/ai/schemas.ts`
- Create: `src/app/api/life-coach/route.ts`
- Create: `src/components/ui/LifeCoachPanel.tsx`
- Modify: `src/store/useFlyoverStore.ts`
- Modify: `src/components/ui/BottomToolbar.tsx`
- Modify: `src/app/[locale]/page.tsx`

### Step 1: 在 `src/lib/ai/schemas.ts` 追加 schema

```typescript
export const coachInsightSchema = z.object({
  type: z.enum(['pattern', 'warning', 'opportunity', 'strength']),
  title: z.string().describe('洞察标题（≤20字）'),
  content: z.string().describe('洞察内容（80-150字）'),
  actionable: z.string().optional().describe('可操作建议（≤50字，可选）'),
});

export const lifeCoachSchema = z.object({
  insights: z.array(coachInsightSchema).min(3).max(6),
  overallPattern: z.string().describe('总体人生模式概括（≤60字）'),
  coachingQuestion: z.string().describe('给用户的一个深刻反思问题（≤50字）'),
});

export type LifeCoach = z.infer<typeof lifeCoachSchema>;
```

### Step 2: 创建 `src/app/api/life-coach/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { getAIModel } from '@/lib/ai/provider';
import { generateJSON } from '@/lib/ai/generateJSON';
import { lifeCoachSchema } from '@/lib/ai/schemas';

export async function POST(req: NextRequest) {
  const { profile, nodes, locale } = await req.json();

  if (!profile?.birthYear || !Array.isArray(nodes) || nodes.length < 5) {
    return NextResponse.json({ error: 'Need at least 5 nodes for coaching' }, { status: 400 });
  }

  const model = getAIModel();
  const isZh = locale !== 'en';

  const citySequence = (nodes as { city: string; year: number; category: string; emotionalTone: string; importance: number }[])
    .sort((a, b) => a.year - b.year)
    .map((n) => `${n.year}: ${n.city}（${n.category}, ${n.emotionalTone}, 重要性${n.importance}）`)
    .join(' → ');

  const system = isZh
    ? `你是一位洞察人心的人生教练，善于从人生轨迹中发现规律、风险、机会和优势。请避免泛泛的鸡汤，要基于真实的数据给出具体的、有行动力的洞察。
洞察类型：pattern=人生规律, warning=风险预警, opportunity=机会窗口, strength=核心优势。
用户：${profile.birthYear} 年生，${profile.birthCity} → ${profile.currentCity}，${nodes.length} 个人生节点。`
    : `You are an insightful life coach who finds patterns, risks, opportunities, and strengths in life trajectories. Be specific and actionable, not generic.
User: born ${profile.birthYear} in ${profile.birthCity}, now ${profile.currentCity}, ${nodes.length} life nodes.`;

  try {
    const result = await generateJSON({
      model,
      schema: lifeCoachSchema,
      system,
      prompt: isZh
        ? `人生轨迹序列：${citySequence}\n\n请提供3-6条深刻的人生教练洞察，类型要多样（规律、预警、机会、优势各1-2条）。`
        : `Life trajectory: ${citySequence}\n\nProvide 3-6 insightful coaching insights across different types.`,
    });
    return NextResponse.json(result);
  } catch (e) {
    console.error('[life-coach]', e);
    return NextResponse.json({ error: 'Generation failed' }, { status: 500 });
  }
}
```

### Step 3: 更新 `src/store/useFlyoverStore.ts`

```typescript
// 追加：
isLifeCoachOpen: boolean;
setLifeCoachOpen: (v: boolean) => void;

// 初始值：
isLifeCoachOpen: false,
setLifeCoachOpen: (v) => set({ isLifeCoachOpen: v }),
```

### Step 4: 创建 `src/components/ui/LifeCoachPanel.tsx`

```typescript
'use client';

import { useState, useEffect, useRef } from 'react';
import { X, Compass, TrendingUp, AlertTriangle, Zap, Shield, Loader2, RefreshCw } from 'lucide-react';
import { useFlyoverStore } from '@/store/useFlyoverStore';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import type { LifeCoach } from '@/lib/ai/schemas';

const GOLD = '#C9A84C';
const CARD_BG = 'rgba(9,9,21,0.97)';
const FIELD_BORDER = 'rgba(255,255,255,0.07)';

const INSIGHT_CONFIG = {
  pattern: { icon: TrendingUp, color: '#48CAE4', label: '人生规律', labelEn: 'Pattern' },
  warning: { icon: AlertTriangle, color: '#FBBF24', label: '风险预警', labelEn: 'Warning' },
  opportunity: { icon: Zap, color: '#7CFC00', label: '机会窗口', labelEn: 'Opportunity' },
  strength: { icon: Shield, color: '#C77DFF', label: '核心优势', labelEn: 'Strength' },
} as const;

interface LifeCoachPanelProps { locale: string; }

export function LifeCoachPanel({ locale }: LifeCoachPanelProps) {
  const { isLifeCoachOpen, setLifeCoachOpen } = useFlyoverStore();
  const nodes = useLifeMapStore((s) => s.nodes);
  const profile = useOnboardingStore((s) => s.profile);

  const [coaching, setCoaching] = useState<LifeCoach | null>(null);
  const [loading, setLoading] = useState(false);
  const hasLoaded = useRef(false);
  const isZh = locale !== 'en';

  const loadCoaching = () => {
    if (nodes.length < 5) return;
    setLoading(true);
    fetch('/api/life-coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile, nodes, locale }),
    })
      .then((r) => r.json())
      .then((d) => { if (d.insights) setCoaching(d); })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!isLifeCoachOpen || hasLoaded.current || nodes.length < 5) return;
    hasLoaded.current = true;
    loadCoaching();
  }, [isLifeCoachOpen]);

  if (!isLifeCoachOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(3,3,12,0.85)', backdropFilter: 'blur(4px)' }}>
      <div style={{ background: CARD_BG, border: `1px solid ${FIELD_BORDER}`, borderRadius: 20, width: '90%', maxWidth: 520, maxHeight: '88vh', display: 'flex', flexDirection: 'column', position: 'relative', boxShadow: '0 40px 100px rgba(0,0,0,0.8)' }}>
        {/* Gold hairline */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1, background: `linear-gradient(90deg, transparent, ${GOLD}, transparent)`, borderRadius: '20px 20px 0 0' }} />

        {/* Header */}
        <div style={{ padding: '20px 24px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
          <div className="flex items-center gap-2">
            <Compass size={18} style={{ color: GOLD }} />
            <h2 style={{ color: 'rgba(255,252,245,0.92)', fontSize: 16, fontWeight: 700 }}>
              {isZh ? 'AI 人生教练' : 'AI Life Coach'}
            </h2>
          </div>
          <div className="flex gap-2">
            {coaching && (
              <button onClick={() => { setCoaching(null); hasLoaded.current = false; loadCoaching(); }} style={{ color: 'rgba(255,255,255,0.4)', background: 'none', border: 'none', cursor: 'pointer' }}>
                <RefreshCw size={14} />
              </button>
            )}
            <button onClick={() => setLifeCoachOpen(false)} style={{ color: 'rgba(255,252,245,0.38)', background: 'none', border: 'none', cursor: 'pointer' }}><X size={16} /></button>
          </div>
        </div>

        {/* Content */}
        <div style={{ overflowY: 'auto', padding: '0 24px 24px', flex: 1 }}>
          {loading && (
            <div className="flex items-center justify-center py-12 gap-3" style={{ color: 'rgba(255,255,255,0.4)' }}>
              <Loader2 size={18} className="animate-spin" />
              <span className="text-sm">{isZh ? 'AI 正在分析你的人生模式...' : 'AI is analyzing your life patterns...'}</span>
            </div>
          )}
          {nodes.length < 5 && !loading && (
            <div className="text-center py-12" style={{ color: 'rgba(255,255,255,0.4)', fontSize: 13 }}>
              {isZh ? '至少需要 5 个人生节点才能获得教练洞察' : 'Need at least 5 life nodes for coaching insights'}
            </div>
          )}
          {coaching && !loading && (
            <div className="space-y-4">
              {/* Overall pattern */}
              <div style={{ background: `rgba(201,168,76,0.06)`, border: `1px solid rgba(201,168,76,0.15)`, borderRadius: 12, padding: 14 }}>
                <p style={{ color: 'rgba(255,252,245,0.7)', fontSize: 13, lineHeight: 1.7 }}>
                  {coaching.overallPattern}
                </p>
              </div>

              {/* Insights */}
              {coaching.insights.map((insight, i) => {
                const config = INSIGHT_CONFIG[insight.type];
                const Icon = config.icon;
                return (
                  <div key={i} style={{ background: `${config.color}08`, border: `1px solid ${config.color}20`, borderRadius: 12, padding: 16 }}>
                    <div className="flex items-center gap-2 mb-2">
                      <Icon size={14} style={{ color: config.color }} />
                      <span style={{ color: config.color, fontSize: 11, fontWeight: 600 }}>
                        {isZh ? config.label : config.labelEn}
                      </span>
                      <span style={{ color: 'rgba(255,252,245,0.7)', fontSize: 13, fontWeight: 600 }}>{insight.title}</span>
                    </div>
                    <p style={{ color: 'rgba(255,252,245,0.6)', fontSize: 12, lineHeight: 1.7 }}>{insight.content}</p>
                    {insight.actionable && (
                      <div style={{ marginTop: 10, padding: '8px 12px', background: 'rgba(255,255,255,0.04)', borderRadius: 8 }}>
                        <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: 10 }}>💡 </span>
                        <span style={{ color: 'rgba(255,252,245,0.5)', fontSize: 11 }}>{insight.actionable}</span>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Coaching question */}
              <div className="text-center py-4">
                <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: 11, marginBottom: 6 }}>
                  {isZh ? '今天的反思问题' : "Today's reflection question"}
                </p>
                <p style={{ color: GOLD, fontSize: 14, fontStyle: 'italic' }}>
                  {coaching.coachingQuestion}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
```

### Step 5: 更新 BottomToolbar + page.tsx

BottomToolbar 加按钮（`Compass` icon）：
```tsx
<button
  onClick={() => setLifeCoachOpen(true)}
  disabled={nodes.length < 5}
  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed"
  style={{ background: 'rgba(72,202,228,0.12)', border: '1px solid rgba(72,202,228,0.35)', color: '#48CAE4' }}
  title={isZh ? 'AI 人生教练' : 'Life Coach'}
>
  <Compass size={13} />
</button>
```

page.tsx：
```tsx
import { LifeCoachPanel } from '@/components/ui/LifeCoachPanel';
<LifeCoachPanel locale={locale} />
```

### Step 6: 最终 TypeScript 检查 & Commit

```bash
npx tsc --noEmit
git add src/lib/ai/schemas.ts src/app/api/life-coach/ src/components/ui/LifeCoachPanel.tsx src/store/useFlyoverStore.ts src/components/ui/BottomToolbar.tsx src/app/[locale]/page.tsx
git commit -m "feat: add AI life coach with pattern/warning/opportunity/strength insights"
```

---

## 执行顺序建议

```
Task 1 → Task 2 → Task 3 → Task 4 → Task 5 → Task 6
(独立，可按序执行。Task 3 需要 npx prisma db push)
```

## 注意事项

1. **Task 3 命运交集点**：需要 `npx prisma generate && npx prisma db push` 推送新表，才能开始实现代码。
2. **Task 5 PDF 导出**：使用 `window.print()`，用户在浏览器打印对话框中选择"另存为 PDF"。这是零依赖方案，但需要在 HTTPS 或 localhost 环境下正常工作。
3. **BottomToolbar 按钮过多**：当前工具栏已有约 8 个按钮。实现完 6 个新功能后，BottomToolbar 会超过 10 个按钮。可考虑将知识图谱、全景报告、人生教练合并为一个"更多"下拉菜单，或按功能组分行排列。这是可选的优化步骤。
4. **`nanoid` 可用性**：检查 `node_modules/.bin/nanoid` 是否存在。如不可用，Task 3 Step 2 使用备用的随机字符串生成方式。
