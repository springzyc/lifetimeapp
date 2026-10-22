"use client";

import {
  X,
  Lock,
  Sparkles,
  GitBranch,
  Heart,
  Telescope,
  type LucideIcon,
} from "lucide-react";
import { useUserStore } from "@/store/useUserStore";
import type { FeatureKey } from "@/lib/featureGate";

const GOLD = "#C9A84C";

interface FeatureMeta {
  icon: LucideIcon;
  color: string;
  labelZh: string;
  labelEn: string;
  descZh: string;
  descEn: string;
}

const FEATURE_META: Record<FeatureKey, FeatureMeta> = {
  insight: {
    icon: Sparkles,
    color: "#FFD700",
    labelZh: "AI 人生洞察",
    labelEn: "AI Life Insight",
    descZh: "基于你的人生轨迹，AI 教练为你揭示规律、预警风险、发现机会。",
    descEn:
      "Your personal AI coach reveals patterns, warns risks, and uncovers opportunities from your life trajectory.",
  },
  destiny: {
    icon: Heart,
    color: "#F472B6",
    labelZh: "缘分交叉",
    labelEn: "Destiny Intersection",
    descZh: "与朋友对比人生轨迹，发现你们在哪些城市、哪些年份曾经擦肩而过。",
    descEn:
      "Compare life paths with a friend and discover cities and years where your fates almost crossed.",
  },
  parallel: {
    icon: GitBranch,
    color: "#818CF8",
    labelZh: "平行人生",
    labelEn: "Parallel Life",
    descZh:
      "如果当初做了不同的选择，你的人生会走向何处？AI 为你推演另一条人生线。",
    descEn:
      "What if you made a different choice? AI simulates an alternate life path for you.",
  },
  future: {
    icon: Telescope,
    color: "#34D399",
    labelZh: "未来沙盘",
    labelEn: "Future Sandbox",
    descZh: "设定一个大胆的假设，AI 为你推演未来 5-15 年最可能的人生走向。",
    descEn:
      "Set a bold hypothesis and let AI simulate your most likely life path over the next 5-15 years.",
  },
};

interface PaywallModalProps {
  feature: FeatureKey;
  locale: string;
  onClose: () => void;
}

export function PaywallModal({ feature, locale, onClose }: PaywallModalProps) {
  const { openAuthModal } = useUserStore();
  const isZh = locale !== "en";
  const meta = FEATURE_META[feature];
  const Icon = meta.icon;

  function handleLogin() {
    onClose();
    openAuthModal("login");
  }

  function handleRegister() {
    onClose();
    openAuthModal("register");
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      style={{ background: "rgba(3,3,12,0.75)", backdropFilter: "blur(6px)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="animate-modal-in relative flex flex-col w-full sm:w-auto"
        style={{
          background: "rgba(8,8,22,0.98)",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: "22px 22px 0 0",
          maxWidth: 420,
          boxShadow: "0 -20px 80px rgba(0,0,0,0.8)",
        }}
      >
        {/* Gold top hairline */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 1,
            background: `linear-gradient(90deg, transparent, ${GOLD}60, transparent)`,
            borderRadius: "22px 22px 0 0",
          }}
        />

        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-0">
          <div
            style={{
              width: 36,
              height: 4,
              borderRadius: 2,
              background: "rgba(255,255,255,0.12)",
            }}
          />
        </div>

        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg"
          style={{
            color: "rgba(255,255,255,0.3)",
            background: "rgba(255,255,255,0.05)",
          }}
        >
          <X size={14} />
        </button>

        <div className="px-6 pt-5 pb-8 flex flex-col gap-5">
          {/* Feature icon + lock */}
          <div className="flex items-center gap-3">
            <div
              className="relative flex items-center justify-center rounded-2xl"
              style={{
                width: 56,
                height: 56,
                background: `${meta.color}15`,
                border: `1px solid ${meta.color}30`,
              }}
            >
              <Icon size={22} style={{ color: meta.color }} />
              <div
                className="absolute -bottom-1 -right-1 flex items-center justify-center rounded-full"
                style={{
                  width: 18,
                  height: 18,
                  background: "rgba(8,8,22,1)",
                  border: "1px solid rgba(255,255,255,0.1)",
                }}
              >
                <Lock size={9} style={{ color: GOLD }} />
              </div>
            </div>
            <div>
              <h2
                style={{
                  color: "rgba(255,252,245,0.92)",
                  fontSize: 17,
                  fontWeight: 700,
                  lineHeight: 1.2,
                }}
              >
                {isZh ? meta.labelZh : meta.labelEn}
              </h2>
              <p
                style={{
                  color: GOLD,
                  fontSize: 11,
                  marginTop: 3,
                  fontWeight: 500,
                }}
              >
                {isZh ? "登录即可解锁" : "Login to unlock"}
              </p>
            </div>
          </div>

          {/* Description */}
          <p
            style={{
              color: "rgba(255,255,255,0.5)",
              fontSize: 13,
              lineHeight: 1.7,
            }}
          >
            {isZh ? meta.descZh : meta.descEn}
          </p>

          {/* Benefits */}
          <div
            style={{
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.06)",
              borderRadius: 14,
              padding: "14px 16px",
            }}
          >
            <p
              style={{
                color: "rgba(255,255,255,0.35)",
                fontSize: 10,
                fontWeight: 600,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                marginBottom: 10,
              }}
            >
              {isZh ? "登录后解锁" : "Unlock after login"}
            </p>
            {[
              isZh ? "跨设备数据云同步" : "Cross-device cloud sync",
              isZh ? "所有 AI 洞察功能" : "All AI insight features",
              isZh ? "跨设备同步与备份" : "Permanent life data storage",
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2.5 mb-2 last:mb-0">
                <div
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: "50%",
                    background: GOLD,
                    flexShrink: 0,
                  }}
                />
                <span style={{ color: "rgba(255,255,255,0.55)", fontSize: 12 }}>
                  {item}
                </span>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2.5">
            <button
              onClick={handleRegister}
              className="w-full py-3.5 rounded-xl font-semibold transition-all active:scale-95"
              style={{
                background: `linear-gradient(135deg, ${GOLD}E0, #E8C05A)`,
                color: "#1a1200",
                fontSize: 15,
              }}
            >
              {isZh ? "免费注册" : "Register Free"}
            </button>
            <button
              onClick={handleLogin}
              className="w-full py-3 rounded-xl transition-all active:scale-95"
              style={{
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.09)",
                color: "rgba(255,255,255,0.55)",
                fontSize: 14,
              }}
            >
              {isZh ? "已有账号，去登录" : "Already have an account"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
