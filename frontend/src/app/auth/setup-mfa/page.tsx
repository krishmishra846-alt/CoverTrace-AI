"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";

const SecurityShield3D = dynamic(
  () => import("@/components/3d/SecurityShield3D").then((m) => m.SecurityShield3D),
  { ssr: false }
);
import { ShieldCheck, KeyRound, Loader2, ArrowRight, AlertTriangle } from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { OtpInput } from "@/components/OtpInput";
import { AnimatedCheckmark } from "@/components/MotionPrimitives";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase";
import { useToast } from "@/components/ToastProvider";

export default function SetupMfaPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [factorId, setFactorId] = useState<string>("");
  const [qrSvg, setQrSvg] = useState<string>("");
  const [secret, setSecret] = useState<string>("");
  const [code, setCode] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [secured, setSecured] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enroll = async () => {
    setLoading(true);
    setError(null);
    const sb = getSupabaseBrowserClient();
    if (!sb) {
      setLoading(false);
      setError(
        "Supabase Auth is not configured yet (NEXT_PUBLIC_SUPABASE_URL missing). TOTP enrollment requires a live Supabase Auth project."
      );
      return;
    }
    try {
      const { data, error: enrollErr } = await sb.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "CoverTrace Authenticator",
      });
      if (enrollErr) throw enrollErr;
      setFactorId(data.id);
      setQrSvg(data.totp.qr_code);
      setSecret(data.totp.secret);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start MFA enrollment.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    enroll();
  }, []);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) {
      setError("Please enter the 6-digit code from your authenticator app.");
      return;
    }
    const sb = getSupabaseBrowserClient();
    if (!sb || !factorId) {
      setError("No active Supabase MFA enrollment found.");
      return;
    }
    setVerifying(true);
    setError(null);
    try {
      const { data: challengeData, error: chErr } = await sb.auth.mfa.challenge({
        factorId,
      });
      if (chErr) throw chErr;

      const { error: verErr } = await sb.auth.mfa.verify({
        factorId,
        challengeId: challengeData.id,
        code,
      });
      if (verErr) throw verErr;

      const { data: aalData } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalData?.currentLevel !== "aal2") {
        throw new Error("Session did not reach AAL2 assurance. Please try again.");
      }
      const { data: sessData } = await sb.auth.getSession();
      if (sessData.session?.access_token) {
        localStorage.setItem("covertrace_auth_token", sessData.session.access_token);
      }
      setSecured(true);
      showToast("Two-factor authentication verified (AAL2)");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid verification code.");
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

      <main className="mx-auto max-w-lg px-4 py-10">
        {secured ? (
          <div className="rounded-2xl border border-[#E2E9E6] bg-white p-8 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#EAF4F2] text-[#087E78]">
              <AnimatedCheckmark className="h-8 w-8" />
            </div>
            <h1 className="text-2xl font-extrabold text-[#17343B]">
              Your Real Workspace Is Secured.
            </h1>
            <p className="mt-2 text-sm text-[#667A78]">
              Authenticator TOTP is active and your session has AAL2 assurance.
            </p>
            <button
              type="button"
              onClick={() => router.push("/app")}
              className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#087E78] px-6 text-sm font-semibold text-white hover:bg-[#066661]"
            >
              <span>Continue to Real Workspace</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E2E9E6] bg-white p-7 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-4">
              <div>
                <div className="mb-2 flex items-center gap-2 text-xs font-bold text-[#087E78]">
                  <ShieldCheck className="h-4 w-4" />
                  Mandatory Step 3 of 3 · Authenticator MFA
                </div>
                <h1 className="text-2xl font-extrabold text-[#17343B]">
                  Secure Your Real Workspace
                </h1>
              </div>
              <SecurityShield3D size={72} verified={false} />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#667A78]">
              Your insurance policies and medical documents are private. Add an authenticator app
              (Google Authenticator, Microsoft Authenticator, or 1Password) to protect your
              account with an additional verification step.
            </p>

            {loading ? (
              <div className="my-8 flex justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-[#087E78]" />
              </div>
            ) : (
              <>
                {qrSvg && (
                  <div className="my-5 flex flex-col items-center gap-3 rounded-xl border border-[#E2E9E6] bg-[#F6F8F6] p-5">
                    <div
                      className="h-44 w-44 rounded-lg bg-white p-2"
                      dangerouslySetInnerHTML={{ __html: qrSvg }}
                    />
                    {secret && (
                      <div className="text-center">
                        <p className="text-[11px] font-semibold text-[#667A78]">
                          Manual setup key
                        </p>
                        <code className="mt-0.5 inline-flex items-center gap-1 rounded bg-white px-2.5 py-1 text-xs font-bold tracking-wider text-[#17343B]">
                          <KeyRound className="h-3 w-3 text-[#087E78]" />
                          {secret}
                        </code>
                      </div>
                    )}
                  </div>
                )}

                {error && (
                  <div className="my-4 flex items-start gap-2 rounded-lg border border-[#F2D398] bg-[#FFF3DF] p-3 text-xs text-[#9A5B00]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleVerify} className="mt-5 space-y-5">
                  <OtpInput
                    value={code}
                    onChange={setCode}
                    disabled={verifying || !isSupabaseConfigured()}
                  />
                  <button
                    type="submit"
                    disabled={verifying || code.length !== 6 || !isSupabaseConfigured()}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#087E78] text-sm font-semibold text-white hover:bg-[#066661] disabled:opacity-50"
                  >
                    {verifying && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>Verify and Continue</span>
                  </button>
                </form>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
