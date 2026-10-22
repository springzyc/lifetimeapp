import { create } from "zustand";
import type { EraNode } from "@/types/node";
import type { Connection } from "@/types/connection";
import { geoToScene } from "@/lib/geo/coordinates";
import { useOnboardingStore } from "./useOnboardingStore";

/** 'axis' = vertical time-axis star map (default), 'galaxy' = spiral galaxy layout */
export type MapViewMode = "axis" | "galaxy" | "timeline";

interface LifeMapState {
  nodes: EraNode[];
  connections: Connection[];
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  isLoading: boolean;
  centerLat: number;
  centerLng: number;
  viewMode: MapViewMode;

  setViewMode: (mode: MapViewMode) => void;
  addNodes: (nodes: EraNode[]) => void;
  setNodes: (nodes: EraNode[]) => void;
  addConnections: (connections: Connection[]) => void;
  setSelectedNode: (id: string | null) => void;
  setHoveredNode: (id: string | null) => void;
  setLoading: (loading: boolean) => void;
  updateNode: (
    id: string,
    updates: Partial<import("@/types/node").EraNode>,
  ) => void;
  setCenter: (lat: number, lng: number) => void;
  reset: () => void;
  undoState: { nodes: EraNode[]; connections: Connection[] } | null;
  removeNode: (id: string) => void;
  undo: () => void;
  mergeNodes: (keepId: string, removeId: string) => void;
}

export const useLifeMapStore = create<LifeMapState>((set) => ({
  nodes: [],
  connections: [],
  selectedNodeId: null,
  hoveredNodeId: null,
  isLoading: false,
  centerLat: 35.0,
  centerLng: 105.0,
  viewMode: "timeline",
  undoState: null,

  setViewMode: (mode) => set({ viewMode: mode }),

  addNodes: (newNodes) =>
    set((state) => ({
      undoState: null,
      nodes: [
        ...state.nodes,
        ...newNodes.filter((n) => !state.nodes.some((x) => x.id === n.id)),
      ],
    })),

  setNodes: (nodes) => set({ nodes }),

  addConnections: (newConnections) =>
    set((state) => ({
      connections: [...state.connections, ...newConnections],
      undoState: null,
    })),

  updateNode: (id, updates) =>
    set((state) => {
      const birthYear = useOnboardingStore.getState().profile?.birthYear;
      return {
        undoState: null,
        nodes: state.nodes.map((n) => {
          if (n.id !== id) return n;
          const next = {
            ...n,
            ...updates,
            updatedAt: new Date().toISOString(),
          };
          if (birthYear) {
            next.userAge = next.year - birthYear;
            next.position = geoToScene(
              next.lat,
              next.lng,
              next.year,
              birthYear,
              state.centerLat,
              state.centerLng,
            );
          }
          return next;
        }),
      };
    }),
  removeNode: (id) =>
    set((s) => ({
      undoState: { nodes: s.nodes, connections: s.connections },
      nodes: s.nodes.filter((n) => n.id !== id),
      connections: s.connections.filter(
        (c) => c.fromNodeId !== id && c.toNodeId !== id,
      ),
      selectedNodeId: null,
    })),
  undo: () =>
    set((s) => (s.undoState ? { ...s.undoState, undoState: null } : {})),
  mergeNodes: (keepId, removeId) =>
    set((s) => {
      const a = s.nodes.find((n) => n.id === keepId),
        b = s.nodes.find((n) => n.id === removeId);
      if (!a || !b || keepId === removeId) return {};
      const join = (x: string, y: string) =>
        x === y ? x : [x, y].filter(Boolean).join("\n\n");
      return {
        undoState: { nodes: s.nodes, connections: s.connections },
        nodes: s.nodes
          .filter((n) => n.id !== removeId)
          .map((n) =>
            n.id !== keepId
              ? n
              : {
                  ...a,
                  description: join(a.description, b.description),
                  descriptionEn: join(a.descriptionEn, b.descriptionEn),
                  rawText: join(
                    a.rawText ?? a.description,
                    b.rawText ?? b.description,
                  ),
                  people: [
                    ...new Set([...(a.people ?? []), ...(b.people ?? [])]),
                  ],
                  imageUrl: a.imageUrl ?? b.imageUrl,
                },
          ),
        connections: s.connections
          .map((c) => ({
            ...c,
            fromNodeId: c.fromNodeId === removeId ? keepId : c.fromNodeId,
            toNodeId: c.toNodeId === removeId ? keepId : c.toNodeId,
          }))
          .filter((c) => c.fromNodeId !== c.toNodeId),
        selectedNodeId: keepId,
      };
    }),

  setSelectedNode: (id) => set({ selectedNodeId: id }),

  setHoveredNode: (id) => set({ hoveredNodeId: id }),

  setLoading: (loading) => set({ isLoading: loading }),

  setCenter: (lat, lng) => set({ centerLat: lat, centerLng: lng }),

  reset: () =>
    set({
      nodes: [],
      connections: [],
      selectedNodeId: null,
      hoveredNodeId: null,
      isLoading: false,
      undoState: null,
    }),
}));
