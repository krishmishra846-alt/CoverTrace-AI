"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, RotateCcw, Sparkles, Loader2, ShieldCheck } from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { api } from "@/lib/api";
import { useToast } from "@/components/ToastProvider";

export default function DemoWorkspacePage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [busy, setBusy] = useState<"load" | "reset" | null>(null);

  const openSample = async (reset: boolean) => {
    setBusy(reset ? "reset" : "load");
    try {
      const sample = reset ? await api.resetSampleCase() : await api.loadSampleCase();
      showToast(reset ? "Sample case reset" : "Sample case ready");
      router.push(`/workspace/${sample.case_id}/documents`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load sample case", "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8F6] text-[#17343B]">
      <header className="border-b border-[#E2E9E6] bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 md:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#087E78] text-xs font-extrabold text-white">
              CT
            </span>
            <span className="text-sm font-extrabold">
              CoverTrace <span className="text-[#087E78]">AI</span>
            </span>
          </Link>
          <LanguageSwitcher />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-12 md:px-8">
        <div className="rounded-2xl border border-[#E2E9E6] bg-white p-8 shadow-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CEDCEE] bg-[#EEF3FA] px-3 py-1 text-xs font-bold text-[#244B7A]">
            <Sparkles className="h-3.5 w-3.5" />
            Demo Workspace · Fictional Data Only
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#17343B]">
            Explore CoverTrace with a synthetic claim
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#667A78]">
            No login required. Inspect four consistent, entirely fictional PDFs (policy schedule,
            hospital invoice, discharge summary, and settlement letter), run the real 9-step audit
            agent, verify red-team counter-evidence, and test multilingual communication in
            English, Hindi, and Marathi.
          </p>

          <div className="mt-6 rounded-xl border border-[#E2E9E6] bg-[#F6F8F6] p-4 text-xs text-[#667A78]">
            <p className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#087E78]" />
              <span>
                Demo cases are strictly isolated from Guest and Real Workspace accounts. Demo
                activity never enters any personal account history.
              </span>
            </p>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => openSample(false)}
              disabled={busy !== null}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#087E78] px-6 text-sm font-semibold text-white hover:bg-[#066661] disabled:opacity-60"
            >
              {busy === "load" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              <span>Explore Sample Case (CT-2048)</span>
            </button>
            <button
              type="button"
              onClick={() => openSample(true)}
              disabled={busy !== null}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-[#E2E9E6] bg-white px-5 text-sm font-semibold text-[#17343B] hover:bg-[#EAF4F2] disabled:opacity-60"
            >
              {busy === "reset" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
              <span>Reset Sample Case</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
