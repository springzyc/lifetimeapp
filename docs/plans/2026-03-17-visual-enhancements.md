# Visual Enhancements Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement P0+P1 visual enhancements: emotional color on nodes, importance glow, flyover subtitles, causal-chain highlight, variable-speed flyover, empty-state guidance, connection strength visualization.

**Architecture:** All changes are isolated to Three.js components (`src/components/three/`) and a small store addition. No new API routes needed. The flyover subtitle overlay is rendered as a DOM element in `page.tsx` over the canvas.

**Tech Stack:** React Three Fiber, @react-spring/three, THREE.js, Zustand, Next.js

---

## Task 1 (P0): Emotional tone color blended into node core

**Files:**
- Modify: `src/components/three/CityNode.tsx`

**What to change:**

The `CityNode` currently uses only `CATEGORY_COLORS[node.category]` for color. We blend in the emotional tone color at 30% weight so nodes have a tonal tint while keeping category identity.

Add a `TONE_COLORS` map and a `blendColors` helper at the top of the file, then use the blended color for the inner bright core (the Bloom source) and halo:

```tsx
import * as THREE from 'three';

const TONE_COLORS: Record<string, string> = {
  warm:     '#FF8C42',
  exciting: '#C77DFF',
  cool:     '#48CAE4',
  neutral:  '#94A3B8',
};

/** Blend hex colors: weight 0=all a, 1=all b */
function blendHex(a: string, b: string, weight: number): string {
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  ca.lerp(cb, weight);
  return `#${ca.getHexString()}`;
}
```

Then inside `CityNode`:
```tsx
const toneColor = TONE_COLORS[node.emotionalTone] ?? '#94A3B8';
const blendedColor = blendHex(color, toneColor, 0.30);
```

Replace the inner bright core material's `color` prop with `blendedColor`:
```tsx
<meshBasicMaterial
  color={blendedColor}   // was: color
  transparent
  opacity={1.0}
  toneMapped={false}
  blending={THREE.AdditiveBlending}
  depthWrite={false}
