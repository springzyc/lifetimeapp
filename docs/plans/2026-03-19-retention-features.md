# Retention & Attraction Features Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement 6 features to increase user attraction and retention: first-time guide, share link for destiny intersection, memory add celebration, "branch from here" shortcut, life report share card, and time capsule.

**Architecture:** All features are pure frontend except Task 2 (adds URL param handling to page.tsx). Tasks are independent — each touches a specific component/store with minimal cross-cutting concerns.

**Tech Stack:** Next.js 14, React, Zustand, Tailwind/inline styles, html2canvas (already installed), TypeScript.

---

## Task 1: 首次引导 Overlay (First-time guide)

**Goal:** After the map loads for the first time, show a 3-step tooltip guide teaching core interactions. Dismissed state stored in localStorage. Never shown again after dismissed.

**Files:**
- Create: `src/components/ui/FirstTimeGuide.tsx`
- Modify: `src/app/[locale]/page.tsx` (add `<FirstTimeGuide>`)

**Step 1: Create FirstTimeGuide component**

```tsx
// src/components/ui/FirstTimeGuide.tsx
'use client';
import { useState, useEffect } from 'react';

const STORAGE_KEY = 'starchart_guide_seen';

const STEPS_ZH = [
  { icon: '✦', title: '点击星点', desc: '点击任意节点球，查看记忆详情' },
  { icon: '⟳', title: '拖动视角', desc: '拖动旋转星图，双指缩放' },
  { icon: '+', title: '添加记忆', desc: '点击下方 ✦ 按钮，种下你自己的记忆' },
];

const STEPS_EN = [
  { icon: '✦', title: 'Tap a star', desc: 'Tap any node sphere to explore the memory' },
  { icon: '⟳', title: 'Drag to orbit', desc: 'Drag to rotate the map, pinch to zoom' },
  { icon: '+', title: 'Add memory', desc: 'Tap ✦ below to plant your own memories' },
];

interface Props { locale: string; }

export function FirstTimeGuide({ locale }: Props) {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);
  const isZh = locale !== 'en';
  const steps = isZh ? STEPS_ZH : STEPS_EN;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!localStorage.getItem(STORAGE_KEY)) {
      // Small delay so the 3D map renders first
      const t = setTimeout(() => setVisible(true), 1200);
      return () => clearTimeout(t);
    }
  }, []);

  const handleNext = () => {
    if (step < steps.length - 1) {
      setStep((s) => s + 1);
    } else {
      dismiss();
    }
  };

  const dismiss = () => {
    localStorage.setItem(STORAGE_KEY, '1');
    setVisible(false);
  };

  if (!visible) return null;

  const current = steps[step];

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-none"
      style={{ background: 'rgba(3,3,12,0.55)' }}
    >
      {/* Guide card — bottom center, above toolbar */}
      <div
        className="absolute left-1/2 pointer-events-auto"
        style={{
          bottom: 'calc(72px + env(safe-area-inset-bottom))',
          transform: 'translateX(-50%)',
          width: 'min(90vw, 340px)',
          background: 'rgba(7,7,20,0.97)',
          border: '1px solid rgba(255,255,255,0.10)',
          borderRadius: 20,
          padding: '20px 22px 18px',
          boxShadow: '0 20px 60px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.04) inset',
          animation: 'fadeIn 0.4s ease',
        }}
      >
        {/* Step indicator */}
        <div className="flex items-center gap-1.5 mb-3">
          {steps.map((_, i) => (
            <div
              key={i}
              className="rounded-full transition-all"
              style={{
                width: i === step ? 18 : 6,
                height: 6,
                background: i === step ? '#C9A84C' : 'rgba(255,255,255,0.15)',
              }}
            />
          ))}
          <button
            onClick={dismiss}
            className="ml-auto text-[11px]"
            style={{ color: 'rgba(255,255,255,0.25)', background: 'none', border: 'none', cursor: 'pointer' }}
          >
            {isZh ? '跳过' : 'Skip'}
          </button>
        </div>

        {/* Content */}
        <div className="flex items-start gap-4">
          <div
            className="flex-shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center text-lg"
            style={{ background: 'rgba(201,168,76,0.12)', border: '1px solid rgba(201,168,76,0.25)', color: '#C9A84C' }}
          >
            {current.icon}
          </div>
          <div className="flex-1">
            <div className="text-[15px] font-semibold mb-0.5" style={{ color: 'rgba(255,252,245,0.92)' }}>
              {current.title}
            </div>
            <div className="text-[13px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.45)' }}>
              {current.desc}
            </div>
          </div>
        </div>

        {/* Next button */}
        <button
          onClick={handleNext}
          className="w-full mt-4 py-2.5 rounded-2xl text-[13px] font-semibold transition-all active:scale-95"
          style={{
            background: 'linear-gradient(135deg, rgba(201,168,76,0.85), rgba(201,168,76,0.65))',
            color: '#1a1400',
          }}
        >
          {step < steps.length - 1
            ? (isZh ? '下一步 →' : 'Next →')
            : (isZh ? '开始探索 ✦' : 'Start Exploring ✦')}
        </button>
      </div>
    </div>
  );
}
```

