import { create } from 'zustand';
import type { Branch } from '@/types/branch';

const MAX_BRANCHES = 5;

interface BranchState {
  branches: Branch[];
  isParallelPanelOpen: boolean;
  isFuturePanelOpen: boolean;
  parallelAnchorNodeId: string | null;

  addBranch: (branch: Branch) => void;
  toggleBranchVisibility: (id: string) => void;
  removeBranch: (id: string) => void;
  setParallelPanelOpen: (v: boolean) => void;
  setFuturePanelOpen: (v: boolean) => void;
  setParallelAnchorNodeId: (id: string | null) => void;
  reset: () => void;
}

export const useBranchStore = create<BranchState>((set) => ({
  branches: [],
  isParallelPanelOpen: false,
  isFuturePanelOpen: false,
  parallelAnchorNodeId: null,

  addBranch: (branch) =>
    set((state) => {
      const list = [...state.branches, branch];
      // Keep only the most recent MAX_BRANCHES
      return { branches: list.slice(-MAX_BRANCHES) };
    }),

  toggleBranchVisibility: (id) =>
    set((state) => ({
      branches: state.branches.map((b) =>
        b.id === id ? { ...b, isVisible: !b.isVisible } : b
      ),
    })),

  removeBranch: (id) =>
    set((state) => ({ branches: state.branches.filter((b) => b.id !== id) })),

  setParallelPanelOpen: (v) => set({ isParallelPanelOpen: v }),
  setFuturePanelOpen: (v) => set({ isFuturePanelOpen: v }),
  setParallelAnchorNodeId: (id) => set({ parallelAnchorNodeId: id }),

  reset: () =>
    set({ branches: [], isParallelPanelOpen: false, isFuturePanelOpen: false, parallelAnchorNodeId: null }),
}));
