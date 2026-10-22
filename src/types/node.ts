export type NodeCategory =
  | "historical_event"
  | "pop_culture"
  | "city_change"
  | "education"
  | "social"
  | "technology"
  | "personal";

export type EmotionalTone = "warm" | "neutral" | "cool" | "exciting";
export type MemorySource = "user" | "confirmed" | "era" | "inferred";

export interface EraNode {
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
  imageUrl?: string;
  position?: [number, number, number];
  capsule?: boolean;
  capsuleUnlockYear?: number;
  /** User explicitly confirmed this node affected them (e.g. seed seeding flow) */
  isPersonal?: boolean;
  source?: MemorySource;
  rawText?: string;
  date?: string;
  timePrecision?: "day" | "year" | "unknown";
  people?: string[];
  isDraft?: boolean;
  updatedAt?: string;
}

/** Visual spread so same-city nodes don't stack (shared by CityNode + LifeThread).
 *  [sx, sz] — offsets in X and Z only; Y is the time axis and must not be touched. */
export const CATEGORY_SPREAD: Record<NodeCategory, [number, number]> = {
  personal: [0.0, 0.0],
  historical_event: [-1.8, 0.7],
  pop_culture: [-1.2, -1.0],
  city_change: [1.6, 0.55],
  education: [1.05, -0.95],
  social: [-0.7, 1.5],
  technology: [0.9, 1.1],
};

export const CATEGORY_COLORS: Record<NodeCategory, string> = {
  historical_event: "#B8A77D",
  pop_culture: "#BB94A3",
  city_change: "#80B2AD",
  education: "#A4B58E",
  technology: "#92A6C1",
  social: "#C3A083",
  personal: "#E2C47D",
};
