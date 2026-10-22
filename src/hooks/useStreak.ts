'use client';

import { useEffect, useState } from 'react';

const KEY_COUNT = 'starchart_streak_count';
const KEY_LAST = 'starchart_streak_last_date';
const KEY_FREEZE = 'starchart_streak_freeze';

const FREEZE_MILESTONES = [3, 7, 14, 30];

function toDateStr(d = new Date()) {
  return d.toLocaleDateString('en-CA'); // YYYY-MM-DD in local timezone
}

function localDaysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toDateStr(d);
}

export interface StreakState {
  count: number;
  hasFreezeAvailable: boolean;
}

export function useStreak(): StreakState {
  const [count, setCount] = useState(0);
  const [hasFreezeAvailable, setHasFreezeAvailable] = useState(false);

  useEffect(() => {
    // #3 fix: register listener BEFORE init so no events are missed
    function handleUpdate() {
      try {
        setCount(Number(localStorage.getItem(KEY_COUNT) ?? 0));
        setHasFreezeAvailable(localStorage.getItem(KEY_FREEZE) === '1');
      } catch { /* ignore */ }
    }
    window.addEventListener('starchart:streak_updated', handleUpdate);

    // Init: read and repair streak state
    try {
      const stored = Number(localStorage.getItem(KEY_COUNT) ?? 0);
      const lastDate = localStorage.getItem(KEY_LAST) ?? '';
      const today = toDateStr();
      const yesterday = localDaysAgo(1);
      const twoDaysAgo = localDaysAgo(2);
      const freeze = localStorage.getItem(KEY_FREEZE);

      let freezeAvailable = freeze === '1'; // #4 fix: local variable

      if (lastDate === today || lastDate === yesterday) {
        // Streak intact — load current count
        setCount(stored);
      } else if (lastDate === '') {
        // First time ever
        setCount(0);
      } else if (freeze === '1' && lastDate === twoDaysAgo) {
        // #1 fix: freeze only applies for exactly 1 missed day
        localStorage.setItem(KEY_FREEZE, '');
        localStorage.setItem(KEY_LAST, yesterday);
        freezeAvailable = false; // freeze was consumed
        setCount(stored);
      } else {
        // Gap > 1 day OR no freeze — reset streak
        localStorage.setItem(KEY_COUNT, '0');
        localStorage.setItem(KEY_LAST, '');
        setCount(0);
      }

      setHasFreezeAvailable(freezeAvailable); // #4 fix: use local variable
    } catch { /* localStorage unavailable — silently ignore */ }

    return () => window.removeEventListener('starchart:streak_updated', handleUpdate);
  }, []);

  return { count, hasFreezeAvailable };
}

export function bumpStreakDirect() {
  try {
    const today = toDateStr();
    const yesterday = localDaysAgo(1);
    const lastDate = localStorage.getItem(KEY_LAST) ?? '';
    if (lastDate === today) return; // already counted today

    // I1 fix: reset streak if gap > 1 day (same logic as useStreak init)
    // so bumpStreakDirect is safe to call before useStreak mounts
    const stored = Number(localStorage.getItem(KEY_COUNT) ?? 0);
    const isConsecutive = lastDate === '' || lastDate === yesterday;
    const newCount = isConsecutive ? stored + 1 : 1;
    localStorage.setItem(KEY_COUNT, String(newCount));
    localStorage.setItem(KEY_LAST, today);

    if (FREEZE_MILESTONES.includes(newCount)) {
      localStorage.setItem(KEY_FREEZE, '1');
    }

    window.dispatchEvent(new CustomEvent('starchart:streak_updated'));
  } catch { /* localStorage unavailable — silently ignore */ }
}
