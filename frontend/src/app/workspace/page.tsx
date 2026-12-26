"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  RotateCcw,
  Trash2,
  ArrowRight,
  FileText,
  Sparkles,
  Loader2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useLanguage } from "@/lib/i18n";
import { api } from "@/lib/api";
import { formatINR, formatRelativeDate } from "@/lib/format";
import type { CaseSummaryItem } from "@/lib/types";
import { useToast } from "@/components/ToastProvider";

export default function WorkspaceDashboard() {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const router = useRouter();
  const [cases, setCases] = useState<CaseSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busySample, setBusySample] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CaseSummaryItem | null>(null);
  const [runtimeMode, setRuntimeMode] = useState<string>("");

  const fetchCases = async () => {
    try {
      const [list, readyInfo] = await Promise.all([api.listCases(), api.ready()]);
      setCases(list);
      setRuntimeMode(readyInfo.runtime_mode);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not reach backend API", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCases();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLoadSample = async (reset = false) => {
    setBusySample(true);
    try {
      const c = reset ? await api.resetSampleCase() : await api.loadSampleCase();
      await fetchCases();
      showToast(reset ? "Sample case CT-2048 reset" : "Sample case CT-2048 ready");
      router.push(`/workspace/${c.case_id}/documents`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load sample case", "error");
    } finally {
      setBusySample(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteCase(deleteTarget.case_id);
      setCases((prev) => prev.filter((c) => c.case_id !== deleteTarget.case_id));
      showToast(`Deleted case ${deleteTarget.case_id}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Delete failed", "error");
    } finally {
      setDeleteTarget(null);
    }
  };

  const totalDocs = cases.reduce((acc, c) => acc + c.document_count, 0);
  const totalFindings = cases.reduce((acc, c) => acc + c.finding_count, 0);

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Top bar */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#142C3D]">
              {t.dashboard.greeting}
            </h1>
            <p className="mt-1 text-sm text-[#526670]">{t.dashboard.subtitle}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleLoadSample(true)}
              disabled={busySample}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#DCE5E7] bg-white px-3.5 text-sm font-semibold text-[#142C3D] hover:bg-[#EAF5F2] disabled:opacity-60"
            >
              {busySample ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RotateCcw className="h-4 w-4" />
              )}
              <span>{t.dashboard.resetSample}</span>
            </button>
            <Link
              href="/workspace/new"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#087F75] px-4 text-sm font-semibold text-white hover:bg-[#06665E]"
            >
              <Plus className="h-4 w-4" />
              <span>{t.dashboard.newCase}</span>
            </Link>
          </div>
        </div>

        {/* Compact Bento KPIs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[#DCE5E7] bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#526670]">
              {t.dashboard.activeCases}
            </p>
            <p className="mt-2 text-3xl font-extrabold text-[#142C3D]">
              {String(cases.length).padStart(2, "0")}
            </p>
          </div>
          <div className="rounded-xl border border-[#DCE5E7] bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#526670]">
              {t.dashboard.docsUploaded}
            </p>
            <p className="mt-2 text-3xl font-extrabold text-[#142C3D]">
              {String(totalDocs).padStart(2, "0")}
            </p>
          </div>
          <div className="rounded-xl border border-[#DCE5E7] bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#526670]">
              {t.dashboard.findingsLogged}
            </p>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <p className="text-3xl font-extrabold text-[#142C3D]">
                {String(totalFindings).padStart(2, "0")}
              </p>
              {runtimeMode && (
                <span className="rounded-full bg-[#EAF5F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#087F75]">
                  {runtimeMode === "gemini_function_calling" ? "Gemini Live" : "Deterministic Ready"}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Case List */}
        <div>
          <h2 className="mb-3 text-base font-bold text-[#142C3D]">{t.dashboard.yourCases}</h2>
          {loading ? (
            <div className="space-y-3">
              {[1, 2].map((k) => (
                <div
                  key={k}
                  className="h-28 animate-pulse rounded-xl border border-[#DCE5E7] bg-white"
                />
              ))}
            </div>
          ) : cases.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#DCE5E7] bg-white p-10 text-center">
              <Sparkles className="mx-auto mb-3 h-7 w-7 text-[#087F75]" />
              <p className="text-sm text-[#526670]">{t.dashboard.noCases}</p>
              <button
                type="button"
                onClick={() => handleLoadSample(false)}
                className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#087F75] px-4 text-sm font-semibold text-white hover:bg-[#06665E]"
              >
                {t.dashboard.loadSample}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {cases.map((c) => {
                const nextHref =
                  c.finding_count > 0
                    ? `/workspace/${c.case_id}/audit`
                    : `/workspace/${c.case_id}/documents`;
                return (
                  <div
                    key={c.case_id}
                    className="flex flex-col gap-4 rounded-xl border border-[#DCE5E7] bg-white p-5 transition-colors hover:border-[#087F75]/50 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[#EAF5F2] px-2 py-0.5 text-xs font-bold text-[#087F75]">
                          {c.case_id}
                        </span>
                        {c.is_sample && (
                          <span className="rounded-full border border-[#CEDCEE] bg-[#EEF3FA] px-2 py-0.5 text-[11px] font-semibold text-[#244B7A]">
                            Synthetic Sample
                          </span>
                        )}
                        <StatusBadge status={c.case_status} />
                      </div>
                      <h3 className="truncate text-base font-bold text-[#142C3D]">{c.title}</h3>
                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#526670]">
                        <span className="inline-flex items-center gap-1">
                          <FileText className="h-3.5 w-3.5" />
                          {c.document_count} {t.dashboard.documents}
                        </span>
                        {c.billed_amount && (
                          <span>
                            {t.dashboard.billedAmount}:{" "}
                            <strong className="text-[#142C3D]">{formatINR(c.billed_amount)}</strong>
                          </span>
                        )}
                        {c.approved_amount && (
                          <span>
                            {t.dashboard.approvedAmount}:{" "}
                            <strong className="text-[#142C3D]">{formatINR(c.approved_amount)}</strong>
                          </span>
                        )}
                        {c.total_difference && (
                          <span>
                            {t.dashboard.difference}:{" "}
                            <strong className="text-[#9A5B00]">{formatINR(c.total_difference)}</strong>
                          </span>
                        )}
                        <span>Updated {formatRelativeDate(c.updated_at)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(c)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCE5E7] bg-white text-[#526670] hover:border-[#F2C3BC] hover:bg-[#FCECE9] hover:text-[#A62B1F]"
                        aria-label={`${t.dashboard.deleteCase} ${c.case_id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      <Link
                        href={nextHref}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#DCE5E7] bg-white px-4 text-sm font-semibold text-[#142C3D] hover:bg-[#EAF5F2]"
                      >
                        <span>{t.dashboard.openCase}</span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#142C3D]/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#DCE5E7] bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-[#142C3D]">
              Delete case {deleteTarget.case_id}?
            </h3>
            <p className="mt-2 text-sm text-[#526670]">
              This removes the case record and all uploaded temporary PDF files from this workspace.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[40px] rounded-lg border border-[#DCE5E7] px-4 text-sm font-semibold text-[#142C3D] hover:bg-[#F5F8F8]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="min-h-[40px] rounded-lg bg-[#A62B1F] px-4 text-sm font-semibold text-white hover:bg-[#8E2318]"
              >
                {t.dashboard.deleteCase}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
