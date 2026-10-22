import type { EraNode } from './node';
import type { Connection } from './connection';
import type { UserProfile, GuidedQuestion } from './onboarding';

export interface EraMemoryRequest {
  birthYear: number;
  birthCity: string;
  currentCity: string;
  locale: 'zh' | 'en';
}

export interface EraMemoryResponse {
  nodes: EraNode[];
  connections: Connection[];
}

export interface GuidedQuestionsRequest {
  profile: UserProfile;
  existingAnswers: Record<string, string>;
  locale: 'zh' | 'en';
}

export interface GuidedQuestionsResponse {
  questions: GuidedQuestion[];
}

export interface NodeDetailRequest {
  nodeId: string;
  node: EraNode;
  locale: 'zh' | 'en';
}

export interface NodeDetailResponse {
  expandedDescription: string;
  expandedDescriptionEn: string;
  relatedEvents: string[];
  personalRelevance: string;
}
