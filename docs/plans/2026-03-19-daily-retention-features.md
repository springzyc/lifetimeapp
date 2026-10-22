# Daily Retention Features — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Ship 4 high-impact daily-retention features that give users a reason to open StarTrace every day.

**Architecture:** All Tier-1 features are pure frontend (localStorage + existing node data), requiring no new API routes. The one new API (`/api/life-pattern`) uses the same AI pattern as existing insight routes. UI components follow the existing modal/panel patterns used throughout the app. No new dependencies needed.

**Tech Stack:** Next.js 14, React, Zustand, TypeScript, Tailwind CSS, localStorage (for streak/visit tracking), existing Claude AI provider pattern (`src/lib/ai/provider.ts`)

**Research doc:** `docs/plans/2026-03-19-daily-retention-research.md`

---

## Overview of Features

| Task | Feature | Psychology | Effort |
|------|---------|-----------|--------|
| 1 | 「N年前的今天」时光回响 | 怀旧触发 — 最高留存 ROI | Low |
| 2 | 连续记录条纹 + 星球密度视觉 | 损失厌恶 + 身份认同 | Low |
| 3 | 「遗忘的星」沉睡节点唤醒 | 可变奖励 + 禀赋效应 | Low |
| 4 | AI 每周人生规律洞察 | AI 个性化 + 禀赋效应 | Medium |

---

## Task 1: 「N年前的今天」时光回响 (On This Day Modal)

**What it does:** On app load (after map is ready), find nodes from N years ago (1/2/3/5/10 years back), show the most important one with an atmospheric modal. Shown once per day per user (localStorage gate). The globe node pulses with a special glow animation while the modal is visible.

**Files:**
- Create: `src/components/ui/OnThisDayModal.tsx`
- Modify: `src/app/[locale]/page.tsx` (mount component)
- Modify: `src/app/globals.css` (add pulse-gold keyframe if not present)

---

### Step 1: Create `OnThisDayModal.tsx`

