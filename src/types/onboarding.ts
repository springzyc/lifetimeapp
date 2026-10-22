export interface UserProfile {
  birthYear: number;
  birthCity: string;
  birthCityLat?: number;
  birthCityLng?: number;
  currentCity: string;
  currentCityLat?: number;
  currentCityLng?: number;
}

export interface GuidedOption {
  id: string;
  label: string;
  labelEn: string;
  value: string;
  city?: string;
  cityLat?: number;
  cityLng?: number;
}

export interface GuidedQuestion {
  id: string;
  question: string;
  questionEn: string;
  options: GuidedOption[];
  category: 'location' | 'education' | 'career' | 'lifestyle';
}

export type OnboardingStep = 'birth_info' | 'questions' | 'seeding' | 'prediction' | 'deep_input' | 'complete';
