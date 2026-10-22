import type { UserProfile } from "@/types/onboarding";
import type { EraNode } from "@/types/node";
import { uid } from "./uid";
import { positionDocument, type MapDocument } from "./mapDocument";
const CONTEXT = [
  {
    year: 2001,
    title: "中国加入世界贸易组织",
    titleEn: "China joins the WTO",
    description:
      "2001 年中国加入世界贸易组织。这是一条公共时代背景，可作为回忆线索。",
    descriptionEn:
      "China joined the WTO in 2001. This is public context, not a personal experience.",
    city: "北京",
    cityEn: "Beijing",
    lat: 39.9042,
    lng: 116.4074,
  },
  {
    year: 2008,
    title: "北京奥运会",
    titleEn: "Beijing Olympics",
    description:
      "2008 年北京举办夏季奥运会。这段时代背景是否与你的记忆有关，由你决定。",
    descriptionEn:
      "Beijing hosted the Summer Olympics in 2008. Only you can say whether this mattered in your life.",
    city: "北京",
    cityEn: "Beijing",
    lat: 39.9042,
    lng: 116.4074,
  },
  {
    year: 2020,
    title: "疫情改变日常生活",
    titleEn: "The pandemic changes daily life",
    description:
      "2020 年，疫情影响了许多地区的出行、学习与工作。这是时代背景，并非对个人经历的推断。",
    descriptionEn:
      "In 2020 the pandemic affected travel, study and work in many places. This is context, not an inference about your experience.",
    city: "",
    cityEn: "",
    lat: 0,
    lng: 0,
  },
  {
    year: 2023,
    title: "杭州亚运会",
    titleEn: "Hangzhou Asian Games",
    description:
      "杭州于 2023 年举办亚运会。这是一条公共事件，可选择保留或移除。",
    descriptionEn:
      "Hangzhou hosted the Asian Games in 2023. You can keep or remove this public context.",
    city: "杭州",
    cityEn: "Hangzhou",
    lat: 30.2741,
    lng: 120.1551,
  },
];
export function starterMap(
  profile: UserProfile,
  locale: "zh" | "en",
): MapDocument {
  const birth: EraNode = {
    id: uid(),
    title: `出生在${profile.birthCity}`,
    titleEn: `Born in ${profile.birthCity}`,
    description: "根据你填写的出生年份与城市创建。你可以补充家人的回忆。",
    descriptionEn:
      "Created from the birth year and city you provided. Add your family’s memories when you are ready.",
    year: profile.birthYear,
    userAge: 0,
    city: profile.birthCity,
    cityEn: profile.birthCity,
    lat: profile.birthCityLat ?? 0,
    lng: profile.birthCityLng ?? 0,
    category: "personal",
    importance: 7,
    emotionalTone: "neutral",
    source: "confirmed",
    timePrecision: "year",
  };
  const events = CONTEXT.filter(
    (e) => e.year >= profile.birthYear && e.year <= new Date().getFullYear(),
  )
    .slice(-3)
    .map((e) => ({
      ...e,
      id: uid(),
      userAge: e.year - profile.birthYear,
      category: "historical_event" as const,
      importance: 3,
      emotionalTone: "neutral" as const,
      source: "era" as const,
      timePrecision: "year" as const,
    }));
  return positionDocument({
    version: 1,
    profile,
    nodes: [birth, ...events],
    connections: [],
    branches: [],
    composer: "",
    locale,
  });
}
export function demoMap(locale: "zh" | "en"): MapDocument {
  const profile = {
    birthYear: 1995,
    birthCity: "杭州",
    currentCity: "上海",
    birthCityLat: 30.2741,
    birthCityLng: 120.1551,
    currentCityLat: 31.2304,
    currentCityLng: 121.4737,
  };
  const doc = starterMap(profile, locale);
  const sample = [
    {
      year: 2013,
      title: "第一次独自离开家",
      titleEn: "Leaving home for the first time",
      description:
        "示例故事：带着两个箱子去外地上学。到了宿舍才发现，妈妈把一张纸条塞在了外套口袋里。",
      descriptionEn:
        "Fictional example: Two suitcases, a new school, and a note from Mum in a coat pocket.",
      city: "南京",
      lat: 32.0603,
      lng: 118.7969,
    },
    {
      year: 2018,
      title: "在上海安顿下来",
      titleEn: "Finding a home in Shanghai",
      description:
        "示例故事：开始第一份工作。周末和朋友沿着江边跑步，慢慢熟悉了这座城市。",
      descriptionEn:
        "Fictional example: A first job and weekend runs with friends made a new city feel familiar.",
      city: "上海",
      lat: 31.2304,
      lng: 121.4737,
    },
  ].map((e) => ({
    ...e,
    id: uid(),
    cityEn: e.city,
    userAge: e.year - 1995,
    rawText: e.description,
    category: "personal" as const,
    importance: 7,
    emotionalTone: "warm" as const,
    source: "user" as const,
    timePrecision: "year" as const,
  }));
  return positionDocument({ ...doc, nodes: [...doc.nodes, ...sample] });
}
