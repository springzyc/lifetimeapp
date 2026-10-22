import { create } from "zustand";
interface EraState {
  status: "idle" | "loading" | "done" | "error";
  error: string;
  added: number;
  request: number;
  cancelled: boolean;
  refresh: () => void;
  cancel: () => void;
}
export const useEraStore = create<EraState>((set) => ({
  status: "idle",
  error: "",
  added: 0,
  request: 0,
  cancelled: false,
  refresh: () => set((s) => ({ request: s.request + 1, cancelled: false })),
  cancel: () => set({ cancelled: true, status: "idle" }),
}));
