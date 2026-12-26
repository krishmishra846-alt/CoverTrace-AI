"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, Lock, Globe } from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

export default function SettingsPage() {
  const [email, setEmail] = useState("—");
  const [role, setRole] = useState("policyholder");
  const [retention, setRetention] = useState("manual");

  useEffect(() => {
    setEmail(localStorage.getItem("covertrace_user_email") || "—");
    setRole(localStorage.getItem("covertrace_user_role") || "policyholder");
    setRetention(localStorage.getItem("covertrace_retention") || "manual");
  }, []);

  return (
    <div className="min-h-screen bg-[#F6F8F6] text-[#17343B]">
      <header className="border-b border-[#E2E9E6] bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 md:px-8">
          <Link href="/app" className="inline-flex items-center gap-2 text-sm font-semibold text-[#17343B]">
            <ArrowLeft className="h-4 w-4" /> Back to Real Workspace
          </Link>
          <LanguageSwitcher compact />
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-8 md:px-8">
        <h1 className="text-2xl font-extrabold text-[#17343B]">Workspace Settings</h1>

        <section className="rounded-xl border border-[#E2E9E6] bg-white p-6 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#17343B]">
            <ShieldCheck className="h-4 w-4 text-[#087E78]" /> Profile & Identity
          </h2>
          <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-[#667A78]">Email</p>
              <p className="font-semibold">{email}</p>
            </div>
            <div>
              <p className="text-xs text-[#667A78]">Role</p>
              <p className="font-semibold capitalize">{role.replace(/_/g, " ")}</p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-[#E2E9E6] bg-white p-6 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#17343B]">
            <Globe className="h-4 w-4 text-[#087E78]" /> Language Preference
          </h2>
          <p className="text-xs text-[#667A78]">
            Choose your preferred language for all labels, navigation, and reports. Persisted locally
            and synced to Supabase once SUPABASE_URL is connected.
          </p>
          <LanguageSwitcher />
        </section>

        <section className="rounded-xl border border-[#E2E9E6] bg-white p-6 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#17343B]">
            <Lock className="h-4 w-4 text-[#087E78]" /> Data Retention & Privacy
          </h2>
          <select
            value={retention}
            onChange={(e) => {
              setRetention(e.target.value);
              localStorage.setItem("covertrace_retention", e.target.value);
            }}
            className="min-h-[40px] rounded-lg border border-[#E2E9E6] bg-white px-3 text-sm"
          >
            <option value="immediate">Delete PDFs immediately after analysis</option>
            <option value="24h">Retain for 24 hours</option>
            <option value="7d">Retain for 7 days</option>
            <option value="manual">Retain until manually deleted</option>
          </select>
          <p className="text-xs text-[#667A78]">
            Security status: RLS enabled in migration `001` &amp; `002`. Service-role secret stays
            strictly server-side. MFA authenticator enrollment activates once Supabase Auth URL is
            configured.
          </p>
        </section>
      </main>
    </div>
  );
}
