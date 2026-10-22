import { create } from "zustand";

interface FlyoverState {
  isShareOpen: boolean;
  setShareOpen: (v: boolean) => void;
  isFlyingOver: boolean;
  isRecording: boolean;
  isReportOpen: boolean;
  isAddMemoryOpen: boolean;
  isEmotionalTerrainVisible: boolean;
  isIntersectionOpen: boolean;
  isKnowledgeGraphOpen: boolean;
  isStructuredReportOpen: boolean;
  isLifeCoachOpen: boolean;
  isConnectionSuggestOpen: boolean;
  isTimeCapsuleOpen: boolean;
  isOnThisDayOpen: boolean;
  isWeeklyInsightOpen: boolean;
  isDailyQuestionOpen: boolean;
  isPastSelfLetterOpen: boolean;
  addMemoryPrefillQuestion: string;
  recordedBlob: Blob | null;
  recordedMimeType: string;
  flyoverProgress: number; // 0-1
  joinCode: string;

  setFlyingOver: (v: boolean) => void;
  setRecording: (v: boolean) => void;
  setReportOpen: (v: boolean) => void;
  setAddMemoryOpen: (v: boolean) => void;
  setEmotionalTerrainVisible: (v: boolean) => void;
  setIntersectionOpen: (v: boolean) => void;
  setKnowledgeGraphOpen: (v: boolean) => void;
  setStructuredReportOpen: (v: boolean) => void;
  setLifeCoachOpen: (v: boolean) => void;
  setConnectionSuggestOpen: (v: boolean) => void;
  setTimeCapsuleOpen: (v: boolean) => void;
  setOnThisDayOpen: (v: boolean) => void;
  setWeeklyInsightOpen: (v: boolean) => void;
  setDailyQuestionOpen: (v: boolean) => void;
  setPastSelfLetterOpen: (v: boolean) => void;
  setAddMemoryPrefillQuestion: (q: string) => void;
  setRecordedBlob: (blob: Blob | null, mimeType?: string) => void;
  setFlyoverProgress: (v: number) => void;
  flyoverNodeTitle: string;
  flyoverNodeYear: number | null;
  setFlyoverNode: (title: string, year: number | null) => void;
  setJoinCode: (v: string) => void;
  /** Target position for smooth camera fly-to (set by search/era chapter clicks). */
  cameraTargetPosition: [number, number, number] | null;
  setCameraTarget: (pos: [number, number, number] | null) => void;
  reset: () => void;
}

export const useFlyoverStore = create<FlyoverState>((set) => ({
  isShareOpen: false,
  setShareOpen: (v) => set({ isShareOpen: v }),
  isFlyingOver: false,
  isRecording: false,
  isReportOpen: false,
  isAddMemoryOpen: false,
  isEmotionalTerrainVisible: false,
  isIntersectionOpen: false,
  isKnowledgeGraphOpen: false,
  isStructuredReportOpen: false,
  isLifeCoachOpen: false,
  isConnectionSuggestOpen: false,
  isTimeCapsuleOpen: false,
  isOnThisDayOpen: false,
  isWeeklyInsightOpen: false,
  isDailyQuestionOpen: false,
  isPastSelfLetterOpen: false,
  addMemoryPrefillQuestion: "",
  recordedBlob: null,
  recordedMimeType: "video/webm",
  flyoverProgress: 0,
  flyoverNodeTitle: "",
  flyoverNodeYear: null,
  joinCode: "",
  cameraTargetPosition: null,

  setFlyingOver: (v) => set({ isFlyingOver: v }),
  setRecording: (v) => set({ isRecording: v }),
  setReportOpen: (v) => set({ isReportOpen: v }),
  setAddMemoryOpen: (v) => set({ isAddMemoryOpen: v }),
  setEmotionalTerrainVisible: (v) => set({ isEmotionalTerrainVisible: v }),
  setIntersectionOpen: (v) => set({ isIntersectionOpen: v }),
  setKnowledgeGraphOpen: (v) => set({ isKnowledgeGraphOpen: v }),
  setStructuredReportOpen: (v) => set({ isStructuredReportOpen: v }),
  setLifeCoachOpen: (v) => set({ isLifeCoachOpen: v }),
  setConnectionSuggestOpen: (v) => set({ isConnectionSuggestOpen: v }),
  setTimeCapsuleOpen: (v) => set({ isTimeCapsuleOpen: v }),
  setOnThisDayOpen: (v) => set({ isOnThisDayOpen: v }),
  setWeeklyInsightOpen: (v) => set({ isWeeklyInsightOpen: v }),
  setDailyQuestionOpen: (v) => set({ isDailyQuestionOpen: v }),
  setPastSelfLetterOpen: (v) => set({ isPastSelfLetterOpen: v }),
  setAddMemoryPrefillQuestion: (q) => set({ addMemoryPrefillQuestion: q }),
  setRecordedBlob: (blob, mimeType) =>
    set({ recordedBlob: blob, recordedMimeType: mimeType ?? "video/webm" }),
  setFlyoverProgress: (v) => set({ flyoverProgress: v }),
  setFlyoverNode: (title, year) =>
    set({ flyoverNodeTitle: title, flyoverNodeYear: year }),
  setJoinCode: (v) => set({ joinCode: v }),
  setCameraTarget: (pos) => set({ cameraTargetPosition: pos }),
  reset: () =>
    set({
      isShareOpen: false,
      isFlyingOver: false,
      isRecording: false,
      isReportOpen: false,
      isAddMemoryOpen: false,
      isEmotionalTerrainVisible: false,
      isIntersectionOpen: false,
      isKnowledgeGraphOpen: false,
      isStructuredReportOpen: false,
      isLifeCoachOpen: false,
      isConnectionSuggestOpen: false,
      isTimeCapsuleOpen: false,
      isOnThisDayOpen: false,
      isWeeklyInsightOpen: false,
      isDailyQuestionOpen: false,
      isPastSelfLetterOpen: false,
      addMemoryPrefillQuestion: "",
      recordedBlob: null,
      recordedMimeType: "video/webm",
      flyoverProgress: 0,
      flyoverNodeTitle: "",
      flyoverNodeYear: null,
      joinCode: "",
      cameraTargetPosition: null,
    }),
}));
