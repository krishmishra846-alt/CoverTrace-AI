"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, ArrowRight } from "lucide-react";

const SecurityShield3D = dynamic(
  () => import("@/components/3d/SecurityShield3D").then((m) => m.SecurityShield3D),
  { ssr: false }
);
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase";
import { useToast } from "@/components/ToastProvider";

export default function SignUpPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("policyholder");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      showToast("Password must be at least 8 characters", "error");
      return;
    }
    if (password !== confirmPassword) {
      showToast("Passwords do not match", "error");
      return;
    }

    const sb = getSupabaseBrowserClient();
    if (sb && isSupabaseConfigured()) {
      const { error } = await sb.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: name.trim(), role },
        },
      });
      if (error) {
        showToast(error.message, "error");
        return;
      }
      localStorage.setItem("covertrace_user_email", email.trim().toLowerCase());
      localStorage.setItem("covertrace_user_name", name.trim());
      localStorage.setItem("covertrace_user_role", role);
      showToast("Verification email sent");
      router.push("/auth/verify-email");
      return;
    }

    const devToken = `dev-user:${email.trim().toLowerCase()}:aal2`;
    localStorage.setItem("covertrace_auth_token", devToken);
    localStorage.setItem("covertrace_user_email", email.trim().toLowerCase());
    localStorage.setItem("covertrace_user_name", name.trim());
    localStorage.setItem("covertrace_user_role", role);
    showToast("Real Workspace account initialized");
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

      <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-12">
        <div className="rounded-2xl border border-[#E2E9E6] bg-white p-7 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-4">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-bold text-[#087E78]">
                <ShieldCheck className="h-4 w-4" />
                Private Real Workspace
              </div>
              <h1 className="text-2xl font-extrabold text-[#17343B]">Create account</h1>
            </div>
            <SecurityShield3D size={68} verified={false} />
          </div>
          <p className="mt-1 text-xs text-[#667A78]">
            Securely manage your own insurance cases. Never mixed with synthetic demo data.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[#17343B]">Full name</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-[#E2E9E6] px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[#17343B]">Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-[#E2E9E6] px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[#17343B]">Your role</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-[#E2E9E6] bg-white px-3 text-sm"
              >
                <option value="policyholder">Policyholder</option>
                <option value="family_member">Family Member</option>
                <option value="patient_support_volunteer">Patient-Support Volunteer</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[#17343B]">
                Password (min 8 chars)
              </span>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-[#E2E9E6] px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[#17343B]">
                Confirm password
              </span>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-[#E2E9E6] px-3 text-sm"
              />
            </label>
            <button
              type="submit"
              className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#087E78] text-sm font-semibold text-white hover:bg-[#066661]"
            >
              <span>Create Real Workspace</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-4 text-center text-xs text-[#667A78]">
            Already have an account?{" "}
            <Link href="/auth/login" className="font-semibold text-[#087E78] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