**Step 2: Mount in page.tsx**

In `src/app/[locale]/page.tsx`, add import and render:
```tsx
import { FirstTimeGuide } from '@/components/ui/FirstTimeGuide';
// ...
// Only show guide when map is ready and has nodes
{step === 'complete' && nodes.length > 0 && <FirstTimeGuide locale={locale} />}
```
Place this just before `</div>` closing the root container.

**Step 3: Verify TypeScript**
```bash
cd /Users/zyc/ai-work/lifetimeapp && npx tsc --noEmit 2>&1 | head -30
```

---

## Task 2: 命运交叉分享链接 (Destiny intersection share link)

**Goal:** Instead of manually sharing an 8-character code, users get a one-click shareable URL. When a recipient opens the URL, the intersection panel auto-opens with the code pre-filled.

**Files:**
- Modify: `src/components/ui/DestinyIntersectionPanel.tsx` (add share link display)
- Modify: `src/app/[locale]/page.tsx` (read `?join=CODE` param on mount, auto-open panel)

**Step 1: Update DestinyIntersectionPanel invite display**

In the `mode === 'invite'` section of `DestinyIntersectionPanel.tsx`, after the copy-code button, add a "Copy Share Link" button:

```tsx
// After the existing "复制邀请码" button, add:
const shareUrl = typeof window !== 'undefined'
  ? `${window.location.origin}${window.location.pathname}?join=${inviteCode}`
  : '';

const handleCopyLink = () => {
  navigator.clipboard.writeText(shareUrl).then(() => {
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  });
};
```

Replace the existing `handleCopy` and the buttons in invite mode with:
```tsx
{/* Code display — unchanged */}
<div style={{ width: '100%', padding: '20px 0', background: `radial-gradient(ellipse, ${PINK}10 0%, transparent 70%)`, border: `1px solid ${PINK}25`, borderRadius: 16 }}>
  <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: '0.3em', color: PINK, fontFamily: 'monospace' }}>
    {inviteCode}
  </div>
</div>

{/* Two buttons: copy code + copy link */}
<div style={{ display: 'flex', gap: 8, width: '100%' }}>
  <button
    onClick={() => { navigator.clipboard.writeText(inviteCode); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
    style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px 14px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, color: 'rgba(255,255,255,0.5)', fontSize: 12, cursor: 'pointer' }}
  >
    {copied ? <Check size={13} style={{ color: '#4ADE80' }} /> : <Copy size={13} />}
    {isZh ? '复制邀请码' : 'Copy Code'}
  </button>
  <button
    onClick={handleCopyLink}
    style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px 14px', background: `${PINK}15`, border: `1px solid ${PINK}30`, borderRadius: 10, color: PINK, fontSize: 12, cursor: 'pointer' }}
  >
    <Share size={13} />
    {isZh ? '复制链接' : 'Copy Link'}
  </button>
</div>
```

