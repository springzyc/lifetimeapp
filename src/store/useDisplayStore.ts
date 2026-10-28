import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { EraDensity } from "@/lib/scenePresentation";
import type { SceneFrame } from "@/lib/storyScene";
interface DisplayState {
  sceneFrame: SceneFrame;
  setSceneFrame: (frame: SceneFrame) => void;
  chapterIds: string[] | null;
  setChapter: (ids: string[] | null) => void;
  rediscoveryNodeId: string | null;
  rediscoveryQuestion: string;
  setRediscovery: (id: string | null, question?: string) => void;
  tourNodeId: string | null;
  setTourNode: (id: string | null) => void;
  orbiting: boolean;
  setOrbiting: (v: boolean) => void;
  eraDensity: EraDensity;
  setEraDensity: (v: EraDensity) => void;
  immersive: boolean;
  setImmersive: (v: boolean) => void;
  spaceTime: boolean;
  setSpaceTime: (v: boolean) => void;
  quality: "auto" | "low" | "high";
  reducedMotion: boolean;
  sceneError: string;
  resetCamera: number;
  setQuality: (q: "auto" | "low" | "high") => void;
  setReducedMotion: (v: boolean) => void;
  resetView: () => void;
}
export const useDisplayStore = create<DisplayState>()(
  persist(
    (set) => ({
      sceneFrame: { width: 390, height: 844 },
      setSceneFrame: (frame) =>
        set((s) =>
          s.sceneFrame.width === frame.width &&
          s.sceneFrame.height === frame.height &&
          s.sceneFrame.routeIds?.join("|") === frame.routeIds?.join("|")
            ? s
            : { sceneFrame: frame },
        ),
      chapterIds: null,
      setChapter: (chapterIds) => set({ chapterIds }),
      rediscoveryNodeId: null,
      rediscoveryQuestion: "",
      setRediscovery: (rediscoveryNodeId, rediscoveryQuestion = "") =>
        set({ rediscoveryNodeId, rediscoveryQuestion }),
      tourNodeId: null,
      setTourNode: (tourNodeId) => set({ tourNodeId }),
      orbiting: false,
      setOrbiting: (orbiting) =>
        set(orbiting ? { orbiting } : { orbiting, tourNodeId: null }),
      eraDensity: "curated",
      setEraDensity: (eraDensity) => set({ eraDensity }),
      immersive: false,
      setImmersive: (immersive) => set({ immersive }),
      spaceTime: true,
      setSpaceTime: (spaceTime) => set({ spaceTime }),
      quality: "auto",
      reducedMotion: false,
      sceneError: "",
      resetCamera: 0,
      setQuality: (quality) => set({ quality }),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),
      resetView: () =>
        set((s) => ({ resetCamera: s.resetCamera + 1, sceneError: "" })),
    }),
    {
      name: "startrace-display",
      partialize: (s) => ({
        eraDensity: s.eraDensity,
        spaceTime: s.spaceTime,
        quality: s.quality,
        reducedMotion: s.reducedMotion,
      }),
    },
  ),
);