```tsx
'use client';

import { useEffect, useState } from 'react';
import { X, Clock } from 'lucide-react';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { CATEGORY_COLORS } from '@/types/node';
import type { EraNode } from '@/types/node';

const GOLD = '#C9A84C';
const LOOK_BACK_YEARS = [1, 2, 3, 5, 10];
const STORAGE_KEY = 'starchart_on_this_day_';

function getTodayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function findOnThisDayNode(nodes: EraNode[]): { node: EraNode; yearsAgo: number } | null {
  const currentYear = new Date().getFullYear();
  for (const yearsAgo of LOOK_BACK_YEARS) {
    const targetYear = currentYear - yearsAgo;
    // Find most important node from that year
    const candidates = nodes.filter((n) => n.year === targetYear);
    if (candidates.length === 0) continue;
    const best = candidates.sort((a, b) => b.importance - a.importance)[0];
    return { node: best, yearsAgo };
  }
  return null;
}

interface Props { locale: string; }

export function OnThisDayModal({ locale }: Props) {
  const nodes = useLifeMapStore((s) => s.nodes);
  const step = useOnboardingStore((s) => s.step);
  const [match, setMatch] = useState<{ node: EraNode; yearsAgo: number } | null>(null);
  const [visible, setVisible] = useState(false);

  const isZh = locale !== 'en';

  useEffect(() => {
    if (step !== 'complete' || nodes.length < 2) return;

    const todayKey = STORAGE_KEY + getTodayKey();
    if (localStorage.getItem(todayKey)) return; // already shown today

    // Delay 3s so map has time to settle
    const timer = setTimeout(() => {
      const found = findOnThisDayNode(nodes);
      if (found) {
        setMatch(found);
        setVisible(true);
      }
    }, 3000);

    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, nodes.length]);

  const handleClose = () => {
    setVisible(false);
    localStorage.setItem(STORAGE_KEY + getTodayKey(), '1');
  };

  if (!visible || !match) return null;

  const { node, yearsAgo } = match;
  const color = CATEGORY_COLORS[node.category];
  const title = isZh ? node.title : node.titleEn;
  const city = isZh ? node.city : node.cityEn;

  return (
    <div
      className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 animate-modal-in"
      style={{ width: 'min(92vw, 380px)' }}
    >
      <div
        style={{
          background: 'rgba(7,7,20,0.97)',
          border: `1px solid ${GOLD}30`,
          borderRadius: 20,
          boxShadow: `0 20px 80px rgba(0,0,0,0.7), 0 0 60px ${GOLD}10`,
          overflow: 'hidden',
        }}
      >
        {/* Gold hairline */}
        <div style={{ height: 1, background: `linear-gradient(90deg, transparent, ${GOLD}60, transparent)` }} />

        <div style={{ padding: '16px 18px 18px' }}>
          {/* Header */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div
                style={{
                  width: 32, height: 32, borderRadius: 10,
                  background: `${GOLD}15`, border: `1px solid ${GOLD}35`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                <Clock size={15} style={{ color: GOLD }} />
              </div>
              <div>
                <p style={{ fontSize: 11, color: GOLD, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                  {isZh ? `${yearsAgo} 年前的今天` : `${yearsAgo} year${yearsAgo > 1 ? 's' : ''} ago today`}
                </p>
              </div>
            </div>
            <button
              onClick={handleClose}
              style={{ color: 'rgba(255,255,255,0.3)', background: 'none', border: 'none', cursor: 'pointer', padding: 6 }}
            >
              <X size={14} />
            </button>
          </div>

          {/* Node info */}
          <div
            style={{
              background: `${color}08`,
              border: `1px solid ${color}20`,
              borderRadius: 14,
              padding: '12px 14px',
            }}
          >
            <div className="flex items-start gap-2.5">
              <div
                style={{ width: 8, height: 8, borderRadius: '50%', background: color, boxShadow: `0 0 8px ${color}`, marginTop: 4, flexShrink: 0 }}
              />
              <div>
                <p style={{ fontSize: 15, fontWeight: 700, color: 'rgba(255,252,245,0.92)', lineHeight: 1.4 }}>
                  {title}
                </p>
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', marginTop: 4 }}>
                  {node.year} · {city} · {isZh ? `${node.userAge}岁` : `Age ${node.userAge}`}
                </p>
              </div>
            </div>
          </div>

          {/* CTA */}
          <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.25)', textAlign: 'center', marginTop: 12, lineHeight: 1.6 }}>
            {isZh
              ? '点击关闭后，可在星图中找到这段记忆 ✦'
              : 'Close to find this memory on your star map ✦'}
          </p>
        </div>
      </div>
    </div>
  );
}
```

### Step 2: Mount in `src/app/[locale]/page.tsx`

Add import near the other panel imports:
```tsx
import { OnThisDayModal } from '@/components/ui/OnThisDayModal';
```

Add the component in the JSX return, alongside the other panels (after `<FirstTimeGuide>`):
```tsx
{step === 'complete' && nodes.length >= 2 && (
  <OnThisDayModal locale={locale} />
)}
```

### Step 3: Verify no TypeScript errors

Run:
```bash
npx tsc --noEmit
```
Expected: no errors.

### Step 4: Commit

```bash
git add src/components/ui/OnThisDayModal.tsx src/app/[locale]/page.tsx
git commit -m "feat: add On This Day modal — show most important node from N years ago"
```

---

## Task 2: 连续记录条纹 + 星球密度视觉 (Streak Badge)

**What it does:** Tracks consecutive days a user has added at least one node. Shows a streak badge on the bottom toolbar. Globe gets a subtle "constellation density" effect — nodes pulse slightly brighter when streak ≥ 3. Streak resets if a full calendar day is skipped (not just 24h). Has a one-time "freeze" grace mechanic.

**Files:**
- Create: `src/components/ui/StreakBadge.tsx`
- Create: `src/hooks/useStreak.ts`
- Modify: `src/components/ui/AddMemoryPanel.tsx` (call updateStreak after successful add)
- Modify: `src/components/ui/BottomToolbar.tsx` (render StreakBadge above tab bar)

---

### Step 1: Create `src/hooks/useStreak.ts`