Also add `Share` to the lucide import: `import { X, Heart, Copy, Check, Search, Loader2, Share } from 'lucide-react';`

Add `const [copiedLink, setCopiedLink] = useState(false);` state.

**Step 2: Handle `?join=CODE` in page.tsx**

```tsx
// In page.tsx, add useEffect to read URL param on mount:
import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation'; // needs Suspense boundary

// Actually simpler — read window.location.search directly in useEffect:
useEffect(() => {
  const params = new URLSearchParams(window.location.search);
  const joinCode = params.get('join');
  if (joinCode) {
    // Store the pre-fill code in a ref/store, then open intersection panel
    useFlyoverStore.getState().setIntersectionOpen(true);
    useFlyoverStore.getState().setJoinCode(joinCode);
    // Clean the URL without refresh
    window.history.replaceState({}, '', window.location.pathname);
  }
}, []);
```

Add `joinCode: string; setJoinCode: (v: string) => void;` to `useFlyoverStore.ts`.

In `DestinyIntersectionPanel.tsx`, read the joinCode from store on mount:
```tsx
const joinCode = useFlyoverStore((s) => s.joinCode);
const setJoinCode = useFlyoverStore((s) => s.setJoinCode);

useEffect(() => {
  if (joinCode) {
    setInputCode(joinCode);
    setJoinCode(''); // consume it
  }
}, [joinCode]);
```

**Step 3: TypeScript check**
```bash
cd /Users/zyc/ai-work/lifetimeapp && npx tsc --noEmit 2>&1 | head -30
```

---

## Task 3: 添加记忆仪式感动画 (Memory add celebration)

**Goal:** When a user successfully adds a memory, a brief "star birth" sparkle animation plays — a star expands from the bottom center and fades up. This provides satisfying feedback for the action.

**Files:**
- Create: `src/components/ui/MemoryCelebration.tsx`
- Modify: `src/components/ui/AddMemoryPanel.tsx` (trigger after success)
- Modify: `src/app/globals.css` (keyframes)

**Step 1: Add keyframes to globals.css**

```css
/* Memory add celebration */
@keyframes star-birth {
  0%   { opacity: 0; transform: translate(-50%, 0) scale(0.2); }
  30%  { opacity: 1; transform: translate(-50%, -20px) scale(1.2); }
  100% { opacity: 0; transform: translate(-50%, -80px) scale(0.6); }
}
@keyframes sparkle-out {
  0%   { opacity: 0.8; transform: translate(var(--dx), var(--dy)) scale(1); }
  100% { opacity: 0; transform: translate(calc(var(--dx) * 3), calc(var(--dy) * 3)) scale(0); }
}
```

**Step 2: Create MemoryCelebration component**

