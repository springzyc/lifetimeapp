"use client";
import { useState } from "react";
import { trackEvent } from "@/lib/productEvents";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { CitySearchInput } from "./CitySearchInput";
import { EraSeedingFlow } from "./EraSeedingFlow";
import { LifePredictionFlow } from "./LifePredictionFlow";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { useUserStore } from "@/store/useUserStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { applyDocument } from "@/lib/localMap";
import { starterMap, demoMap } from "@/lib/starterMap";
import type { CityData } from "@/lib/geo/cities";
export function OnboardingFlow({
  locale,
}: {
  locale: string;
  translations?: unknown;
}) {
  const { step, profile } = useOnboardingStore();
  const [year, setYear] = useState(1995);
  const [birth, setBirth] = useState<CityData | null>(null);
  const [current, setCurrent] = useState<CityData | null>(null);
  const [error, setError] = useState("");
  const en = locale === "en";
  const lang = en ? "en" : "zh";
  if (step === "complete") return null;
  if (step === "seeding" && profile)
    return (
      <EraSeedingFlow
        locale={locale}
        birthYear={profile.birthYear}
        birthCity={profile.birthCity}
        currentCity={profile.currentCity}
      />
    );
  if (step === "prediction" && profile)
    return (
      <LifePredictionFlow
        locale={locale}
        birthYear={profile.birthYear}
        birthCity={profile.birthCity}
        currentCity={profile.currentCity}
      />
    );
  function start(e: React.FormEvent) {
    e.preventDefault();
    trackEvent("onboarding_started");
    if (
      !birth ||
      !Number.isInteger(year) ||
      year < 1900 ||
      year > new Date().getFullYear()
    ) {
      setError(
        en
          ? "Choose a birth city and a valid year."
          : "请选择出生城市并填写有效年份。",
      );
      return;
    }
    const now = current ?? birth;
    useWorkspaceStore.setState({ isDemo: false, locale: lang });
    applyDocument(
      starterMap(
        {
          birthYear: year,
          birthCity: birth.name,
          birthCityLat: birth.lat,
          birthCityLng: birth.lng,
          currentCity: now.name,
          currentCityLat: now.lat,
          currentCityLng: now.lng,
        },
        lang,
      ),
    );
    trackEvent("onboarding_completed");
  }
  return (
    <main className="onboarding-page">
      <div className="onboarding-layout">
        <section className="onboarding-intro">
          <p className="eyebrow">STARTRACE · 星迹</p>
          <h1>
            {en ? (
              <>
                Keep the moments.
                <br />
                See your story.
              </>
            ) : (
              <>
                记下重要时刻，
                <br />
                看见自己走过的路。
              </>
            )}
          </h1>
          <p className="onboarding-lead">
            {en
              ? "A place for the people, places and choices you want to remember. Start with one real moment."
              : "把想记住的人、去过的地方、做过的选择，慢慢连成你的人生地图。从一件小事开始。"}
          </p>
          <div
            className="story-preview"
            aria-label={en ? "Fictional example" : "虚构示例"}
          >
            <p className="eyebrow">
              {en ? "A FICTIONAL EXAMPLE" : "示例 · 虚构故事"}
            </p>
            <div className="preview-event">
              <span>2013</span>
              <div>
                <h3>
                  {en ? "The first time I left home" : "第一次独自离开家"}
                </h3>
                <p>
                  {en
                    ? "Two suitcases. A note from Mum in my coat pocket."
                    : "两个箱子。外套口袋里，是妈妈偷偷塞的纸条。"}
                </p>
              </div>
            </div>
            <div className="preview-event">
              <span>2018</span>
              <div>
                <h3>
                  {en ? "A city started to feel like home" : "开始熟悉一座城市"}
                </h3>
                <p>
                  {en
                    ? "A first job, new friends, and runs along the river."
                    : "第一份工作，新认识的朋友，还有江边的晚风。"}
                </p>
              </div>
            </div>
            <button
              className="text-button"
              onClick={() => {
                useWorkspaceStore.setState({ isDemo: true });
                applyDocument(demoMap(lang));
              }}
            >
              {en ? "Explore this example" : "先看看示例"}{" "}
              <ArrowUpRight size={16} />
            </button>
          </div>
          <p className="muted">
            {en
              ? "Your records stay yours. Export whenever you need."
              : "你的经历，由你讲述。随时可以导出留存。"}
          </p>
        </section>
        <section className="onboarding-form">
          <div className="mb-7">
            <Sparkles className="mb-4" color="#C9A84C" size={24} />
            <h2>{en ? "Begin your map" : "从这里开始"}</h2>
            <p className="muted mt-2">
              {en
                ? "No waiting for AI. Your map opens immediately."
                : "填写基本信息，即刻进入地图。无需等待 AI。"}
            </p>
          </div>
          <form className="memory-form" onSubmit={start}>
            <label>
              {en ? "Birth year" : "出生年份"}
              <input
                aria-label={en ? "Birth year" : "出生年份"}
                type="number"
                min="1900"
                max={new Date().getFullYear()}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
              />
            </label>
            <div>
              <label className="field-label">
                {en ? "Birth city" : "出生城市"}
              </label>
              <CitySearchInput
                value={birth?.name ?? ""}
                onChange={setBirth}
                locale={locale}
                placeholder={en ? "Search birth city" : "搜索并选择出生城市"}
              />
            </div>
            <div>
              <label className="field-label">
                {en ? "Current city (optional)" : "现居城市（选填）"}
              </label>
              <CitySearchInput
                value={current?.name ?? ""}
                onChange={setCurrent}
                locale={locale}
                placeholder={
                  en ? "Same as birth city by default" : "默认与出生城市相同"
                }
              />
            </div>
            {error && (
              <p role="alert" className="error-text">
                {error}
              </p>
            )}
            <button className="button-primary" type="submit">
              {en ? "Start my life map" : "开始我的人生地图"}{" "}
              <ArrowUpRight size={17} />
            </button>
          </form>
          <p className="muted mt-4">
            {en
              ? "Saved on this browser first. Sign in whenever you want cloud sync."
              : "先保存在当前浏览器，需要跨设备使用时再登录同步。"}
          </p>
          <button
            className="text-button mt-5"
            onClick={() => useUserStore.getState().openAuthModal("login")}
          >
            {en ? "Already have an account? Sign in" : "已有账号？登录找回地图"}
          </button>
        </section>
      </div>
    </main>
  );
}
