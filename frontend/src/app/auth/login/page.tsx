"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, ArrowRight } from "lucide-react";

const SecurityShield3D = dynamic(
  () => import("@/components/3d/SecurityShield3D").then((m) => m.SecurityShield3D),
  { ssr: false }
);
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase";
import { useToast } from "@/components/ToastProvider";

export default function LoginPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@") || password.length < 6) {
      showToast("Please enter a valid email and password", "error");
      return;
    }

    const sb = getSupabaseBrowserClient();
    if (sb && isSupabaseConfigured()) {
      const { data, error } = await sb.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        showToast(error.message, "error");
        return;
      }
      if (data.session?.access_token) {
        localStorage.setItem("covertrace_auth_token", data.session.access_token);
        localStorage.setItem("covertrace_user_email", email.trim().toLowerCase());
      }
      if (!data.user?.email_confirmed_at) {
        router.push("/auth/verify-email");
        return;
      }
      const { data: aalData } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalData?.currentLevel === "aal2") {
        router.push("/app");
      } else if (aalData?.nextLevel === "aal2") {
        router.push("/auth/mfa-challenge");
      } else {
        router.push("/auth/setup-mfa");
      }
      return;
    }

    // Local dev session marker when Supabase URL is not yet connected
    const devToken = `dev-user:${email.trim().toLowerCase()}:aal2`;
    localStorage.setItem("covertrace_auth_token", devToken);
    localStorage.setItem("covertrace_user_email", email.trim().toLowerCase());
    showToast("Signed in to Real Workspace");
    router.push("/app");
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

      <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-14">
        <div className="rounded-2xl border border-[#E2E9E6] bg-white p-7 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-4">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-bold text-[#087E78]">
                <Lock className="h-4 w-4" />
                Real Workspace Authentication
              </div>
              <h1 className="text-2xl font-extrabold text-[#17343B]">Sign in</h1>
            </div>
            <SecurityShield3D size={68} verified />
          </div>
          <p className="mt-1 text-xs text-[#667A78]">
            Access your private insurance claim cases, documents, and audit history.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#17343B]">Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="min-h-[42px] w-full rounded-lg border border-[#E2E9E6] px-3 text-sm focus:border-[#087E78]"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#17343B]">Password</span>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="min-h-[42px] w-full rounded-lg border border-[#E2E9E6] px-3 pr-10 text-sm focus:border-[#087E78]"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2.5 top-2.5 text-[#667A78]"
                  aria-label="Toggle password visibility"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#087E78] text-sm font-semibold text-white hover:bg-[#066661]"
            >
              <span>Sign in</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[#667A78]">
            New to CoverTrace?{" "}
            <Link href="/auth/sign-up" className="font-semibold text-[#087E78] hover:underline">
              Create account
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