```tsx
// src/components/ui/MemoryCelebration.tsx
'use client';
import { useEffect, useState } from 'react';

interface Props {
  isZh: boolean;
  onDone: () => void;
}

const SPARKS = [
  { dx: '-28px', dy: '-35px' }, { dx: '30px', dy: '-40px' },
  { dx: '-45px', dy: '-15px' }, { dx: '48px', dy: '-10px' },
  { dx: '-18px', dy: '-55px' }, { dx: '22px', dy: '-52px' },
];

export function MemoryCelebration({ isZh, onDone }: Props) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => { setVisible(false); onDone(); }, 1800);
    return () => clearTimeout(t);
  }, [onDone]);

  if (!visible) return null;

  return (
    <div
      className="fixed z-[60] pointer-events-none"
      style={{ bottom: 'calc(80px + env(safe-area-inset-bottom))', left: '50%' }}
    >
      {/* Central star */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          animation: 'star-birth 1.4s ease-out forwards',
          fontSize: 28,
          lineHeight: 1,
          filter: 'drop-shadow(0 0 12px rgba(201,168,76,0.9))',
        }}
      >
        ✦
      </div>

      {/* Spark particles */}
      {SPARKS.map((s, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: 0,
            bottom: 0,
            width: 5,
            height: 5,
            borderRadius: '50%',
            background: i % 2 === 0 ? '#C9A84C' : '#FFF5CC',
            animation: `sparkle-out 0.9s ease-out ${i * 0.07}s forwards`,
            '--dx': s.dx,
            '--dy': s.dy,
          } as React.CSSProperties}
        />
      ))}

      {/* Success toast */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          bottom: -36,
          transform: 'translateX(-50%)',
          whiteSpace: 'nowrap',
          fontSize: 12,
          fontWeight: 500,
          color: '#C9A84C',
          animation: 'fadeIn 0.3s ease 0.3s both',
          background: 'rgba(7,7,20,0.88)',
          padding: '4px 12px',
          borderRadius: 20,
          border: '1px solid rgba(201,168,76,0.25)',
        }}
      >
        {isZh ? '已加入你的星图 ✦' : 'Added to your star map ✦'}
      </div>
    </div>
  );
}
```

**Step 3: Trigger in AddMemoryPanel**

Find the `handleSubmit` function in `AddMemoryPanel.tsx`. After `addNodes(...)` is called and before `setAddMemoryOpen(false)`, show the celebration:

Add state: `const [showCelebration, setShowCelebration] = useState(false);`

After `addNodes(...)` call:
```tsx
setShowCelebration(true);
// Delay closing the panel until celebration plays
setTimeout(() => {
  setAddMemoryOpen(false);
  setText('');
  setImageFile(null);
  setImagePreview(null);
}, 1600);
```

Remove the direct `setAddMemoryOpen(false)` call after addNodes.

Render in the component's return:
```tsx
{showCelebration && (
  <MemoryCelebration isZh={isZh} onDone={() => setShowCelebration(false)} />
)}
```

Import `MemoryCelebration` at top.

**Step 4: TypeScript check**
```bash
cd /Users/zyc/ai-work/lifetimeapp && npx tsc --noEmit 2>&1 | head -30
```

---

## Task 4: NodeDetailCard "从这里分叉" (Branch from this node)

**Goal:** Add a "从这里分叉 →" button to NodeDetailCard that opens the ParallelLifePanel with the current node pre-selected as anchor. This dramatically improves feature discoverability.

**Files:**
- Modify: `src/store/useBranchStore.ts` (add `parallelAnchorNodeId`)
- Modify: `src/components/ui/NodeDetailCard.tsx` (add branch button)
- Modify: `src/components/ui/ParallelLifePanel.tsx` (read + apply anchor on open)

**Step 1: Add parallelAnchorNodeId to BranchStore**

```ts
// In useBranchStore.ts, add to interface:
parallelAnchorNodeId: string | null;
setParallelAnchorNodeId: (id: string | null) => void;

// In initial state:
parallelAnchorNodeId: null,

// In actions:
setParallelAnchorNodeId: (id) => set({ parallelAnchorNodeId: id }),

// In reset():
parallelAnchorNodeId: null,
```

**Step 2: Add button to NodeDetailCard**

In `NodeDetailCard.tsx`, add to imports:
```tsx
import { GitBranch } from 'lucide-react';
import { useBranchStore } from '@/store/useBranchStore';
```

Add to component body:
```tsx
const { setParallelPanelOpen, setParallelAnchorNodeId } = useBranchStore();

const handleBranchFrom = () => {
  setSelectedNode(null); // close detail card
  setParallelAnchorNodeId(node.id);
  setParallelPanelOpen(true);
};
```