/>
```

Also update the halo meshes to use `blendedColor` (all three halo meshes), and keep the outer physical mesh using `color` (category) to preserve the lit shading.

**Verify:** Add a node with `emotionalTone: 'exciting'` — the inner glow should shift toward purple regardless of category.

---

## Task 2 (P0): Importance-driven breathing glow ring for high-importance nodes

**Files:**
- Modify: `src/components/three/CityNode.tsx`

**What to change:**

Add a `BreathRing` component below `PulseRing` at the top of the file:

```tsx
function BreathRing({ color, radius }: { color: string; radius: number }) {
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  useFrame((state) => {
    if (!matRef.current) return;
    // Slow breathing: 3-second cycle
    const t = (Math.sin(state.clock.elapsedTime * 2.1) + 1) / 2; // 0→1
    matRef.current.opacity = 0.04 + t * 0.10;
  });
  return (
    <mesh>
      <sphereGeometry args={[radius * 4.5, 12, 12]} />
      <meshBasicMaterial
        ref={matRef}
        color={color}
        transparent
        opacity={0.04}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}
```

Render it inside the `CityNode` group only when importance is high:

```tsx
{/* Breathing glow for high-importance nodes (importance >= 8) */}
{node.importance >= 8 && <BreathRing color={blendedColor} radius={baseSize} />}
```

Place this right before the existing `{isSelected && <PulseRing ...>}` line.

**Verify:** Add a node with `importance: 9` — it should have a slow breathing outer glow. A node with `importance: 5` should not.

---

## Task 3 (P0): Flyover subtitle overlay

**Files:**
- Modify: `src/store/useFlyoverStore.ts` — add `flyoverNodeTitle` and `flyoverNodeYear`
- Modify: `src/components/three/FlyoverCamera.tsx` — emit current node info
- Modify: `src/app/[locale]/page.tsx` — render subtitle overlay

**Step 1: Add to useFlyoverStore.ts**

Add to the `FlyoverState` interface and initial state:
```ts
flyoverNodeTitle: string;
flyoverNodeYear: number | null;
setFlyoverNode: (title: string, year: number | null) => void;
```

Add to the initial state object:
```ts
flyoverNodeTitle: '',
flyoverNodeYear: null,
```

Add setter:
```ts
setFlyoverNode: (title, year) => set({ flyoverNodeTitle: title, flyoverNodeYear: year }),
```

Add to `reset()`:
```ts
flyoverNodeTitle: '',
flyoverNodeYear: null,
```

**Step 2: Emit node info from FlyoverCamera.tsx**

In the `useEffect` that builds the curve, store the sorted snapshot in a ref:
```ts
const snapshotRef = useRef<typeof snapshot>([]);
// inside the useEffect after building snapshot:
snapshotRef.current = snapshot;
```

Add `setFlyoverNode` from the store:
```ts
const { isFlyingOver, setFlyingOver, setFlyoverProgress, setFlyoverNode } = useFlyoverStore();
```

In `useFrame`, after computing `eased`, find the nearest node and emit it:
```ts
// Find which node the camera is closest to on the curve timeline
const nodeCount = snapshotRef.current.length;
if (nodeCount > 0) {
  // t mapped to node index range (skip intro/outro 10% each side)
  const inner = Math.max(0, Math.min(1, (eased - 0.1) / 0.8));
  const idx = Math.min(Math.floor(inner * nodeCount), nodeCount - 1);
  const node = snapshotRef.current[idx];
  setFlyoverNode(node.title, node.year);
}
```

Also clear when flyover ends (in the `t >= 1` block):
```ts
setFlyoverNode('', null);
```

**Step 3: Render subtitle overlay in page.tsx**

Add imports:
```tsx
import { useFlyoverStore } from '@/store/useFlyoverStore';
```

Add in the component body:
```tsx
const isFlyingOver = useFlyoverStore((s) => s.isFlyingOver);
const flyoverNodeTitle = useFlyoverStore((s) => s.flyoverNodeTitle);
const flyoverNodeYear = useFlyoverStore((s) => s.flyoverNodeYear);
```

Add subtitle overlay JSX (place after the 3D canvas div, before OnboardingFlow):
```tsx
{/* Flyover subtitle — bottom center, cinematic style */}
{isFlyingOver && flyoverNodeTitle && (
  <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-40 text-center pointer-events-none">
    <div
      className="px-6 py-3 rounded-2xl"
      style={{
        background: 'rgba(4,4,14,0.72)',
        backdropFilter: 'blur(16px)',
        border: '1px solid rgba(255,255,255,0.07)',
        boxShadow: '0 0 40px rgba(0,0,0,0.6)',
      }}
    >
      <div className="text-white/90 font-medium text-base tracking-wide">
        {flyoverNodeTitle}
      </div>
      {flyoverNodeYear && (
        <div className="text-white/40 text-sm mt-0.5">{flyoverNodeYear}</div>
      )}
    </div>
  </div>
)}
```

**Verify:** Start flyover — as camera moves through nodes, the subtitle at the bottom should update with the current node's title and year.

---

## Task 4 (P1): Causal chain highlight — dim unrelated nodes on selection

**Files:**
- Modify: `src/components/three/CityNode.tsx`
- Modify: `src/components/three/ConnectionTrails.tsx`

**What to change in CityNode.tsx:**

In the `CityNode` component, read `selectedNodeId` and `connections` from stores to determine if this node is "related" to the selection:

Add import:
```tsx
import { useLifeMapStore } from '@/store/useLifeMapStore';
```
(already imported — it's `setSelectedNode`, `setHoveredNode`, `selectedNodeId`)

Add `connections` to the destructure:
```tsx
const { setSelectedNode, setHoveredNode, selectedNodeId, connections } = useLifeMapStore();
```

Compute `isDimmed` below the existing `isSelected` line:
```tsx
const isDimmed = selectedNodeId !== null && !isSelected && (() => {
  if (selectedNodeId === null) return false;
  return !connections.some(
    (c) => c.fromNodeId === node.id || c.toNodeId === node.id
      ? (c.fromNodeId === selectedNodeId || c.toNodeId === selectedNodeId)
      : false
  );
})();
```

Simplify to:
```tsx
const isDimmed = selectedNodeId !== null && !isSelected && !connections.some(
  (c) =>
    (c.fromNodeId === node.id || c.toNodeId === node.id) &&
    (c.fromNodeId === selectedNodeId || c.toNodeId === selectedNodeId)
);
```

Apply dimming by wrapping the group with opacity:
```tsx
<group position={spreadPos} style={undefined}>
```

Change to a mesh-level approach — add to the main `<animated.mesh>` physical material:
```tsx
opacity={isDimmed ? 0.18 : 0.96}
```

And add `opacity` to all halo mesh materials as well (when `isDimmed`, reduce by 70%):
```tsx
opacity={(isSelected ? 0.035 : hovered ? 0.020 : 0.006) * (isDimmed ? 0.2 : 1)}
```

Apply this factor to all three halo meshes and the core mesh.

**Add `connections` to useLifeMapStore selector in CityNode:**
```tsx
const { setSelectedNode, setHoveredNode, selectedNodeId, connections } = useLifeMapStore();
```

**What to change in ConnectionTrails.tsx:**

Highlight connections involving the selected node by boosting their particle opacity. Read `selectedNodeId`:
```tsx
const selectedNodeId = useLifeMapStore((s) => s.selectedNodeId);
```

Pass `isHighlighted` to trails:
```tsx
const trails = useMemo<Trail[]>(() => {
  ...
  return connections.map((conn) => {
    ...
    return {
      id: conn.id,
      points: ...,
      strength: conn.strength,
      curve,
      isHighlighted: selectedNodeId
        ? conn.fromNodeId === selectedNodeId || conn.toNodeId === selectedNodeId
        : false,
    };
  })
```

In `TrailParticle`, receive and use `isHighlighted`:
```tsx
function TrailParticle({ trail, offset, isHighlighted }: { trail: Trail & { isHighlighted: boolean }; offset: number; isHighlighted: boolean }) {
  ...
  const boostFactor = isHighlighted ? 2.5 : 1.0;
  (meshRef.current.material as THREE.MeshBasicMaterial).opacity =
    trail.strength * 0.75 * fade * boostFactor;
```

**Verify:** Click a node — all unconnected nodes should dim to ~18% opacity. Connected nodes stay bright. Clicking the selected node again should deselect and restore all nodes.

---

## Task 5 (P1): Variable-speed flyover — slow at important nodes

**Files:**
- Modify: `src/components/three/FlyoverCamera.tsx`

**What to change:**

Instead of linear time distribution across nodes, build a custom time mapping that allocates more time to high-importance nodes.

Replace the simple `elapsed / FLYOVER_DURATION` approach with a per-segment speed system:

After building `snapshot`, compute weights:
```ts
// Compute total weight for time allocation
const weights = snapshot.map((n) => {
  // importance 1-10: give 1x to 3x time weight
  return 1 + ((n.importance - 1) / 9) * 2; // 1.0 → 3.0
});
const totalWeight = weights.reduce((a, b) => a + b, 0);

// Cumulative normalized breakpoints (0.0 → 1.0)
const breakpoints: number[] = [0];
let acc = 0;
for (const w of weights) {
  acc += w / totalWeight;
  breakpoints.push(acc);
}
snapshotRef.current = snapshot;
weightsRef.current = { breakpoints };
```

Add `weightsRef`:
```ts
const weightsRef = useRef<{ breakpoints: number[] }>({ breakpoints: [] });
```

In `useFrame`, map the linear `t` to a curve position using breakpoints:
```ts
// Map linear progress t → curve position using importance-weighted breakpoints
function mapProgress(t: number, breakpoints: number[]): number {
  const nodeCount = breakpoints.length - 1;
  if (nodeCount <= 0) return t;
  // Find which segment we're in
  for (let i = 0; i < nodeCount; i++) {
    const segStart = breakpoints[i];
    const segEnd = breakpoints[i + 1];
    if (t <= segEnd || i === nodeCount - 1) {
      const segT = (t - segStart) / (segEnd - segStart);
      // Map segment to curve fraction
      const curveStart = i / nodeCount;
      const curveEnd = (i + 1) / nodeCount;
      return curveStart + segT * (curveEnd - curveStart);
    }
  }
  return 1;
}
```

Replace the `eased` usage:
```ts
const weighted = mapProgress(eased, weightsRef.current.breakpoints);
const camPos = curveRef.current.getPoint(weighted);
const lookAt = lookAtCurveRef.current.getPoint(Math.min(weighted + 0.03, 1));
```

**Verify:** With nodes of mixed importance, the flyover should visibly slow down and "dwell" near high-importance nodes, while moving faster through low-importance ones.

---

## Task 6 (P1): Empty state guidance in 3D scene

**Files:**
- Modify: `src/app/[locale]/page.tsx`

**What to change:**

When onboarding is complete but nodes are empty (step === 'complete' && nodes.length === 0), show a centered overlay prompt. This replaces the empty void a new user sees.

Add to the component body, after existing state reads:
```tsx
const isMapEmpty = step === 'complete' && nodes.length === 0;
```

Add overlay JSX before the closing `</div>`:
```tsx
{/* Empty state guidance — shown when onboarding done but no memories yet */}
{isMapEmpty && (
  <div className="fixed inset-0 flex flex-col items-center justify-center z-20 pointer-events-none">
    <div className="text-center px-8">
      <div
        className="text-4xl mb-4 animate-pulse"
        style={{ filter: 'drop-shadow(0 0 20px rgba(180,140,255,0.6))' }}
      >
        ✦
      </div>
      <div
        className="text-lg font-light mb-2"
        style={{ color: 'rgba(255,252,245,0.65)', letterSpacing: '0.04em' }}
      >
        {locale === 'en'
          ? 'Your universe is waiting'
          : '你的宇宙正在等待'}
      </div>
      <div
        className="text-sm"
        style={{ color: 'rgba(255,252,245,0.30)' }}
      >
        {locale === 'en'
          ? 'Tap ✦ below to plant your first memory'
          : '点击下方 ✦ 种下你的第一段记忆'}
      </div>
    </div>
  </div>
)}
```

**Verify:** Complete onboarding (or clear nodes from localStorage). The empty star field should show the guidance text centered on screen.

---

## Task 7 (P1): Connection strength visualization — line + particle density

**Files:**
- Modify: `src/components/three/ConnectionTrails.tsx`

**What to change:**

Currently, connections only render 3 particles with no visible line. Add an actual `Line2` (from drei) for each trail, with line width driven by `strength`. Also increase particle count for strong connections.

Add the `Line` import at the top:
```tsx
import { Line } from '@react-three/drei';
```

Add `label` to the `Trail` interface (optional, for future hover):
```ts
interface Trail {
  id: string;
  points: THREE.Vector3[];
  strength: number;
  curve: THREE.QuadraticBezierCurve3;
  isHighlighted: boolean;
}
```

In the JSX for each trail, add a Line before the TrailParticles:
```tsx
{trails.map((trail) => {
  const lineWidth = 0.4 + trail.strength * 1.2; // 0.4 → 1.6
  const particleCount = trail.strength >= 0.7 ? 5 : trail.strength >= 0.4 ? 3 : 2;
  const particleOffsets = Array.from({ length: particleCount }, (_, i) => i / particleCount);

  return (
    <group key={trail.id}>
      {/* Visible connection line, width proportional to strength */}
      <Line
        points={trail.points}
        color="#7aadff"
        lineWidth={lineWidth * (trail.isHighlighted ? 2.0 : 1.0)}
        transparent
        opacity={trail.strength * 0.25 * (trail.isHighlighted ? 3 : 1)}
        depthWrite={false}
      />
      {/* Animated particles, count proportional to strength */}
      {particleOffsets.map((offset) => (
        <TrailParticle
          key={offset}
          trail={trail}
          offset={offset}
          isHighlighted={trail.isHighlighted}
        />
      ))}
    </group>
  );
})}
```

**Note:** `Line` from `@react-three/drei` uses `lineWidth` which maps to `Line2` from three.js. Ensure `@react-three/drei` is already installed (it is, used in `CityNode` for `Text` and `Html`).

**Verify:** Create two nodes and connect them with strength 0.9 — a bright thick line should be visible. Connect another pair with strength 0.3 — thin, barely visible line.

---

## Task 8: TypeScript check

```bash
cd /Users/zyc/ai-work/lifetimeapp
npx tsc --noEmit
```

Fix any type errors before marking complete.

---

## Testing checklist

- [ ] Emotional tone tint visible on node inner glow (warm = orange tint, exciting = purple)
- [ ] Importance ≥ 8 nodes have slow breathing outer glow
- [ ] Flyover shows subtitle overlay changing as camera moves
- [ ] Selecting a connected node dims all unrelated nodes
- [ ] Flyover visibly dwells longer at high-importance nodes
- [ ] Empty state guidance shows after onboarding with no nodes
- [ ] Connections show visible lines, stronger = thicker + more particles
- [ ] `tsc --noEmit` passes clean