```ts
'use client';

import { useEffect, useState } from 'react';

const KEY_COUNT = 'starchart_streak_count';
const KEY_LAST = 'starchart_streak_last_date'; // YYYY-MM-DD
const KEY_FREEZE = 'starchart_streak_freeze'; // '1' if freeze available

function toDateStr(d = new Date()) {
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

export interface StreakState {
  count: number;
  hasFreezeAvailable: boolean;
  useFreeze: () => void;
  bumpStreak: () => void; // call when user adds a node
}

export function useStreak(): StreakState {
  const [count, setCount] = useState(0);
  const [hasFreezeAvailable, setHasFreezeAvailable] = useState(false);

  useEffect(() => {
    const stored = Number(localStorage.getItem(KEY_COUNT) ?? 0);
    const lastDate = localStorage.getItem(KEY_LAST) ?? '';
    const today = toDateStr();
    const yesterday = toDateStr(new Date(Date.now() - 86400000));
    const freeze = localStorage.getItem(KEY_FREEZE);

    // Grant freeze at streak milestones: 3, 7, 14, 30
    const FREEZE_MILESTONES = [3, 7, 14, 30];
    const shouldGrantFreeze = FREEZE_MILESTONES.includes(stored) && freeze !== '1';

    if (lastDate === today) {
      // Already counted today, just load
      setCount(stored);
    } else if (lastDate === yesterday) {
      // Streak intact — still active, count unchanged until user adds a node today
      setCount(stored);
    } else if (lastDate === '' ) {
      // First time ever
      setCount(0);
    } else {
      // Missed a day — check freeze
      if (freeze === '1') {
        // Use freeze silently, keep streak
        localStorage.setItem(KEY_FREEZE, '');
        localStorage.setItem(KEY_LAST, yesterday); // pretend yesterday was counted
        setCount(stored);
      } else {
        // Reset streak
        localStorage.setItem(KEY_COUNT, '0');
        localStorage.setItem(KEY_LAST, '');
        setCount(0);
      }
    }

    if (shouldGrantFreeze) {
      localStorage.setItem(KEY_FREEZE, '1');
    }
    setHasFreezeAvailable(localStorage.getItem(KEY_FREEZE) === '1');
  }, []);

  const bumpStreak = () => {
    const today = toDateStr();
    const lastDate = localStorage.getItem(KEY_LAST) ?? '';
    if (lastDate === today) return; // already counted today

    const stored = Number(localStorage.getItem(KEY_COUNT) ?? 0);
    const newCount = stored + 1;
    localStorage.setItem(KEY_COUNT, String(newCount));
    localStorage.setItem(KEY_LAST, today);
    setCount(newCount);

    // Grant freeze at milestones
    const FREEZE_MILESTONES = [3, 7, 14, 30];
    if (FREEZE_MILESTONES.includes(newCount)) {
      localStorage.setItem(KEY_FREEZE, '1');
      setHasFreezeAvailable(true);
    }
  };

  const useFreeze = () => {
    localStorage.setItem(KEY_FREEZE, '');
    setHasFreezeAvailable(false);
  };

  return { count, hasFreezeAvailable, useFreeze, bumpStreak };
}
```

### Step 2: Create `src/components/ui/StreakBadge.tsx`

```tsx
'use client';

import { Flame } from 'lucide-react';

const GOLD = '#C9A84C';

interface Props {
  count: number;
  locale: string;
}

export function StreakBadge({ count, locale }: Props) {
  if (count < 1) return null;

  const isZh = locale !== 'en';
  const isHot = count >= 3;

  return (
    <div
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full"
      style={{
        background: isHot ? `${GOLD}15` : 'rgba(255,255,255,0.06)',
        border: `1px solid ${isHot ? GOLD + '35' : 'rgba(255,255,255,0.10)'}`,
      }}
    >
      <Flame
        size={13}
        style={{ color: isHot ? GOLD : 'rgba(255,255,255,0.35)' }}
        className={isHot ? 'animate-pulse' : ''}
      />
      <span style={{ fontSize: 12, fontWeight: 700, color: isHot ? GOLD : 'rgba(255,255,255,0.45)', fontFamily: 'monospace' }}>
        {count}
      </span>
      <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.3)' }}>
        {isZh ? '天连续' : 'day streak'}
      </span>
    </div>
  );
}
```