Add the button in the footer area (after the Prev/Next navigation block):
```tsx
{/* Branch from this node */}
<div className="px-3 pb-3">
  <button
    onClick={handleBranchFrom}
    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl text-[12px] font-medium transition-all active:scale-95"
    style={{
      background: 'rgba(159,122,234,0.10)',
      border: '1px solid rgba(159,122,234,0.25)',
      color: 'rgba(159,122,234,0.85)',
    }}
    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(159,122,234,0.18)'; }}
    onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(159,122,234,0.10)'; }}
  >
    <GitBranch size={13} />
    {isEn ? 'Branch from here →' : '从这里分叉 →'}
  </button>
</div>
```

**Step 3: Read anchor in ParallelLifePanel**

In `ParallelLifePanel.tsx`, add:
```tsx
const { parallelAnchorNodeId, setParallelAnchorNodeId } = useBranchStore();

// When panel opens and anchor is set, auto-select that node:
useEffect(() => {
  if (isParallelPanelOpen && parallelAnchorNodeId) {
    const anchor = nodes.find((n) => n.id === parallelAnchorNodeId);
    if (anchor) {
      setSelectedNode(anchor);
      setStep('input');
    }
    setParallelAnchorNodeId(null); // consume
  }
}, [isParallelPanelOpen, parallelAnchorNodeId]);
```

Import `useEffect` if not already imported.

**Step 4: TypeScript check**
```bash
cd /Users/zyc/ai-work/lifetimeapp && npx tsc --noEmit 2>&1 | head -30
```

---

## Task 5: 生命报告分享卡片 (Life report share card)

**Goal:** In LifeReportPanel AI tab, add a "分享" button. When clicked, renders a beautiful off-screen card using html2canvas and triggers a download as PNG. The card shows the AI-generated opening line with StarTrace branding.

**Files:**
- Modify: `src/components/ui/LifeReportPanel.tsx` (add share card + download logic)

**Step 1: Read the full LifeReportPanel to find the AI narrative section**

```bash
grep -n "openingLine\|narrative\|aiReport\|Share\|Download" /Users/zyc/ai-work/lifetimeapp/src/components/ui/LifeReportPanel.tsx | head -30
```

**Step 2: Add share card markup and download function**

At the top of `LifeReportPanel.tsx`, add:
```tsx
import html2canvas from 'html2canvas';
import { useRef } from 'react'; // already imported
```

Add a ref for the share card element and a handler:
```tsx
const shareCardRef = useRef<HTMLDivElement>(null);

const handleShare = async () => {
  if (!shareCardRef.current || !aiReport) return;
  try {
    const canvas = await html2canvas(shareCardRef.current, {
      backgroundColor: null,
      scale: 2,
      useCORS: true,
    });
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-star-trace.png';
    a.click();
  } catch (e) {
    console.error('[share card]', e);
  }
};
```

**Step 3: Add hidden share card + visible share button**

In the AI tab section, after the narrative paragraph, add:

```tsx
{/* Share button */}
<button
  onClick={handleShare}
  className="flex items-center gap-2 text-[12px] px-4 py-2 rounded-2xl transition-all"
  style={{
    background: 'rgba(201,168,76,0.10)',
    border: '1px solid rgba(201,168,76,0.25)',
    color: '#C9A84C',
    marginTop: 12,
  }}
>
  <Share2 size={13} />
  {isZh ? '生成分享卡片' : 'Share as Image'}
</button>

{/* Off-screen share card — rendered but hidden for html2canvas */}
{aiReport && (
  <div
    ref={shareCardRef}
    style={{
      position: 'fixed',
      left: -9999,
      top: 0,
      width: 375,
      padding: '40px 32px',
      background: 'linear-gradient(135deg, #0a0515 0%, #050510 50%, #0d0a1a 100%)',
      fontFamily: 'system-ui, sans-serif',
    }}
  >
    {/* Stars */}
    {[...Array(12)].map((_, i) => (
      <div key={i} style={{
        position: 'absolute',
        width: 2, height: 2, borderRadius: '50%',
        background: 'rgba(255,255,255,0.4)',
        top: `${(i * 37 + 8) % 90}%`,
        left: `${(i * 53 + 12) % 88}%`,
      }} />
    ))}
    {/* Brand */}
    <div style={{ color: 'rgba(201,168,76,0.7)', fontSize: 11, letterSpacing: '0.25em', marginBottom: 28, textTransform: 'uppercase' }}>
      StarTrace 星迹
    </div>
    {/* Opening line */}
    <div style={{ color: 'rgba(255,252,245,0.92)', fontSize: 18, lineHeight: 1.65, fontWeight: 500, marginBottom: 24 }}>
      "{isZh ? aiReport.openingLine : (aiReport.openingLineEn ?? aiReport.openingLine)}"
    </div>
    {/* Profile */}
    {profile && (
      <div style={{ color: 'rgba(201,168,76,0.55)', fontSize: 12, letterSpacing: '0.08em' }}>
        {profile.birthYear} · {profile.birthCity} → {profile.currentCity}
      </div>
    )}
    {/* Footer */}
    <div style={{ marginTop: 32, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.07)', color: 'rgba(255,255,255,0.2)', fontSize: 10, letterSpacing: '0.06em' }}>
      starchart.app
    </div>
  </div>
)}
```

`Share2` is already imported in LifeReportPanel. Check imports and add `useRef` if missing.

**Step 4: Find the openingLineEn field in the AI schema**

```bash
grep -n "openingLine" /Users/zyc/ai-work/lifetimeapp/src/lib/ai/schemas.ts
```

Adjust the field name in the share card to match what the schema actually returns.

**Step 5: TypeScript check**
```bash
cd /Users/zyc/ai-work/lifetimeapp && npx tsc --noEmit 2>&1 | head -30
```

---

## Task 6: 时间胶囊 (Time Capsule)

**Goal:** Users write a message to their future self, choose an unlock year, and it's stored as a special node. The node renders as a gold capsule in the 3D map. Before the unlock year, it shows as "sealed"; after, the message is revealed.

**Files:**
- Modify: `src/types/node.ts` (add optional `capsule` field to EraNode)
- Create: `src/components/ui/TimeCapsulePanel.tsx`
- Modify: `src/store/useFlyoverStore.ts` (add `isTimeCapsuleOpen`)
- Modify: `src/components/three/CityNode.tsx` (capsule visual style)
- Modify: `src/components/ui/BottomToolbar.tsx` (add entry point)
- Modify: `src/app/[locale]/page.tsx` (mount panel)

**Step 1: Add `capsule` field to EraNode type**

```ts
// In src/types/node.ts, add to EraNode interface:
capsule?: boolean; // true = time capsule node (renders differently in 3D)
capsuleUnlockYear?: number; // year the capsule "opens"
```

**Step 2: Add store field**

In `useFlyoverStore.ts`:
```ts
// Add to interface:
isTimeCapsuleOpen: boolean;
setTimeCapsuleOpen: (v: boolean) => void;

// In initial state:
isTimeCapsuleOpen: false,

// In actions:
setTimeCapsuleOpen: (v) => set({ isTimeCapsuleOpen: v }),

// In reset():
isTimeCapsuleOpen: false,
```

**Step 3: Create TimeCapsulePanel**

