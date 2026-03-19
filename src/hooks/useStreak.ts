'use client';

import { useEffect, useState } from 'react';

const KEY_COUNT = 'starchart_streak_count';
const KEY_LAST = 'starchart_streak_last_date'; // YYYY-MM-DD
const KEY_FREEZE = 'starchart_streak_freeze'; // '1' if freeze available

const FREEZE_MILESTONES = [3, 7, 14, 30];

function toDateStr(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

export interface StreakState {
  count: number;
  hasFreezeAvailable: boolean;
}

export function useStreak(): StreakState {
  const [count, setCount] = useState(0);
  const [hasFreezeAvailable, setHasFreezeAvailable] = useState(false);

  useEffect(() => {
    try {
      const stored = Number(localStorage.getItem(KEY_COUNT) ?? 0);
      const lastDate = localStorage.getItem(KEY_LAST) ?? '';
      const today = toDateStr();
      const yesterday = toDateStr(new Date(Date.now() - 86400000));
      const freeze = localStorage.getItem(KEY_FREEZE);

      if (lastDate === today || lastDate === yesterday) {
        // Streak intact — just load current count
        setCount(stored);
      } else if (lastDate === '') {
        // First time ever — no streak yet
        setCount(0);
      } else {
        // Missed a day
        if (freeze === '1') {
          // Use freeze silently — pretend yesterday was counted
          localStorage.setItem(KEY_FREEZE, '');
          localStorage.setItem(KEY_LAST, yesterday);
          setCount(stored);
        } else {
          // Reset streak
          localStorage.setItem(KEY_COUNT, '0');
          localStorage.setItem(KEY_LAST, '');
          setCount(0);
        }
      }

      setHasFreezeAvailable(localStorage.getItem(KEY_FREEZE) === '1');
    } catch {
      // localStorage unavailable (private browsing) — silently ignore
    }

    function handleUpdate() {
      try {
        setCount(Number(localStorage.getItem(KEY_COUNT) ?? 0));
        setHasFreezeAvailable(localStorage.getItem(KEY_FREEZE) === '1');
      } catch { /* ignore */ }
    }
    window.addEventListener('starchart:streak_updated', handleUpdate);
    return () => window.removeEventListener('starchart:streak_updated', handleUpdate);
  }, []);

  return { count, hasFreezeAvailable };
}

/** Call this after a node is successfully added. Safe to call from anywhere. */
export function bumpStreakDirect() {
  try {
    const today = toDateStr();
    const lastDate = localStorage.getItem(KEY_LAST) ?? '';
    if (lastDate === today) return; // already counted today

    const stored = Number(localStorage.getItem(KEY_COUNT) ?? 0);
    const newCount = stored + 1;
    localStorage.setItem(KEY_COUNT, String(newCount));
    localStorage.setItem(KEY_LAST, today);

    // Grant freeze at milestones
    if (FREEZE_MILESTONES.includes(newCount)) {
      localStorage.setItem(KEY_FREEZE, '1');
    }

    // Notify any mounted useStreak hooks via custom event
    window.dispatchEvent(new CustomEvent('starchart:streak_updated'));
  } catch {
    // localStorage unavailable — silently ignore
  }
}