### Step 3: Expose `bumpStreak` via a simple localStorage event so AddMemoryPanel can call it without prop drilling

In `src/hooks/useStreak.ts`, add a utility export:
```ts
export function bumpStreakDirect() {
  const today = new Date().toISOString().slice(0, 10);
  const lastDate = localStorage.getItem('starchart_streak_last_date') ?? '';
  if (lastDate === today) return;
  const stored = Number(localStorage.getItem('starchart_streak_count') ?? 0);
  const newCount = stored + 1;
  localStorage.setItem('starchart_streak_count', String(newCount));
  localStorage.setItem('starchart_streak_last_date', today);
  const FREEZE_MILESTONES = [3, 7, 14, 30];
  if (FREEZE_MILESTONES.includes(newCount)) {
    localStorage.setItem('starchart_streak_freeze', '1');
  }
  window.dispatchEvent(new Event('starchart_streak_updated'));
}
```

### Step 4: Call `bumpStreakDirect()` in `AddMemoryPanel.tsx` after a successful node add

Find the success handler in `AddMemoryPanel.tsx` where `addNodes([node])` is called. Import and call:
```ts
import { bumpStreakDirect } from '@/hooks/useStreak';
// After addNodes([node]):
bumpStreakDirect();
```

### Step 5: Render `StreakBadge` in `BottomToolbar.tsx`

Import `useStreak` and `StreakBadge`. Add inside the `BottomToolbar` component:
```tsx
import { useStreak } from '@/hooks/useStreak';
import { StreakBadge } from '@/components/ui/StreakBadge';

// Inside BottomToolbar function body:
const { count: streakCount } = useStreak();
```

In the JSX, add the badge row between the branch chips and the flyover progress bar (or above the tab bar):
```tsx
{streakCount >= 1 && (
  <div className="flex justify-center py-1.5" style={{ background: 'rgba(6,6,18,0.6)' }}>
    <StreakBadge count={streakCount} locale={locale} />
  </div>
)}
```

### Step 6: TypeScript check

```bash
npx tsc --noEmit
```
Expected: no errors.

### Step 7: Commit

```bash
git add src/hooks/useStreak.ts src/components/ui/StreakBadge.tsx src/components/ui/AddMemoryPanel.tsx src/components/ui/BottomToolbar.tsx
git commit -m "feat: add streak tracker — consecutive days badge with freeze mechanic"
```

---

## Task 3: 「遗忘的星」沉睡节点唤醒 (Sleeping Memory Revival)

**What it does:** Tracks when each node was last viewed (NodeDetailCard open). After 30 days without a visit, one randomly-chosen "sleeping" node is surfaced as a subtle toast: `「一段记忆在等你 ✦」`. Tapping the toast selects that node and opens its detail card. Shown once per day max.

**Files:**
- Create: `src/components/ui/SleepingMemoryHint.tsx`
- Modify: `src/components/ui/NodeDetailCard.tsx` (write `lastVisited` to localStorage when a node is opened)
- Modify: `src/app/[locale]/page.tsx` (mount component)

---

### Step 1: Add visit-tracking to `NodeDetailCard.tsx`

At the top of the `NodeDetailCard` function body, after the `node` variable is resolved, add:

```tsx
useEffect(() => {
  if (!node) return;
  localStorage.setItem(`starchart_node_visited_${node.id}`, String(Date.now()));
}, [node?.id]);
```

This fires whenever a different node is selected (the component re-mounts because `selectedNodeId` changes).

### Step 2: Create `src/components/ui/SleepingMemoryHint.tsx`