```tsx
// src/components/ui/TimeCapsulePanel.tsx
'use client';
import { useState } from 'react';
import { X, Clock } from 'lucide-react';
import { useFlyoverStore } from '@/store/useFlyoverStore';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { geoToScene } from '@/lib/geo/coordinates';
import { uid } from '@/lib/uid';

const GOLD = '#C9A84C';
const CAPSULE_COLOR = '#FFD700';
const CURRENT_YEAR = new Date().getFullYear();

interface Props { locale: string; }

export function TimeCapsulePanel({ locale }: Props) {
  const { isTimeCapsuleOpen, setTimeCapsuleOpen } = useFlyoverStore();
  const { addNodes, centerLat, centerLng } = useLifeMapStore();
  const profile = useOnboardingStore((s) => s.profile);

  const [message, setMessage] = useState('');
  const [unlockYear, setUnlockYear] = useState(CURRENT_YEAR + 5);
  const [saved, setSaved] = useState(false);

  const isZh = locale !== 'en';

  if (!isTimeCapsuleOpen) return null;

  const handleSave = () => {
    if (!message.trim() || !profile) return;

    const lat = profile.currentLat ?? 0;
    const lng = profile.currentLng ?? 0;

    const node = {
      id: uid(),
      title: isZh ? `⏰ 时间胶囊 ${unlockYear}` : `⏰ Time Capsule ${unlockYear}`,
      titleEn: `⏰ Time Capsule ${unlockYear}`,
      description: message.trim(),
      descriptionEn: message.trim(),
      year: unlockYear,
      userAge: unlockYear - profile.birthYear,
      city: profile.currentCity,
      cityEn: profile.currentCity,
      lat,
      lng,
      category: 'personal' as const,
      importance: 9,
      emotionalTone: 'warm' as const,
      capsule: true,
      capsuleUnlockYear: unlockYear,
      position: geoToScene(lat, lng, unlockYear, profile.birthYear, centerLat, centerLng),
    };

    addNodes([node]);
    setSaved(true);
    setTimeout(() => {
      setTimeCapsuleOpen(false);
      setSaved(false);
      setMessage('');
      setUnlockYear(CURRENT_YEAR + 5);
    }, 1800);
  };

  const isSealed = unlockYear > CURRENT_YEAR;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center pb-[80px]"
      style={{ background: 'rgba(3,3,12,0.75)', backdropFilter: 'blur(6px)' }}
    >
      <div
        className="animate-modal-in w-full"
        style={{ maxWidth: 420, margin: '0 16px', background: 'rgba(7,7,20,0.97)', border: `1px solid ${CAPSULE_COLOR}25`, borderRadius: 22, padding: '24px 22px 20px', boxShadow: `0 40px 100px rgba(0,0,0,0.8), 0 0 60px ${CAPSULE_COLOR}08` }}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div style={{ width: 36, height: 36, borderRadius: 12, background: `${CAPSULE_COLOR}15`, border: `1px solid ${CAPSULE_COLOR}30`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Clock size={18} style={{ color: CAPSULE_COLOR }} />
            </div>
            <div>
              <h3 style={{ color: 'rgba(255,252,245,0.92)', fontSize: 16, fontWeight: 700 }}>
                {isZh ? '时间胶囊' : 'Time Capsule'}
              </h3>
              <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: 11, marginTop: 1 }}>
                {isZh ? '写信给未来的自己' : 'Write to your future self'}
              </p>
            </div>
          </div>
          <button onClick={() => setTimeCapsuleOpen(false)} style={{ color: 'rgba(255,255,255,0.3)', background: 'none', border: 'none', cursor: 'pointer', padding: 6 }}>
            <X size={16} />
          </button>
        </div>

        {/* Message */}
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={isZh ? '写下你想对未来自己说的话…' : 'Write to your future self…'}
          rows={4}
          maxLength={500}
          style={{ width: '100%', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: '12px 14px', color: 'rgba(255,252,245,0.85)', fontSize: 13, lineHeight: 1.7, resize: 'none', outline: 'none', fontFamily: 'inherit', marginBottom: 12, boxSizing: 'border-box' }}
          onFocus={(e) => e.currentTarget.style.borderColor = `${CAPSULE_COLOR}40`}
          onBlur={(e) => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'}
        />

        {/* Unlock year picker */}
        <div className="flex items-center gap-3 mb-4">
          <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12, whiteSpace: 'nowrap' }}>
            {isZh ? '开启年份' : 'Unlock in'}
          </span>
          <input
            type="range"
            min={CURRENT_YEAR + 1}
            max={CURRENT_YEAR + 30}
            value={unlockYear}
            onChange={(e) => setUnlockYear(Number(e.target.value))}
            style={{ flex: 1, accentColor: CAPSULE_COLOR }}
          />
          <span style={{ color: CAPSULE_COLOR, fontSize: 16, fontWeight: 700, fontFamily: 'monospace', minWidth: 44 }}>
            {unlockYear}
          </span>
        </div>

        {/* Sealed status */}
        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', marginBottom: 14, textAlign: 'center' }}>
          {isZh
            ? (isSealed ? `🔒 将于 ${unlockYear} 年解封，你需等待 ${unlockYear - CURRENT_YEAR} 年` : '✓ 立即可见')
            : (isSealed ? `🔒 Sealed until ${unlockYear} — ${unlockYear - CURRENT_YEAR} years from now` : '✓ Visible immediately')}
        </div>

        {/* Save button */}
        <button
          onClick={handleSave}
          disabled={!message.trim() || saved}
          className="w-full py-3 rounded-2xl text-[13px] font-semibold transition-all active:scale-95 disabled:opacity-40"
          style={{ background: saved ? 'rgba(74,222,128,0.2)' : `linear-gradient(135deg, ${CAPSULE_COLOR}CC, ${CAPSULE_COLOR}88)`, color: saved ? '#4ADE80' : '#1a1400', border: saved ? '1px solid rgba(74,222,128,0.3)' : 'none' }}
        >
          {saved
            ? (isZh ? '✓ 已封存到星图' : '✓ Sealed in your map')
            : (isZh ? '封存时光胶囊 ⏰' : 'Seal Time Capsule ⏰')}
        </button>
      </div>
    </div>
  );
}
```

