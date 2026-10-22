import { create } from 'zustand';
import type { OnboardingStep, UserProfile, GuidedQuestion } from '@/types/onboarding';

interface OnboardingState {
  step: OnboardingStep;
  profile: UserProfile | null;
  questions: GuidedQuestion[];
  answers: Record<string, string>;
  isGenerating: boolean;
  isRestoringMap: boolean;

  setStep: (step: OnboardingStep) => void;
  setProfile: (profile: UserProfile) => void;
  setQuestions: (questions: GuidedQuestion[]) => void;
  setAnswer: (questionId: string, value: string) => void;
  setGenerating: (generating: boolean) => void;
  setRestoringMap: (restoring: boolean) => void;
  reset: () => void;
}

export const useOnboardingStore = create<OnboardingState>((set) => ({
  step: 'birth_info',
  profile: null,
  questions: [],
  answers: {},
  isGenerating: false,
  isRestoringMap: false,

  setStep: (step) => set({ step }),

  setProfile: (profile) => set({ profile }),

  setQuestions: (questions) => set({ questions }),

  setAnswer: (questionId, value) =>
    set((state) => ({
      answers: { ...state.answers, [questionId]: value },
    })),

  setGenerating: (generating) => set({ isGenerating: generating }),

  setRestoringMap: (restoring) => set({ isRestoringMap: restoring }),

  reset: () =>
    set({
      step: 'birth_info',
      profile: null,
      questions: [],
      answers: {},
      isGenerating: false,
      isRestoringMap: false,
    }),
}));