```tsx
'use client';

import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import type { EraNode } from '@/types/node';
import { CATEGORY_COLORS } from '@/types/node';

const STORAGE_KEY = 'starchart_sleeping_shown_';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const SHOW_DELAY_MS = 8000; // 8s after map loads

function getTodayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function findSleepingNode(nodes: EraNode[]): EraNode | null {
  const now = Date.now();
  const sleeping = nodes.filter((n) => {
    const lastVisited = Number(localStorage.getItem(`starchart_node_visited_${n.id}`) ?? 0);
    return lastVisited === 0 || (now - lastVisited) > THIRTY_DAYS_MS;
  });
  if (sleeping.length === 0) return null;
  // Pick a random one weighted by importance
  const sorted = sleeping.sort((a, b) => b.importance - a.importance);
  // Top 5 candidates, random pick
  const candidates = sorted.slice(0, 5);
  return candidates[Math.floor(Math.random() * candidates.length)];
}

interface Props { locale: string; }

export function SleepingMemoryHint({ locale }: Props) {
  const nodes = useLifeMapStore((s) => s.nodes);
  const setSelectedNode = useLifeMapStore((s) => s.setSelectedNode);
  const step = useOnboardingStore((s) => s.step);
  const [sleeper, setSleeper] = useState<EraNode | null>(null);
  const [visible, setVisible] = useState(false);

  const isZh = locale !== 'en';

  useEffect(() => {
    if (step !== 'complete' || nodes.length < 5) return;

    const todayKey = STORAGE_KEY + getTodayKey();
    if (localStorage.getItem(todayKey)) return;

    const timer = setTimeout(() => {
      const found = findSleepingNode(nodes);
      if (found) {
        setSleeper(found);
        setVisible(true);
      }
    }, SHOW_DELAY_MS);

    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, nodes.length]);

  if (!visible || !sleeper) return null;

  const color = CATEGORY_COLORS[sleeper.category];
  const title = isZh ? sleeper.title : sleeper.titleEn;

  const handleClick = () => {
    setSelectedNode(sleeper.id);
    setVisible(false);
    localStorage.setItem(STORAGE_KEY + getTodayKey(), '1');
  };

  const handleDismiss = () => {
    setVisible(false);
    localStorage.setItem(STORAGE_KEY + getTodayKey(), '1');
  };

  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 z-50 animate-modal-in cursor-pointer"
      style={{ bottom: 88, width: 'min(92vw, 340px)' }}
      onClick={handleClick}
    >
      <div
        style={{
          background: 'rgba(7,7,20,0.96)',
          border: `1px solid ${color}25`,
          borderRadius: 16,
          padding: '12px 14px',
          boxShadow: `0 8px 40px rgba(0,0,0,0.6), 0 0 40px ${color}08`,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <Sparkles size={16} style={{ color, flexShrink: 0 }} className="animate-pulse" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', marginBottom: 2 }}>
            {isZh ? '一段记忆在等你 ✦' : 'A memory is waiting for you ✦'}
          </p>
          <p style={{ fontSize: 13, color: 'rgba(255,252,245,0.85)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {title}
          </p>
          <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', marginTop: 1 }}>
            {sleeper.year} · {isZh ? sleeper.city : sleeper.cityEn}
          </p>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); handleDismiss(); }}
          style={{ color: 'rgba(255,255,255,0.25)', background: 'none', border: 'none', cursor: 'pointer', padding: '0 4px', fontSize: 16, lineHeight: 1 }}
        >
          ×
        </button>
      </div>
    </div>
  );
}
```

### Step 3: Mount in `src/app/[locale]/page.tsx`

```tsx
import { SleepingMemoryHint } from '@/components/ui/SleepingMemoryHint';

// In JSX:
{step === 'complete' && nodes.length >= 5 && (
  <SleepingMemoryHint locale={locale} />
)}
```

### Step 4: TypeScript check

```bash
npx tsc --noEmit
```

### Step 5: Commit

```bash
git add src/components/ui/SleepingMemoryHint.tsx src/components/ui/NodeDetailCard.tsx src/app/[locale]/page.tsx
git commit -m "feat: add sleeping memory revival — surface nodes not visited in 30+ days"
```

---

## Task 4: AI 每周人生规律洞察 (Weekly Life Pattern Insight)

**What it does:** AI analyzes the user's nodes and returns 1 non-obvious life pattern (e.g., "你4次重大转折都发生在离开某座城市之后"). Shown as a dismissable banner once per week. New API route follows the exact same pattern as `/api/life-insight`.

**Files:**
- Create: `src/app/api/life-pattern/route.ts`
- Create: `src/components/ui/WeeklyInsightBanner.tsx`
- Modify: `src/app/[locale]/page.tsx` (mount component)

---