**Step 4: Add capsule visual in CityNode**

In `CityNode.tsx`, capsule nodes render with gold color and a distinct appearance:

```tsx
// After the existing node property reads (around line 103), add:
const isCapsule = !!(node as EraNode & { capsule?: boolean }).capsule;
const capsuleUnlockYear = (node as EraNode & { capsuleUnlockYear?: number }).capsuleUnlockYear;
const isSealed = isCapsule && capsuleUnlockYear !== undefined && capsuleUnlockYear > new Date().getFullYear();
```

In the core sphere material, add a capsule condition:
```tsx
// In animated.meshPhysicalMaterial, change color props:
color={isCapsule ? '#FFD700' : color}
emissive={isCapsule ? '#FFD700' : color}
```

For the label, prepend a lock icon if sealed:
```tsx
{`${isSealed ? '🔒 ' : ''}${node.year} · ${locale === 'en' ? (node.cityEn || node.city) : node.city}`}
```

**Step 5: Add entry point in BottomToolbar**

In `BottomToolbar.tsx`, find the explore menu or "我的" section and add a time capsule button. Look for where the action buttons (parallel life, future sandbox) are rendered, and add:
```tsx
<button onClick={() => useFlyoverStore.getState().setTimeCapsuleOpen(true)}>
  ⏰ {isZh ? '时间胶囊' : 'Time Capsule'}
</button>
```

Read `BottomToolbar.tsx` first to find the right insertion point.

**Step 6: Mount panel in page.tsx**

```tsx
import { TimeCapsulePanel } from '@/components/ui/TimeCapsulePanel';
// ...
<TimeCapsulePanel locale={locale} />
```

**Step 7: TypeScript check**
```bash
cd /Users/zyc/ai-work/lifetimeapp && npx tsc --noEmit 2>&1 | head -30
```

---

## Final: Build verification

```bash
cd /Users/zyc/ai-work/lifetimeapp && npx tsc --noEmit 2>&1
```

All type errors must be zero before declaring done.
