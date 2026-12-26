"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  RotateCcw,
  Sparkles,
  Loader2,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useLanguage } from "@/lib/i18n";
import { api } from "@/lib/api";
import { useToast } from "@/components/ToastProvider";

const DEMO_COPY = {
  en: {
    badge: "Demo Workspace · Fictional Data Only",
    title: "Explore CoverTrace with a synthetic claim",
    desc: "No login required. Inspect four consistent, entirely fictional PDFs (policy schedule, hospital invoice, discharge summary, and settlement letter), run the real 9-step audit agent, verify red-team counter-evidence, and test multilingual communication.",
    isolation:
      "Demo cases are strictly isolated from Guest and Real Workspace accounts. Demo activity never enters any personal account history.",
    openBtn: "Explore Sample Case (CT-2048)",
    resetBtn: "Reset Sample Case",
    backendReady: "Backend API connected",
    backendDown: "Backend API unreachable",
    retry: "Retry",
    navDemo: "Demo",
    navGuest: "Guest",
    navReal: "Real Workspace",
    navSignIn: "Sign In",
    navSignUp: "Create Account",
  },
  hi: {
    badge: "डेमो कार्यक्षेत्र · केवल काल्पनिक डेटा",
    title: "नमूना बीमा दावे के साथ CoverTrace देखें",
    desc: "लॉगिन आवश्यक नहीं है। चार सुसंगत काल्पनिक PDF (पॉलिसी अनुसूची, अस्पताल बिल, डिस्चार्ज सारांश और निपटान पत्र) देखें, वास्तविक 9-चरणीय ऑडिट एजेंट चलाएँ और बहुभाषी संवाद परखें।",
    isolation:
      "डेमो केस गेस्ट और रियल कार्यक्षेत्र खातों से पूरी तरह अलग हैं। डेमो गतिविधि कभी भी व्यक्तिगत खाते में नहीं जुड़ती।",
    openBtn: "नमूना केस खोलें (CT-2048)",
    resetBtn: "नमूना केस रीसेट करें",
    backendReady: "बैकएंड API जुड़ा हुआ है",
    backendDown: "बैकएंड API उपलब्ध नहीं है",
    retry: "पुनः प्रयास करें",
    navDemo: "डेमो",
    navGuest: "गेस्ट",
    navReal: "रियल कार्यक्षेत्र",
    navSignIn: "साइन इन",
    navSignUp: "खाता बनाएँ",
  },
  mr: {
    badge: "डेमो कार्यक्षेत्र · केवळ काल्पनिक माहिती",
    title: "नमुना विमा दाव्यासह CoverTrace पहा",
    desc: "लॉगिनची गरज नाही. चार सुसंगत काल्पनिक PDF (पॉलिसी अनुसूची, रुग्णालय बिल, डिस्चार्ज सारांश आणि निपटारा पत्र) पहा, खरा 9-टप्प्यांचा ऑडिट एजंट चालवा आणि बहुभाषिक संवाद तपासा.",
    isolation:
      "डेमो केसेस गेस्ट आणि रियल कार्यक्षेत्र खात्यांपासून पूर्णपणे वेगळ्या आहेत. डेमो माहिती कधीही वैयक्तिक खात्यात जात नाही.",
    openBtn: "नमुना केस उघडा (CT-2048)",
    resetBtn: "नमुना केस रीसेट करा",
    backendReady: "बैकएंड API जोडलेले आहे",
    backendDown: "बैकएंड API उपलब्ध नाही",
    retry: "पुन्हा प्रयत्न करा",
    navDemo: "डेमो",
    navGuest: "गेस्ट",
    navReal: "रियल कार्यक्षेत्र",
    navSignIn: "साइन इन",
    navSignUp: "खाते तयार करा",
  },
} as const;

