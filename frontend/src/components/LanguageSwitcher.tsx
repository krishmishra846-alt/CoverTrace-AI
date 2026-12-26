"use client";

import React from "react";
import { Globe } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import type { LanguageCode } from "@/lib/types";

const OPTIONS: Array<{ code: LanguageCode; label: string }> = [
  { code: "en", label: "EN" },
  { code: "hi", label: "हिन्दी" },
  { code: "mr", label: "मराठी" },
];

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      className="inline-flex items-center gap-0.5 rounded-lg border border-[#DCE5E7] bg-white p-0.5"
      role="group"
      aria-label="Language selector"
    >
      {!compact && (
        <span className="pl-2 pr-1 text-[#526670]" aria-hidden="true">
          <Globe className="h-3.5 w-3.5" />
        </span>
      )}
      {OPTIONS.map((opt) => {
        const active = lang === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => setLang(opt.code)}
            className={`min-h-[30px] rounded-md px-2.5 text-xs font-semibold transition-colors ${
              active
                ? "bg-[#087F75] text-white"
                : "text-[#142C3D] hover:bg-[#EAF5F2]"
            }`}
            aria-pressed={active}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
