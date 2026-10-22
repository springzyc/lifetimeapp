import { create } from "zustand";
import type { MapDocument } from "@/lib/mapDocument";
export type SyncStatus =
  "loading" | "local" | "saving" | "synced" | "error" | "conflict";
interface WorkspaceState {
  eraContext?: MapDocument["eraContext"];
  ready: boolean;
  owner: string;
  status: SyncStatus;
  localError: boolean;
  error: string;
  revision: number;
  composer: string;
  locale: "zh" | "en";
  isDemo: boolean;
  cloudReady: boolean;
  pending: {
    document: MapDocument;
    mapId: string | null;
    revision: number;
    kind: "guest" | "conflict";
  } | null;
  retryCount: number;
  retry: () => void;
  setComposer: (text: string) => void;
}
export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  ready: false,
  owner: "guest",
  status: "loading",
  localError: false,
  error: "",
  revision: 0,
  composer: "",
  locale: "zh",
  isDemo: false,
  cloudReady: false,
  pending: null,
  retryCount: 0,
  retry: () => set((s) => ({ retryCount: s.retryCount + 1 })),
  setComposer: (composer) => set({ composer }),
}));
