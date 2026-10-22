import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface UserInfo {
  id: string;
  email?: string;
  phone?: string;
}

interface UserStore {
  user: UserInfo | null;
  lifeMapId: string | null;
  isAuthModalOpen: boolean;
  authMode: "login" | "register";
  setUser: (user: UserInfo | null) => void;
  setLifeMapId: (id: string | null) => void;
  openAuthModal: (mode?: "login" | "register") => void;
  closeAuthModal: () => void;
  logout: () => void;
}

export const useUserStore = create<UserStore>()(
  persist(
    (set) => ({
      user: null,
      lifeMapId: null,
      isAuthModalOpen: false,
      authMode: "login",
      setUser: (user) =>
        set((s) => ({
          user,
          lifeMapId: s.user?.id === user?.id ? s.lifeMapId : null,
        })),
      setLifeMapId: (id) => set({ lifeMapId: id }),
      openAuthModal: (mode = "login") =>
        set({ isAuthModalOpen: true, authMode: mode }),
      closeAuthModal: () => set({ isAuthModalOpen: false }),
      logout: () => set({ user: null, lifeMapId: null }),
    }),
    {
      name: "lifemap-user",
      partialize: (s) => ({ user: s.user, lifeMapId: s.lifeMapId }),
    },
  ),
);
