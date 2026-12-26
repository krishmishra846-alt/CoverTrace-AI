"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  ShieldAlert,
  Languages,
  Lock,
  Loader2,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { HeroScene3D } from "@/components/HeroScene3D";
import { LandingScrollStory } from "@/components/LandingScrollStory";
import { TalkToCoverTrace } from "@/components/TalkToCoverTrace";
import { api } from "@/lib/api";
import { useToast } from "@/components/ToastProvider";

const WS_CARDS = {
  en: {
    demoBadge: "Demo Workspace",
    demoTitle: "Try Demo Workspace",
    demoDesc: "Explore CoverTrace with a realistic fictional insurance case. No account required.",
    demoCta: "Explore Sample Case",
    realBadge: "Real Workspace",
    realTitle: "Create Your Real Workspace",
    realDesc: "Securely manage your own insurance cases, documents and audit history.",
    realCreate: "Create Account",
    realSignIn: "Sign In",
    guestBadge: "Guest Workspace",
    guestTitle: "Continue as Guest",
    guestDesc: "Start a temporary real case without registering. Uploaded data expires after 24 hours.",
    guestCta: "Start Temporary Case",
  },
  hi: {
    demoBadge: "डेमो कार्यक्षेत्र",
    demoTitle: "डेमो कार्यक्षेत्र आज़माएँ",
    demoDesc: "काल्पनिक बीमा केस के साथ CoverTrace देखें। किसी खाते की आवश्यकता नहीं।",
    demoCta: "नमूना केस देखें",
    realBadge: "रियल कार्यक्षेत्र",
    realTitle: "अपना रियल कार्यक्षेत्र बनाएँ",
    realDesc: "अपने वास्तविक बीमा केस, दस्तावेज़ और ऑडिट इतिहास को सुरक्षित रूप से प्रबंधित करें।",
    realCreate: "खाता बनाएँ",
    realSignIn: "साइन इन",
    guestBadge: "गेस्ट कार्यक्षेत्र",
    guestTitle: "गेस्ट के रूप में जारी रखें",
    guestDesc: "पंजीकरण के बिना अस्थायी केस शुरू करें। अपलोड डेटा 24 घंटे बाद स्वतः हट जाता है।",
    guestCta: "अस्थायी केस शुरू करें",
  },
  mr: {
    demoBadge: "प्रात्यक्षिक कार्यक्षेत्र",
    demoTitle: "प्रात्यक्षिक कार्यक्षेत्र वापरून पहा",
    demoDesc: "काल्पनिक विमा दाव्यासह CoverTrace तपासा. खात्याची आवश्यकता नाही.",
    demoCta: "नमुना केस पहा",
    realBadge: "वैयक्तिक कार्यक्षेत्र",
    realTitle: "तुमचे वैयक्तिक कार्यक्षेत्र तयार करा",
    realDesc: "तुमच्या खऱ्या विमा केसेस, कागदपत्रे आणि ऑडिट इतिहास सुरक्षितपणे व्यवस्थापित करा.",
    realCreate: "खाते तयार करा",
    realSignIn: "साइन इन",
    guestBadge: "अतिथी कार्यक्षेत्र",
    guestTitle: "अतिथी म्हणून पुढे जा",
    guestDesc: "नोंदणीशिवाय तात्पुरती केस सुरू करा. अपलोड केलेली माहिती २४ तासांनंतर आपोआप हटवली जाते.",
    guestCta: "तात्पुरती केस सुरू करा",
  },
} as const;

