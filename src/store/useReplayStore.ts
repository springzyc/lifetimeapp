import { create } from "zustand";
import { REPLAY_DURATION_MS, replayYear } from "@/lib/lifeReplay";

interface ReplayState {
  inspectId: string | null;
  highlightId: string | null;
  setHighlight: (id: string | null) => void;
  active: boolean;
  playing: boolean;
  start: number;
  end: number;
  elapsed: number;
  timeCursorYear: number;
  open: (start: number, end: number) => void;
  close: () => void;
  play: () => void;
  pause: () => void;
  seek: (year: number, nodeId?: string) => void;
  scrub: (progress: number) => void;
  tick: (deltaMs: number) => void;
}
/** Transient, explicitly started and shared by every visual layer. Never persisted. */
export const useReplayStore = create<ReplayState>((set) => ({
  inspectId: null,
  highlightId: null,
  setHighlight: (highlightId) => set({ highlightId }),
  active: false,
  playing: false,
  start: 0,
  end: 0,
  elapsed: 0,
  timeCursorYear: 0,
  open: (start, last) => {
    const end = Math.max(start, last);
    set({
      active: true,
      playing: false,
      highlightId: null,
      inspectId: null,
      start,
      end,
      elapsed: 0,
      timeCursorYear: start,
    });
  },
  close: () =>
    set({ active: false, playing: false, highlightId: null, inspectId: null }),
  play: () =>
    set((s) =>
      s.elapsed >= REPLAY_DURATION_MS
        ? {
            playing: true,
            elapsed: 0,
            timeCursorYear: s.start,
            inspectId: null,
          }
        : { playing: true, inspectId: null },
    ),
  pause: () => set({ playing: false }),
  seek: (year, nodeId) =>
    set((s) => {
      const timeCursorYear = Math.max(s.start, Math.min(s.end, year));
      return {
        playing: false,
        inspectId: nodeId ?? null,
        timeCursorYear,
        elapsed:
          s.end === s.start
            ? REPLAY_DURATION_MS
            : ((timeCursorYear - s.start) / (s.end - s.start)) *
              REPLAY_DURATION_MS,
      };
    }),
  scrub: (progress) =>
    set((s) => {
      const elapsed = Math.max(0, Math.min(1, progress)) * REPLAY_DURATION_MS;
      return {
        playing: false,
        inspectId: null,
        elapsed,
        timeCursorYear: replayYear(s.start, s.end, elapsed),
      };
    }),
  tick: (deltaMs) =>
    set((s) => {
      if (!s.active || !s.playing) return s;
      const elapsed = Math.min(
        REPLAY_DURATION_MS,
        s.elapsed + Math.max(0, deltaMs),
      );
      return {
        elapsed,
        timeCursorYear: replayYear(s.start, s.end, elapsed),
        playing: elapsed < REPLAY_DURATION_MS,
      };
    }),
}));
