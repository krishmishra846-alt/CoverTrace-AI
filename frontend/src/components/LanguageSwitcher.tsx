"use client";

import React from "react";
import { motion } from "framer-motion";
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
      className="inline-flex items-center gap-0.5 rounded-lg border border-[#E2E9E6] bg-[#F6F8F6] p-0.5"
      role="group"
      aria-label="Language selector"
    >
      {!compact && (
        <span className="pl-2 pr-1 text-[#667A78]" aria-hidden="true">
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
            className={`relative min-h-[30px] rounded-md px-2.5 text-xs font-semibold transition-colors ${
              active ? "text-white" : "text-[#17343B] hover:text-[#087E78]"
            }`}
            aria-pressed={active}
          >
            {active && (
              <motion.span
                layoutId="covertrace-lang-pill"
                transition={{ type: "spring", stiffness: 460, damping: 34 }}
                className="absolute inset-0 rounded-md bg-[#087E78]"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
