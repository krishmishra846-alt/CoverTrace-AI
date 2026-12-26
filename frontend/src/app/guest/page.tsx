"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, ArrowRight, ShieldAlert, Loader2 } from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { api } from "@/lib/api";
import { useToast } from "@/components/ToastProvider";

export default function GuestWorkspacePage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [accepted, setAccepted] = useState(false);
  const [starting, setStarting] = useState(false);

  const handleStartGuest = async () => {
    setStarting(true);
    try {
      await api.createGuestSession();
      showToast("Temporary Guest session initialized (24h retention)");
      router.push("/workspace/new?mode=guest");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not start guest session", "error");
    } finally {
      setStarting(false);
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
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F2D398] bg-[#FFF3DF] px-3 py-1 text-xs font-bold text-[#9A5B00]">
            <Clock className="h-3.5 w-3.5" />
            Guest Workspace · Temporary 24-Hour Storage
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#17343B]">
            Try a real case without registering
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#667A78]">
            Upload your own PDFs and run the complete CoverTrace audit using an isolated,
            server-managed HttpOnly session cookie. Other guests cannot view or guess your case.
          </p>

          <div className="mt-6 space-y-2 rounded-xl border border-[#F2D398] bg-[#FFF3DF] p-4 text-xs text-[#17343B]">
            <p className="flex items-start gap-2 font-semibold text-[#9A5B00]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Important retention notice</span>
            </p>
            <ul className="list-disc space-y-1 pl-6 text-[#667A78]">
              <li>Guest uploads are NOT permanent storage and expire automatically after 24 hours.</li>
              <li>You can delete your temporary case at any time or choose to migrate it into a Real Workspace account later with explicit confirmation.</li>
            </ul>
          </div>

          <label className="mt-6 flex cursor-pointer items-start gap-2.5 text-sm text-[#17343B]">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#087E78]"
            />
            <span>
              I understand that Guest Workspace cases are temporary and automatically purged after
              24 hours.
            </span>
          </label>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={!accepted || starting}
              onClick={handleStartGuest}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#087E78] px-6 text-sm font-semibold text-white hover:bg-[#066661] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              <span>Start Temporary Case</span>
            </button>
            <Link
              href="/auth/sign-up"
              className="inline-flex min-h-[46px] items-center rounded-lg border border-[#E2E9E6] bg-white px-5 text-sm font-semibold text-[#17343B] hover:bg-[#EAF4F2]"
            >
              Create Permanent Account Instead
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
