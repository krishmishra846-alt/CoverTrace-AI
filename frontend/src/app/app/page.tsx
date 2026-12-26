"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Archive,
  RotateCcw,
  Trash2,
  Settings,
  LogOut,
  ArrowRight,
  FolderOpen,
} from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { StatusBadge } from "@/components/StatusBadge";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase";
import { api } from "@/lib/api";
import { formatINR } from "@/lib/format";
import type { CaseSummaryItem } from "@/lib/types";
import { useToast } from "@/components/ToastProvider";

export default function RealWorkspaceDashboard() {
  const router = useRouter();
  const { showToast } = useToast();
  const [cases, setCases] = useState<CaseSummaryItem[]>([]);
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const list = await api.listCases("real");
      setCases(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load Real Workspace", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      const sb = getSupabaseBrowserClient();
      if (sb && isSupabaseConfigured()) {
        const { data: sess } = await sb.auth.getSession();
        if (!sess.session) {
          router.replace("/auth/login");
          return;
        }
        if (!sess.session.user.email_confirmed_at) {
          router.replace("/auth/verify-email");
          return;
        }
        const { data: aalData } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aalData?.currentLevel !== "aal2") {
          router.replace(
            aalData?.nextLevel === "aal2" ? "/auth/mfa-challenge" : "/auth/setup-mfa"
          );
          return;
        }
        localStorage.setItem("covertrace_auth_token", sess.session.access_token);
        setUserEmail(sess.session.user.email || null);
        await load();
        return;
      }

      const token = localStorage.getItem("covertrace_auth_token");
      const email = localStorage.getItem("covertrace_user_email");
      if (!token) {
        router.replace("/auth/login");
        return;
      }
      setUserEmail(email);
      await load();
    };
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSignOut = async () => {
    const sb = getSupabaseBrowserClient();
    if (sb) {
      try {
        await sb.auth.signOut();
      } catch {
        // ignore network errors during sign out; clear local markers below
      }
    }
    localStorage.removeItem("covertrace_auth_token");
    localStorage.removeItem("covertrace_user_email");
    localStorage.removeItem("covertrace_user_name");
    localStorage.removeItem("covertrace_user_role");
    showToast("Signed out of Real Workspace");
    router.push("/");
  };

  const handleArchiveToggle = async (c: CaseSummaryItem) => {
    try {
      if (c.archived_at) {
        await api.restoreCase(c.case_id);
        showToast(`Restored ${c.case_id}`);
      } else {
        await api.archiveCase(c.case_id);
        showToast(`Archived ${c.case_id}`);
      }
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Action failed", "error");
    }
  };

  const handleDelete = async (caseId: string) => {
    try {
      await api.deleteCase(caseId);
      setCases((prev) => prev.filter((c) => c.case_id !== caseId));
      showToast(`Deleted ${caseId}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Delete failed", "error");
    }
  };

  const filtered = cases.filter((c) => {
    const isArch = Boolean(c.archived_at);
    if (showArchived !== isArch) return false;
    if (!query.trim()) return true;
    const hay = `${c.case_id} ${c.title} ${c.insurer_name || ""} ${c.claim_reference || ""}`.toLowerCase();
    return hay.includes(query.trim().toLowerCase());
  });

  return (
    <div className="min-h-screen bg-[#F6F8F6] text-[#17343B]">
      <header className="border-b border-[#E2E9E6] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 md:px-8">
          <div className="flex items-center gap-3">
            <Link href="/app" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#087E78] text-xs font-extrabold text-white">
                CT
              </span>
              <span className="text-sm font-extrabold">
                CoverTrace <span className="text-[#087E78]">Real</span>
              </span>
            </Link>
            {userEmail && (
              <span className="hidden rounded-full bg-[#EAF4F2] px-2.5 py-0.5 text-xs font-semibold text-[#087E78] sm:inline">
                {userEmail}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <LanguageSwitcher compact />
            <Link
              href="/app/settings"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E9E6] bg-white text-[#17343B] hover:bg-[#EAF4F2]"
              aria-label="Settings"
            >
              <Settings className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E9E6] bg-white text-[#667A78] hover:bg-[#FCECE9] hover:text-[#A62B1F]"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#17343B]">
              Your Private Cases
            </h1>
            <p className="mt-1 text-sm text-[#667A78]">
              Isolated Real Workspace. Synthetic demo cases never appear here.
            </p>
          </div>
          <Link
            href="/workspace/new?mode=real"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#087E78] px-5 text-sm font-semibold text-white hover:bg-[#066661]"
          >
            <Plus className="h-4 w-4" />
            <span>Create New Case</span>
          </Link>
        </div>

        {/* Search & archive filter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-3 h-4 w-4 text-[#667A78]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search cases, insurer, or claim ID…"
              className="min-h-[40px] w-full rounded-lg border border-[#E2E9E6] bg-white pl-9 pr-3 text-sm focus:border-[#087E78]"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E2E9E6] bg-white px-4 text-xs font-semibold text-[#17343B] hover:bg-[#EAF4F2]"
          >
            <Archive className="h-3.5 w-3.5" />
            <span>{showArchived ? "Show Active Cases" : "Show Archived"}</span>
          </button>
        </div>

        {loading ? (
          <div className="h-40 animate-pulse rounded-xl border border-[#E2E9E6] bg-white" />
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E2E9E6] bg-white p-12 text-center">
            <FolderOpen className="mx-auto mb-3 h-8 w-8 text-[#087E78]" />
            <h2 className="text-lg font-bold text-[#17343B]">
              Your cases will appear here.
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-[#667A78]">
              Start by creating an insurance claim audit. Upload your policy and claim documents
              when you&apos;re ready.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/workspace/new?mode=real"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#087E78] px-5 text-sm font-semibold text-white hover:bg-[#066661]"
              >
                <Plus className="h-4 w-4" />
                <span>Create New Case</span>
              </Link>
              <Link
                href="/demo"
                className="inline-flex min-h-[42px] items-center rounded-lg border border-[#E2E9E6] bg-white px-5 text-sm font-semibold text-[#17343B] hover:bg-[#EAF4F2]"
              >
                Explore Demo Workspace
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((c) => (
              <div
                key={c.case_id}
                className="flex flex-col gap-4 rounded-xl border border-[#E2E9E6] bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#EAF4F2] px-2 py-0.5 text-xs font-bold text-[#087E78]">
                      {c.case_id}
                    </span>
                    <StatusBadge status={c.case_status} />
                  </div>
                  <h3 className="truncate text-base font-bold text-[#17343B]">{c.title}</h3>
                  <p className="text-xs text-[#667A78]">
                    {c.document_count} doc(s) · {c.finding_count} finding(s)
                    {c.billed_amount ? ` · Billed ${formatINR(c.billed_amount)}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleArchiveToggle(c)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E9E6] text-[#667A78] hover:bg-[#F6F8F6]"
                    aria-label={c.archived_at ? "Restore" : "Archive"}
                  >
                    {c.archived_at ? <RotateCcw className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(c.case_id)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E9E6] text-[#667A78] hover:bg-[#FCECE9] hover:text-[#A62B1F]"
                    aria-label="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <Link
                    href={`/workspace/${c.case_id}/documents`}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E2E9E6] px-3.5 text-xs font-semibold text-[#17343B] hover:bg-[#EAF4F2]"
                  >
                    Open <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
