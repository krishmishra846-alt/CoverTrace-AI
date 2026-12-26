"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { RefreshCw, ArrowRight } from "lucide-react";

const SecurityShield3D = dynamic(
  () => import("@/components/3d/SecurityShield3D").then((m) => m.SecurityShield3D),
  { ssr: false }
);
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase";
import { useToast } from "@/components/ToastProvider";

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return email;
  const head = local.slice(0, 2);
  return `${head}${"*".repeat(Math.max(2, local.length - 2))}@${domain}`;
}

export default function VerifyEmailPage() {
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [resending, setResending] = useState(false);

  useEffect(() => {
    setEmail(localStorage.getItem("covertrace_user_email") || "");
  }, []);

  const handleResend = async () => {
    const sb = getSupabaseBrowserClient();
    if (!sb || !email) {
      showToast("Connect NEXT_PUBLIC_SUPABASE_URL to resend verification emails.", "error");
      return;
    }
    setResending(true);
    try {
      const { error } = await sb.auth.resend({ type: "signup", email });
      if (error) throw error;
      showToast("Verification email sent");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not resend email", "error");
    } finally {
      setResending(false);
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
          <LanguageSwitcher compact />
        </div>
      </header>

      <main className="mx-auto max-w-md px-4 py-14">
        <div className="rounded-2xl border border-[#E2E9E6] bg-white p-7 text-center shadow-sm">
          <div className="mx-auto mb-3 flex items-center justify-center">
            <SecurityShield3D size={72} verified />
          </div>
          <h1 className="text-2xl font-extrabold text-[#17343B]">Verify your email</h1>
          <p className="mt-2 text-sm text-[#667A78]">
            {email
              ? `We sent a verification link to ${maskEmail(email)}.`
              : "Check your inbox for your Supabase verification link."}
          </p>
          {!isSupabaseConfigured() && (
            <p className="mt-3 rounded-lg border border-[#F2D398] bg-[#FFF3DF] p-3 text-xs text-[#9A5B00]">
              Supabase Auth URL is not configured in frontend env yet. Set{" "}
              <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
              to enable live email verification.
            </p>
          )}
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="ct-btn-secondary inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[#E2E9E6] bg-white text-sm font-semibold text-[#17343B] hover:bg-[#EAF4F2]"
            >
              <RefreshCw className={`h-4 w-4 ${resending ? "animate-spin" : ""}`} />
              <span>Resend verification email</span>
            </button>
            <Link
              href="/auth/setup-mfa"
              className="ct-btn-primary inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#087E78] text-sm font-semibold text-white hover:bg-[#066661]"
            >
              <span>Continue to Authenticator Setup</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
