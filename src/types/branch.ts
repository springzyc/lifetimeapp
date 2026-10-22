import type { NodeCategory, EmotionalTone } from './node';

export type BranchType = 'parallel' | 'future';

export interface BranchNode {
  id: string;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  year: number;
  userAge: number;
  city: string;
  cityEn: string;
  lat: number;
  lng: number;
  category: NodeCategory;
  importance: number;
  emotionalTone: EmotionalTone;
  position: [number, number, number];
}

export interface Branch {
  id: string;
  type: BranchType;
  title: string;
  titleEn: string;
  hypothesis: string;
  anchorNodeId: string;
  anchorPosition: [number, number, number];
  nodes: BranchNode[];
  isVisible: boolean;
  createdAt: number;
}
