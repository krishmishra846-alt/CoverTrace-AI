"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ShieldCheck, LogOut, RefreshCw, AlertTriangle } from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase";
import { useToast } from "@/components/ToastProvider";

export default function SecuritySettingsPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [aal, setAal] = useState<string>("—");
  const [factors, setFactors] = useState<Array<{ id: string; friendly_name?: string; status: string; created_at?: string }>>([]);

  useEffect(() => {
    const load = async () => {
      const sb = getSupabaseBrowserClient();
      if (!sb) {
        setAal("local-dev");
        return;
      }
      const [{ data: aalData }, { data: factorData }] = await Promise.all([
        sb.auth.mfa.getAuthenticatorAssuranceLevel(),
        sb.auth.mfa.listFactors(),
      ]);
      setAal(aalData?.currentLevel || "aal1");
      setFactors((factorData?.totp || []) as typeof factors);
    };
    load();
  }, []);

  const handleGlobalSignOut = async () => {
    const sb = getSupabaseBrowserClient();
    if (sb) {
      await sb.auth.signOut({ scope: "global" });
    }
    localStorage.removeItem("covertrace_auth_token");
    localStorage.removeItem("covertrace_user_email");
    showToast("Signed out of all sessions");
    router.push("/");
  };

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
        <h1 className="text-2xl font-extrabold text-[#17343B]">Security &amp; Two-Factor Authentication</h1>

        <section className="rounded-xl border border-[#E2E9E6] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#17343B]">
              <ShieldCheck className="h-4 w-4 text-[#087E78]" />
              Mandatory Authenticator Status
            </h2>
            <span className="rounded-full bg-[#EAF4F2] px-3 py-1 text-xs font-bold text-[#087E78]">
              Session AAL: {aal.toUpperCase()}
            </span>
          </div>

          {!isSupabaseConfigured() ? (
            <div className="flex items-start gap-2 rounded-lg border border-[#F2D398] bg-[#FFF3DF] p-3 text-xs text-[#9A5B00]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Configure <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to manage live Supabase TOTP factors.
              </span>
            </div>
          ) : factors.length === 0 ? (
            <div className="space-y-2">
              <p className="text-xs text-[#667A78]">No verified TOTP authenticator enrolled yet.</p>
              <Link
                href="/auth/setup-mfa"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#087E78] px-4 text-xs font-semibold text-white"
              >
                Enroll Authenticator
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {factors.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between rounded-lg border border-[#E2E9E6] bg-[#F6F8F6] p-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-[#17343B]">{f.friendly_name || "Authenticator App"}</p>
                    <p className="text-[#667A78]">Status: {f.status}</p>
                  </div>
                  <Link
                    href="/auth/setup-mfa"
                    className="inline-flex items-center gap-1 rounded-md border border-[#E2E9E6] bg-white px-3 py-1.5 font-semibold text-[#17343B] hover:bg-[#EAF4F2]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Replace Authenticator
                  </Link>
                </div>
              ))}
            </div>
          )}

          <p className="text-xs leading-relaxed text-[#667A78]">
            Because MFA is mandatory for Real Workspace access, removing your only factor returns
            the account to required TOTP enrollment. If you lose access to all authenticators,
            contact CoverTrace support for verified administrative recovery.
          </p>
        </section>

        <section className="rounded-xl border border-[#E2E9E6] bg-white p-6 space-y-3">
          <h2 className="text-sm font-bold text-[#17343B]">Active Sessions</h2>
          <p className="text-xs text-[#667A78]">
            Revoke all active refresh tokens across every browser and device.
          </p>
          <button
            type="button"
            onClick={handleGlobalSignOut}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#F2C3BC] bg-[#FCECE9] px-4 text-xs font-semibold text-[#A62B1F] hover:bg-[#F9DDD8]"
          >
            <LogOut className="h-4 w-4" />
            <span>Log out of all devices</span>
          </button>
        </section>
      </main>
    </div>
  );
}
