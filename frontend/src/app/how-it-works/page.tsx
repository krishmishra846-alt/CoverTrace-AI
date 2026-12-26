"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { HeroScene3D } from "@/components/HeroScene3D";
import { LandingScrollStory } from "@/components/LandingScrollStory";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { TalkToCoverTrace } from "@/components/TalkToCoverTrace";
import { useLanguage } from "@/lib/i18n";
import type { LanguageCode } from "@/lib/types";

const PAGE_COPY: Record<
  LanguageCode,
  {
    eyebrow: string;
    title: string;
    subtitle: string;
    exploreDemo: string;
    backHome: string;
  }
> = {
  en: {
    eyebrow: "EVIDENCE-FIRST ARCHITECTURE",
    title: "How CoverTrace Investigates Every Deduction",
    subtitle:
      "Explore our 3D document stack, 9-tool bounded agent pipeline, red-team verification, and multilingual output.",
    exploreDemo: "Explore Sample Case",
    backHome: "Back to Home",
  },
  hi: {
    eyebrow: "प्रमाण-आधारित आर्किटेक्चर",
    title: "CoverTrace हर कटौती की जाँच कैसे करता है",
    subtitle:
      "हमारा 3D दस्तावेज़ स्टैक, 9-टूल एजेंट पाइपलाइन, रेड-टीम सत्यापन और बहुभाषी संवाद देखें।",
    exploreDemo: "सैंपल केस देखें",
    backHome: "होम पर वापस जाएँ",
  },
  mr: {
    eyebrow: "पुराव्यावर आधारित रचना",
    title: "CoverTrace प्रत्येक कपातीचा तपास कसा करते",
    subtitle:
      "आमचा 3D दस्तऐवज संच, ९-साधनांचा एजंट, प्रतिवाद पडताळणी आणि बहुभाषिक संवाद पहा.",
    exploreDemo: "नमुना प्रकरण पहा",
    backHome: "मुख्यपृष्ठावर जा",
  },
};

export default function HowItWorksPage() {
  const { lang } = useLanguage();
  const c = PAGE_COPY[lang];

  return (
    <div className="min-h-screen bg-[#F5F8F8] text-[#142C3D]">
      <header className="sticky top-0 z-30 border-b border-[#DCE5E7] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#087F75] text-xs font-extrabold text-white">
              CT
            </span>
            <span className="text-sm font-extrabold">
              CoverTrace <span className="text-[#087F75]">AI</span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <LanguageSwitcher compact />
            <Link
              href="/demo"
              className="ct-btn-primary inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#087F75] px-4 text-xs font-semibold text-white"
            >
              <span>{c.exploreDemo}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-12 md:grid-cols-12 md:px-8">
          <div className="md:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#BFE0D7] bg-[#EAF5F2] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#087F75]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{c.eyebrow}</span>
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#142C3D] md:text-4xl">
              {c.title}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#526670] md:text-base">
              {c.subtitle}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/demo"
                className="ct-btn-primary inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#087F75] px-5 text-sm font-semibold text-white"
              >
                <span>{c.exploreDemo}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/"
                className="ct-btn-secondary inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DCE5E7] bg-white px-5 text-sm font-semibold text-[#142C3D]"
              >
                <span>{c.backHome}</span>
              </Link>
            </div>
          </div>
          <div className="md:col-span-6">
            <HeroScene3D />
          </div>
        </section>

        <LandingScrollStory />
      </main>

      <TalkToCoverTrace />
    </div>
  );
}
