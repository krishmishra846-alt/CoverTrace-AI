"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, Loader2, AlertTriangle } from "lucide-react";

const SecurityShield3D = dynamic(
  () => import("@/components/3d/SecurityShield3D").then((m) => m.SecurityShield3D),
  { ssr: false }
);
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { OtpInput } from "@/components/OtpInput";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { useToast } from "@/components/ToastProvider";

export default function MfaChallengePage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [factors, setFactors] = useState<Array<{ id: string; friendly_name?: string }>>([]);
  const [selectedFactorId, setSelectedFactorId] = useState("");
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadFactors = async () => {
      const sb = getSupabaseBrowserClient();
      if (!sb) return;
      const { data } = await sb.auth.mfa.listFactors();
      const verified = (data?.totp || []).filter((f) => f.status === "verified");
      if (verified.length === 0) {
        router.replace("/auth/setup-mfa");
        return;
      }
      setFactors(verified);
      setSelectedFactorId(verified[0].id);
    };
    loadFactors();
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getSupabaseBrowserClient();
    if (!sb || !selectedFactorId) {
      setError("No verified authenticator factor available.");
      return;
    }
    if (code.length !== 6) {
      setError("Enter the 6-digit code from your authenticator app.");
      return;
    }
    setVerifying(true);
    setError(null);
    try {
      const { data: chData, error: chErr } = await sb.auth.mfa.challenge({
        factorId: selectedFactorId,
      });
      if (chErr) throw chErr;

      const { error: verErr } = await sb.auth.mfa.verify({
        factorId: selectedFactorId,
        challengeId: chData.id,
        code,
      });
      if (verErr) throw verErr;

      const { data: aalData } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalData?.currentLevel !== "aal2") {
        throw new Error("AAL2 verification could not be confirmed.");
      }
      const { data: sess } = await sb.auth.getSession();
      if (sess.session?.access_token) {
        localStorage.setItem("covertrace_auth_token", sess.session.access_token);
      }
      showToast("Identity verified");
      router.push("/app");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid code. Please try again.");
    } finally {
      setVerifying(false);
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
        <div className="rounded-2xl border border-[#E2E9E6] bg-white p-7 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-4">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-bold text-[#087E78]">
                <ShieldCheck className="h-4 w-4" />
                Two-Factor Challenge (AAL2)
              </div>
              <h1 className="text-2xl font-extrabold text-[#17343B]">Verify Your Identity</h1>
            </div>
            <SecurityShield3D size={68} verified />
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#667A78]">
            Open your authenticator application and enter the current six-digit code.
          </p>

          {factors.length > 1 && (
            <select
              value={selectedFactorId}
              onChange={(e) => setSelectedFactorId(e.target.value)}
              className="mt-4 min-h-[40px] w-full rounded-lg border border-[#E2E9E6] bg-white px-3 text-sm"
            >
              {factors.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.friendly_name || "Authenticator App"}
                </option>
              ))}
            </select>
          )}

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#F2C3BC] bg-[#FCECE9] p-3 text-xs text-[#A62B1F]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <OtpInput value={code} onChange={setCode} disabled={verifying} />
            <button
              type="submit"
              disabled={verifying || code.length !== 6}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#087E78] text-sm font-semibold text-white hover:bg-[#066661] disabled:opacity-50"
            >
              {verifying && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Verify</span>
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[#667A78]">
            Lost your authenticator?{" "}
            <Link href="/auth/login" className="font-semibold text-[#087E78] hover:underline">
              Back to sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