### Step 1: Create `src/app/api/life-pattern/route.ts`

```ts
import { NextRequest, NextResponse } from 'next/server';
import { getAIModel } from '@/lib/ai/provider';
import { generateJSON } from '@/lib/ai/generateJSON';
import { z } from 'zod';

const schema = z.object({
  pattern: z.string(),        // 1-2 sentence insight in the requested language
  patternEn: z.string(),      // English version always
  emoji: z.string(),          // single emoji representing the pattern
});

const MAX_NODES = 80;
const CURRENT_YEAR = new Date().getFullYear();

export async function POST(req: NextRequest) {
  const { nodes, birthYear, locale } = await req.json();

  if (!Array.isArray(nodes) || nodes.length < 5) {
    return NextResponse.json({ error: 'Need at least 5 nodes' }, { status: 400 });
  }
  if (!birthYear || birthYear < 1900 || birthYear >= CURRENT_YEAR) {
    return NextResponse.json({ error: 'Invalid birthYear' }, { status: 400 });
  }

  const isZh = locale !== 'en';
  const model = getAIModel();

  type RawNode = { year: unknown; city: unknown; category: unknown; emotionalTone: unknown; importance: unknown };
  const nodeSummary = (nodes as RawNode[])
    .slice(0, MAX_NODES)
    .sort((a, b) => Number(a.year) - Number(b.year))
    .map((n) => `${Number(n.year)}: ${String(n.city).slice(0, 30)} (${String(n.category)}, ${String(n.emotionalTone)}, importance=${Number(n.importance)})`)
    .join('\n');

  const systemZh = `你是一位人生轨迹分析师。用户已记录了多个人生节点。
请从中发现一条用户自己可能没有意识到的、真实存在于数据中的规律或模式。
要有洞察力，不要泛泛而谈。不要给建议，只说发现。用中文回复。
输出格式（严格JSON）：{"pattern":"...","patternEn":"...","emoji":"..."}`;

  const systemEn = `You are a life trajectory analyst. The user has logged multiple life nodes.
Find ONE non-obvious pattern or regularity that actually exists in the data — something the user likely hasn't noticed themselves.
Be insightful and specific. Do not give advice, only describe the discovery.
Output format (strict JSON): {"pattern":"...","patternEn":"...","emoji":"..."}`;

  const prompt = `用户出生年份：${birthYear}，当前年份：${CURRENT_YEAR}\n\n节点数据：\n${nodeSummary}`;

  try {
    const result = await generateJSON({ model, schema, system: isZh ? systemZh : systemEn, prompt });
    return NextResponse.json(result);
  } catch (e) {
    console.error('[life-pattern]', e);
    return NextResponse.json({ error: 'Generation failed' }, { status: 500 });
  }
}
```

### Step 2: Create `src/components/ui/WeeklyInsightBanner.tsx`