export default function DemoWorkspacePage() {
  const router = useRouter();
  const { lang } = useLanguage();
  const copy = DEMO_COPY[lang];
  const { showToast } = useToast();
  const [busy, setBusy] = useState<"load" | "reset" | null>(null);
  const [apiStatus, setApiStatus] = useState<"checking" | "ready" | "error">("checking");
  const [apiError, setApiError] = useState<string | null>(null);

  const checkBackend = useCallback(async () => {
    setApiStatus("checking");
    setApiError(null);
    try {
      await api.ready();
      setApiStatus("ready");
    } catch (err) {
      setApiStatus("error");
      setApiError(err instanceof Error ? err.message : copy.backendDown);
    }
  }, [copy.backendDown]);

  useEffect(() => {
    checkBackend();
  }, [checkBackend]);

  const openSample = async (reset: boolean) => {
    setBusy(reset ? "reset" : "load");
    setApiError(null);
    try {
      const sample = reset ? await api.resetSampleCase() : await api.loadSampleCase();
      showToast(reset ? copy.resetBtn : copy.openBtn);
      router.push(`/workspace/${sample.case_id}/documents`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.backendDown;
      setApiError(msg);
      showToast(msg, "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8F6] text-[#17343B]">
      <header className="border-b border-[#E2E9E6] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 md:px-8">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#087E78] text-xs font-extrabold text-white">
              CT
            </span>
            <span className="text-sm font-extrabold">
              CoverTrace <span className="text-[#087E78]">AI</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-4 text-xs font-semibold md:flex" aria-label="Workspace modes">
            <Link href="/demo" className="text-[#087E78]">
              {copy.navDemo}
            </Link>
            <Link href="/guest" className="text-[#667A78] hover:text-[#17343B]">
              {copy.navGuest}
            </Link>
            <Link href="/app" className="text-[#667A78] hover:text-[#17343B]">
              {copy.navReal}
            </Link>
            <Link href="/auth/login" className="text-[#667A78] hover:text-[#17343B]">
              {copy.navSignIn}
            </Link>
            <Link
              href="/auth/sign-up"
              className="rounded-lg bg-[#087E78] px-3 py-1.5 text-white hover:bg-[#066661]"
            >
              {copy.navSignUp}
            </Link>
          </nav>

          <LanguageSwitcher compact />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 md:px-8">
        <div className="rounded-2xl border border-[#E2E9E6] bg-white p-6 shadow-sm md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CEDCEE] bg-[#EEF3FA] px-3 py-1 text-xs font-bold text-[#244B7A]">
              <Sparkles className="h-3.5 w-3.5" />
              {copy.badge}
            </span>

            {apiStatus === "ready" ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF4F2] px-2.5 py-1 text-xs font-semibold text-[#087E78]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {copy.backendReady}
              </span>
            ) : apiStatus === "checking" ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F8F6] px-2.5 py-1 text-xs font-semibold text-[#667A78]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              </span>
            ) : (
              <button
                type="button"
                onClick={checkBackend}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#F2C3BC] bg-[#FCECE9] px-2.5 py-1 text-xs font-semibold text-[#A62B1F]"
              >
                <AlertCircle className="h-3.5 w-3.5" />
                <span>{copy.backendDown}</span>
                <RefreshCw className="h-3 w-3" />
              </button>
            )}
          </div>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#17343B] md:text-3xl">
            {copy.title}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#667A78]">{copy.desc}</p>

          <div className="mt-6 rounded-xl border border-[#E2E9E6] bg-[#F6F8F6] p-4 text-xs text-[#667A78]">
            <p className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#087E78]" />
              <span>{copy.isolation}</span>
            </p>
          </div>

          {apiError && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F2C3BC] bg-[#FCECE9] p-3 text-xs text-[#A62B1F]">
              <span>{apiError}</span>
              <button
                type="button"
                onClick={checkBackend}
                className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 font-semibold text-[#A62B1F]"
              >
                <RefreshCw className="h-3 w-3" />
                {copy.retry}
              </button>
            </div>
          )}

          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => openSample(false)}
              disabled={busy !== null}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#087E78] px-6 text-sm font-semibold text-white hover:bg-[#066661] disabled:opacity-60"
            >
              {busy === "load" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              <span>{copy.openBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => openSample(true)}
              disabled={busy !== null}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-[#E2E9E6] bg-white px-5 text-sm font-semibold text-[#17343B] hover:bg-[#EAF4F2] disabled:opacity-60"
            >
              {busy === "reset" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RotateCcw className="h-4 w-4" />
              )}
              <span>{copy.resetBtn}</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
