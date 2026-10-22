"use client";

import { useEffect, useRef, useState } from "react";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { isPersonalMemory } from "@/lib/memories";
import type { EraNode } from "@/types/node";

const MILESTONES = [1, 5, 10, 20, 30, 50, 100];
// At these milestones we show an "open AI insight" CTA on the toast
const FLYWHEEL_MILESTONES = new Set([10, 30, 50]);
// At these milestones we surface a celebrate-postcard CTA instead
const POSTCARD_MILESTONES = new Set([1, 5, 20, 100]);
const STORAGE_KEY = "starchart_milestone_seen";

function getSeenMilestones(): number[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function markMilestoneSeen(n: number) {
  try {
    const seen = getSeenMilestones();
    if (!seen.includes(n)) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...seen, n]));
    }
  } catch {
    // ignore
  }
}

export function useMilestoneToast() {
  const nodes = useLifeMapStore((s) => s.nodes);
  const step = useOnboardingStore((s) => s.step);
  const firstMapRef = useRef(true);
  const ready = useWorkspaceStore((s) => s.ready);
  const [activeMilestone, setActiveMilestone] = useState<number | null>(null);
  const [postcardNode, setPostcardNode] = useState<EraNode | null>(null);
  const prevCountRef = useRef<number>(nodes.length);

  useEffect(() => {
    if (step !== "complete" || !ready || useWorkspaceStore.getState().isDemo) {
      firstMapRef.current = true;
      prevCountRef.current = nodes.filter(isPersonalMemory).length;
      return;
    }
    const count = nodes.filter(isPersonalMemory).length;
    if (firstMapRef.current) {
      firstMapRef.current = false;
      prevCountRef.current = count;
      return;
    }
    const prev = prevCountRef.current;
    prevCountRef.current = count;

    // Only fire when count increases (new node added, not restored)
    if (count <= prev) return;

    const seen = getSeenMilestones();
    const hit = MILESTONES.find((m) => m === count && !seen.includes(m));
    if (hit != null) {
      markMilestoneSeen(hit);
      setActiveMilestone(hit);
      if (POSTCARD_MILESTONES.has(hit)) {
        // Pick most important recent node for the postcard
        const recent = nodes.filter(isPersonalMemory).at(-1) ?? null;
        setPostcardNode(recent);
      } else {
        setPostcardNode(null);
      }
    }
  }, [nodes, step, ready]);

  const hasFlywheel =
    activeMilestone !== null && FLYWHEEL_MILESTONES.has(activeMilestone);
  const hasPostcard =
    activeMilestone !== null && POSTCARD_MILESTONES.has(activeMilestone);
  return {
    activeMilestone,
    hasFlywheel,
    hasPostcard,
    postcardNode,
    dismiss: () => {
      setActiveMilestone(null);
      setPostcardNode(null);
    },
  };
}