```tsx
'use client';

import { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';

const GOLD = '#C9A84C';
const STORAGE_KEY = 'starchart_weekly_insight_';

function getWeekKey() {
  const d = new Date();
  const week = Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 1).getTime()) / (7 * 86400000));
  return `${d.getFullYear()}-W${week}`;
}

interface InsightData { pattern: string; patternEn: string; emoji: string; }

interface Props { locale: string; }

export function WeeklyInsightBanner({ locale }: Props) {
  const nodes = useLifeMapStore((s) => s.nodes);
  const profile = useOnboardingStore((s) => s.profile);
  const step = useOnboardingStore((s) => s.step);
  const [insight, setInsight] = useState<InsightData | null>(null);
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  const isZh = locale !== 'en';

  useEffect(() => {
    if (step !== 'complete' || nodes.length < 5 || !profile?.birthYear) return;

    const weekKey = STORAGE_KEY + getWeekKey();
    const cached = localStorage.getItem(weekKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached) as InsightData;
        setInsight(parsed);
        setVisible(true);
        return;
      } catch { /* re-fetch */ }
    }

    // Show after 12s delay (after other modals have cleared)
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/life-pattern', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nodes: nodes.map((n) => ({
              year: n.year, city: n.city, category: n.category,
              emotionalTone: n.emotionalTone, importance: n.importance,
            })),
            birthYear: profile.birthYear,
            locale,
          }),
        });
        if (!res.ok) return;
        const data = await res.json() as InsightData;
        localStorage.setItem(weekKey, JSON.stringify(data));
        setInsight(data);
        setVisible(true);
      } catch { /* silent */ }
      finally { setLoading(false); }
    }, 12000);

    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, nodes.length]);

  if (loading || !visible || !insight) return null;

  const text = isZh ? insight.pattern : insight.patternEn;

  return (
    <div
      className="fixed top-4 left-1/2 -translate-x-1/2 z-50 animate-modal-in"
      style={{ width: 'min(92vw, 400px)' }}
    >
      <div
        style={{
          background: 'rgba(7,7,20,0.97)',
          border: `1px solid ${GOLD}30`,
          borderRadius: 18,
          padding: '14px 16px',
          boxShadow: `0 20px 60px rgba(0,0,0,0.6), 0 0 60px ${GOLD}08`,
        }}
      >
        <div className="flex items-start gap-3">
          <div style={{ fontSize: 22, lineHeight: 1, flexShrink: 0, marginTop: 1 }}>
            {insight.emoji}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontSize: 11, color: GOLD, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 4 }}>
              <Sparkles size={10} style={{ display: 'inline', marginRight: 4 }} />
              {isZh ? '本周人生洞察' : 'Weekly Life Insight'}
            </p>
            <p style={{ fontSize: 13, color: 'rgba(255,252,245,0.82)', lineHeight: 1.7 }}>
              {text}
            </p>
          </div>
          <button
            onClick={() => setVisible(false)}
            style={{ color: 'rgba(255,255,255,0.25)', background: 'none', border: 'none', cursor: 'pointer', padding: 4, flexShrink: 0 }}
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
```

### Step 3: Mount in `src/app/[locale]/page.tsx`

```tsx
import { WeeklyInsightBanner } from '@/components/ui/WeeklyInsightBanner';

// In JSX:
{step === 'complete' && nodes.length >= 5 && (
  <WeeklyInsightBanner locale={locale} />
)}
```

### Step 4: TypeScript check

```bash
npx tsc --noEmit
```
Expected: no errors.

### Step 5: Commit

```bash
git add src/app/api/life-pattern/route.ts src/components/ui/WeeklyInsightBanner.tsx src/app/[locale]/page.tsx
git commit -m "feat: add weekly life pattern insight — AI discovers non-obvious patterns from node history"
```

---

## Final: TypeScript check + manual smoke test

### Step 1: Full TypeScript check
```bash
npx tsc --noEmit
```
Expected: 0 errors.

### Step 2: Manual test checklist (run `npm run dev`)

**OnThisDayModal:**
- [ ] With 2+ nodes from past years: modal appears after 3s with correct year info
- [ ] Closing modal sets localStorage key; re-loading page today does NOT show it again
- [ ] With no nodes from past years: modal never appears

**StreakBadge:**
- [ ] Adding a memory increments streak count
- [ ] Badge appears above tab bar when streak ≥ 1
- [ ] Badge glows gold with flame icon when streak ≥ 3
- [ ] Simulating date change (edit localStorage `starchart_streak_last_date` to yesterday): badge count stays on load
- [ ] Simulating gap (set date to 2 days ago, no freeze): streak resets to 0

**SleepingMemoryHint:**
- [ ] With 5+ nodes where none have been visited (fresh localStorage): hint appears after 8s
- [ ] Clicking hint selects the node and opens NodeDetailCard
- [ ] Dismissing sets localStorage key; hint does NOT re-appear today
- [ ] Opening NodeDetailCard writes `starchart_node_visited_${id}` to localStorage

**WeeklyInsightBanner:**
- [ ] With 5+ nodes: banner appears after 12s (or immediately if cached)
- [ ] Banner text is specific and references the actual node data
- [ ] Closing banner persists dismissal within same session
- [ ] Refreshing page with same week key: loads from localStorage cache (no new API call)

### Step 3: Final commit

```bash
git add -p  # stage any remaining changes
git commit -m "feat: daily retention features complete — On This Day, streaks, sleeping memory, weekly insight"
```
