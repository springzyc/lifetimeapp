import { create } from "zustand";
import { persist } from "zustand/middleware";
import { clampVolume } from "@/lib/audio/ambientScore";
import type { MusicStatus, PauseReason } from "@/lib/audio/ambientMusic";

interface MusicState {
  status: MusicStatus;
  reason: PauseReason | null;
  volume: number;
  setVolume: (volume: number) => void;
}
export const useMusicStore = create<MusicState>()(
  persist(
    (set) => ({
      status: "off",
      reason: null,
      volume: 0.3,
      setVolume: (volume) => set({ volume: clampVolume(volume) }),
    }),
    { name: "startrace-music", partialize: (s) => ({ volume: s.volume }) },
  ),
);
