"use client";

import { useRouter, usePathname } from "next/navigation";
import { Globe } from "lucide-react";

interface LanguageSwitcherProps {
  locale: string;
  inline?: boolean;
}

export function LanguageSwitcher({
  locale,
  inline = false,
}: LanguageSwitcherProps) {
  const router = useRouter();
  const pathname = usePathname();

  function switchLocale() {
    const newLocale = locale === "zh" ? "en" : "zh";
    const segments = pathname.split("/");
    segments[1] = newLocale;
    router.push(segments.join("/"));
  }

  return (
    <button
      onClick={switchLocale}
      className={
        inline
          ? "button-secondary"
          : "language-switch fixed top-4 right-4 z-50 flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm text-white/50 hover:text-white/80 transition-all duration-200"
      }
      style={{
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.08)",
        backdropFilter: "blur(12px)",
      }}
    >
      <Globe size={13} />
      <span className="font-medium tracking-wide">
        {locale === "zh" ? "EN" : "中文"}
      </span>
    </button>
  );
}