export default function LandingPage() {
  const { lang, t } = useLanguage();
  const ws = WS_CARDS[lang];
  const router = useRouter();
  const { showToast } = useToast();
  const [loadingSample, setLoadingSample] = useState(false);

  const handleExploreSample = async () => {
    setLoadingSample(true);
    try {
      const sample = await api.loadSampleCase();
      router.push(`/workspace/${sample.case_id}/documents`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load sample case", "error");
    } finally {
      setLoadingSample(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F8F8] text-[#142C3D]">
      {/* Header */}
      <header className="border-b border-[#DCE5E7] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 md:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#087F75] text-xs font-extrabold text-white">
              CT
            </span>
            <span className="text-base font-extrabold tracking-tight text-[#142C3D]">
              CoverTrace <span className="text-[#087F75]">AI</span>
            </span>
          </Link>
          <div className="flex items-center gap-3 md:gap-5">
            <a
              href="#how-it-works"
              className="hidden text-sm font-medium text-[#526670] hover:text-[#142C3D] sm:inline"
            >
              {t.nav.howItWorks}
            </a>
            <a
              href="#privacy"
              className="hidden text-sm font-medium text-[#526670] hover:text-[#142C3D] sm:inline"
            >
              {t.nav.privacy}
            </a>
            <LanguageSwitcher />
            <Link
              href="/workspace"
              className="hidden rounded-lg border border-[#DCE5E7] bg-white px-3.5 py-2 text-sm font-semibold text-[#142C3D] hover:bg-[#EAF5F2] sm:inline-flex"
            >
              {t.nav.cases}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Above-the-Fold (Z-Pattern) */}
      <section className="mx-auto max-w-6xl px-4 py-12 md:px-8 md:py-16">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <span className="inline-flex items-center rounded-full border border-[#BFE0D7] bg-[#EAF5F2] px-3 py-1 text-xs font-bold tracking-wide text-[#087F75]">
              {t.landing.eyebrow}
            </span>
            <h1 className="text-3xl font-extrabold leading-[1.15] tracking-tight text-[#142C3D] sm:text-4xl lg:text-[42px]">
              {t.landing.headline}
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[#526670]">
              {t.landing.subhead}
            </p>
            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
              <Link
                href="/workspace/new"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#087F75] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#06665E]"
              >
                <span>{t.landing.startCase}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={handleExploreSample}
                disabled={loadingSample}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-[#DCE5E7] bg-white px-6 text-sm font-semibold text-[#142C3D] transition-colors hover:bg-[#EAF5F2] disabled:opacity-60"
              >
                {loadingSample && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{t.landing.exploreSample}</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2 pt-2 text-xs font-semibold text-[#526670]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#087F75]" />
                {t.landing.proof1}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#087F75]" />
                {t.landing.proof2}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#087F75]" />
                {t.landing.proof3}
              </span>
            </div>
          </div>

          {/* Right Column: Interactive 3D CoverTrace Document Stack */}
          <div className="lg:col-span-5">
            <HeroScene3D />
          </div>
        </div>
      </section>

      {/* 3-Workspace Selector (Demo / Real / Guest) */}
      <section className="mx-auto max-w-6xl px-4 pb-12 md:px-8">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="flex flex-col justify-between rounded-2xl border border-[#E2E9E6] bg-white p-6 transition-transform hover:-translate-y-1">
            <div>
              <span className="inline-block rounded-full bg-[#EEF3FA] px-2.5 py-0.5 text-[11px] font-bold text-[#244B7A]">
                {ws.demoBadge}
              </span>
              <h3 className="mt-3 text-base font-bold text-[#17343B]">{ws.demoTitle}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#667A78]">{ws.demoDesc}</p>
            </div>
            <Link
              href="/demo"
              className="ct-btn-secondary mt-5 inline-flex min-h-[42px] items-center justify-center rounded-lg border border-[#E2E9E6] bg-white px-4 text-sm font-semibold text-[#17343B]"
            >
              {ws.demoCta}
            </Link>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border-2 border-[#087E78] bg-white p-6 shadow-sm transition-transform hover:-translate-y-1">
            <div>
              <span className="inline-block rounded-full bg-[#EAF4F2] px-2.5 py-0.5 text-[11px] font-bold text-[#087E78]">
                {ws.realBadge}
              </span>
              <h3 className="mt-3 text-base font-bold text-[#17343B]">{ws.realTitle}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#667A78]">{ws.realDesc}</p>
            </div>
            <div className="mt-5 flex gap-2">
              <Link
                href="/auth/sign-up"
                className="ct-btn-primary inline-flex min-h-[42px] flex-1 items-center justify-center rounded-lg bg-[#087E78] px-3 text-sm font-semibold text-white"
              >
                {ws.realCreate}
              </Link>
              <Link
                href="/auth/login"
                className="ct-btn-secondary inline-flex min-h-[42px] items-center justify-center rounded-lg border border-[#E2E9E6] bg-white px-4 text-sm font-semibold text-[#17343B]"
              >
                {ws.realSignIn}
              </Link>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-[#E2E9E6] bg-white p-6 transition-transform hover:-translate-y-1">
            <div>
              <span className="inline-block rounded-full bg-[#FFF3DF] px-2.5 py-0.5 text-[11px] font-bold text-[#9A5B00]">
                {ws.guestBadge}
              </span>
              <h3 className="mt-3 text-base font-bold text-[#17343B]">{ws.guestTitle}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#667A78]">{ws.guestDesc}</p>
            </div>
            <Link
              href="/guest"
              className="ct-btn-secondary mt-5 inline-flex min-h-[42px] items-center justify-center rounded-lg border border-[#E2E9E6] bg-white px-4 text-sm font-semibold text-[#17343B]"
            >
              {ws.guestCta}
            </Link>
          </div>
        </div>
      </section>

      {/* Cinematic 5-Part Scroll Story */}
      <LandingScrollStory />

      {/* Bento Grid: Investigate · Challenge · Communicate */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 pb-12 md:px-8">
        <h2 className="mb-5 text-xl font-bold text-[#142C3D]">{t.landing.verbsTitle}</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#DCE5E7] bg-white p-6">
            <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF5F2] text-[#087F75]">
              <FileSearch className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-[#142C3D]">01. Investigate</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#526670]">
              {t.landing.investigateDesc}
            </p>
            <span className="mt-4 inline-block rounded-full bg-[#EAF5F2] px-2.5 py-1 text-xs font-semibold text-[#087F75]">
              Evidence first
            </span>
          </div>

          <div className="rounded-2xl border border-[#DCE5E7] bg-white p-6">
            <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF3DF] text-[#9A5B00]">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-[#142C3D]">02. Challenge</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#526670]">
              {t.landing.challengeDesc}
            </p>
            <span className="mt-4 inline-block rounded-full bg-[#FFF3DF] px-2.5 py-1 text-xs font-semibold text-[#9A5B00]">
              Truth over certainty
            </span>
          </div>

          <div className="rounded-2xl border border-[#DCE5E7] bg-white p-6">
            <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF3FA] text-[#244B7A]">
              <Languages className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-[#142C3D]">03. Communicate</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#526670]">
              {t.landing.communicateDesc}
            </p>
            <span className="mt-4 inline-block rounded-full bg-[#EEF3FA] px-2.5 py-1 text-xs font-semibold text-[#244B7A]">
              EN · हिन्दी · मराठी
            </span>
          </div>
        </div>
      </section>

      {/* Privacy & Disclaimer Footer */}
      <footer id="privacy" className="border-t border-[#DCE5E7] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-xs text-[#526670] md:flex-row md:items-center md:justify-between md:px-8">
          <div className="flex items-start gap-2 md:max-w-2xl">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#087F75]" />
            <p className="leading-relaxed">{t.disclaimer}</p>
          </div>
          <p className="shrink-0 font-semibold text-[#142C3D]">{t.landing.langNote}</p>
        </div>
      </footer>
      <TalkToCoverTrace />
    </div>
  );
}
