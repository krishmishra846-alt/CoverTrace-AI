"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ShieldAlert,
  FileText,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useLanguage } from "@/lib/i18n";
import { api } from "@/lib/api";
import { formatINR } from "@/lib/format";
import type { CaseRecord } from "@/lib/types";
import { useToast } from "@/components/ToastProvider";

function EvidenceViewerInner() {
  const { caseId } = useParams<{ caseId: string }>();
  const searchParams = useSearchParams();
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [caseData, setCaseData] = useState<CaseRecord | null>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [activeDocId, setActiveDocId] = useState<string>("");
  const [activePage, setActivePage] = useState(1);
  const [mobileTab, setMobileTab] = useState<"source" | "finding">("finding");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const c = await api.getCase(caseId);
        setCaseData(c);
        const paramFinding = searchParams.get("finding");
        let idx = 0;
        if (paramFinding && c.findings.length > 0) {
          const found = c.findings.findIndex((f) => f.finding_id === paramFinding);
          if (found >= 0) idx = found;
        }
        setSelectedIdx(idx);
        const ev = c.findings[idx]?.supporting_evidence?.[0];
        if (ev) {
          setActiveDocId(ev.document_id);
          setActivePage(ev.page_number);
        } else if (c.documents[0]) {
          setActiveDocId(c.documents[0].document_id);
          setActivePage(1);
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Could not load evidence", "error");
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId]);

  const selectFinding = (idx: number) => {
    if (!caseData || !caseData.findings[idx]) return;
    setSelectedIdx(idx);
    const ev = caseData.findings[idx].supporting_evidence?.[0];
    if (ev) {
      setActiveDocId(ev.document_id);
      setActivePage(ev.page_number);
    }
  };

  const handleMarkReviewed = async () => {
    if (!caseData || !caseData.findings[selectedIdx]) return;
    const fid = caseData.findings[selectedIdx].finding_id;
    try {
      const updated = await api.saveReview(caseId, { reviewed_finding_ids: [fid] });
      setCaseData(updated);
      showToast(`Marked ${fid} as reviewed`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save review", "error");
    }
  };

  if (loading) {
    return (
      <AppShell caseId={caseId}>
        <div className="h-96 animate-pulse rounded-xl border border-[#DCE5E7] bg-white" />
      </AppShell>
    );
  }

  if (!caseData || caseData.findings.length === 0) {
    return (
      <AppShell caseId={caseId}>
        <div className="rounded-xl border border-[#DCE5E7] bg-white p-8 text-center text-sm text-[#526670]">
          Run the audit agent first to inspect page-linked evidence.
        </div>
      </AppShell>
    );
  }

  const finding = caseData.findings[selectedIdx];
  const activeDoc =
    caseData.documents.find((d) => d.document_id === activeDocId) ||
    caseData.documents[0];
  const maxPages = activeDoc?.page_count || 1;

  return (
    <AppShell caseId={caseData.case_id} caseTitle={caseData.title}>
      <div className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold text-[#526670]">
              {caseData.case_id} / Evidence / {finding.finding_id}
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#142C3D]">
              {finding.title}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={finding.status} />
            {finding.amount_inr && (
              <span className="rounded-lg border border-[#DCE5E7] bg-white px-3 py-1 text-sm font-extrabold text-[#142C3D]">
                {formatINR(finding.amount_inr)}
              </span>
            )}
          </div>
        </div>

        {/* Finding switcher strip */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {caseData.findings.map((f, idx) => (
            <button
              key={f.finding_id}
              type="button"
              onClick={() => selectFinding(idx)}
              className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                idx === selectedIdx
                  ? "border-[#087F75] bg-[#EAF5F2] text-[#087F75]"
                  : "border-[#DCE5E7] bg-white text-[#526670] hover:bg-[#F5F8F8]"
              }`}
            >
              {f.finding_id} · {f.title.slice(0, 26)}
            </button>
          ))}
        </div>

        {/* Mobile Tab Switcher */}
        <div className="flex rounded-lg border border-[#DCE5E7] bg-white p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab("source")}
            className={`min-h-[38px] flex-1 rounded-md text-xs font-semibold ${
              mobileTab === "source" ? "bg-[#087F75] text-white" : "text-[#526670]"
            }`}
          >
            {t.evidence.sourceTab}
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("finding")}
            className={`min-h-[38px] flex-1 rounded-md text-xs font-semibold ${
              mobileTab === "finding" ? "bg-[#087F75] text-white" : "text-[#526670]"
            }`}
          >
            {t.evidence.findingTab}
          </button>
        </div>

        {/* Split-pane viewer */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Rendered PDF Page */}
          <div
            className={`rounded-xl border border-[#DCE5E7] bg-white p-4 lg:col-span-7 ${
              mobileTab === "source" ? "block" : "hidden lg:block"
            }`}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE5E7] pb-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#087F75]" />
                <select
                  value={activeDoc?.document_id || ""}
                  onChange={(e) => {
                    setActiveDocId(e.target.value);
                    setActivePage(1);
                  }}
                  className="max-w-[220px] rounded-md border border-[#DCE5E7] bg-white px-2 py-1 text-xs font-semibold text-[#142C3D]"
                >
                  {caseData.documents.map((d) => (
                    <option key={d.document_id} value={d.document_id}>
                      {d.filename}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={activePage <= 1}
                  onClick={() => setActivePage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#DCE5E7] bg-white text-[#142C3D] disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-2 text-xs font-semibold text-[#526670]">
                  Page {activePage} of {maxPages}
                </span>
                <button
                  type="button"
                  disabled={activePage >= maxPages}
                  onClick={() => setActivePage((p) => Math.min(maxPages, p + 1))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#DCE5E7] bg-white text-[#142C3D] disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {activeDoc && (
              <div className="overflow-hidden rounded-lg border border-[#DCE5E7] bg-[#F5F8F8]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={api.pageImageUrl(caseData.case_id, activeDoc.document_id, activePage)}
                  alt={`${activeDoc.filename} page ${activePage}`}
                  className="h-auto w-full object-contain"
                />
              </div>
            )}
          </div>

          {/* Right: Finding Explanation, Exact Quotes & Red-Team Challenge */}
          <div
            className={`space-y-4 lg:col-span-5 ${
              mobileTab === "finding" ? "block" : "hidden lg:block"
            }`}
          >
            <div className="rounded-xl border border-[#DCE5E7] bg-white p-5">
              <h2 className="text-sm font-bold text-[#142C3D]">{t.evidence.whatSourceSays}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#526670]">{finding.explanation}</p>

              {finding.supporting_evidence.length > 0 && (
                <div className="mt-4 space-y-2.5">
                  {finding.supporting_evidence.map((ev, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setActiveDocId(ev.document_id);
                        setActivePage(ev.page_number);
                        setMobileTab("source");
                      }}
                      className="block w-full rounded-lg border border-[#BFE0D7] bg-[#EAF5F2] p-3 text-left transition-colors hover:border-[#087F75]"
                    >
                      <p className="text-[11px] font-bold text-[#087F75]">
                        {ev.document_name} · Page {ev.page_number}
                      </p>
                      <p className="mt-1 text-xs italic leading-relaxed text-[#142C3D]">
                        &ldquo;{ev.quote}&rdquo;
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {finding.challenge && (
              <div className="rounded-xl border border-[#F2D398] bg-[#FFF3DF] p-5">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#9A5B00]">
                  <ShieldAlert className="h-4 w-4" />
                  {t.evidence.agentChallenge}
                </h2>
                <p className="mt-2 text-xs font-semibold text-[#142C3D]">
                  {t.evidence.counterargument}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#526670]">
                  {finding.challenge.strongest_counterargument}
                </p>
                <p className="mt-3 text-xs font-semibold text-[#142C3D]">
                  {t.evidence.falsification}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#526670]">
                  {finding.challenge.falsification_criteria}
                </p>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                disabled={selectedIdx <= 0}
                onClick={() => selectFinding(selectedIdx - 1)}
                className="min-h-[42px] rounded-lg border border-[#DCE5E7] bg-white px-4 text-xs font-semibold text-[#142C3D] disabled:opacity-40"
              >
                {t.evidence.previous}
              </button>
              <button
                type="button"
                onClick={handleMarkReviewed}
                className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-white ${
                  finding.reviewed
                    ? "bg-[#244B7A]"
                    : "bg-[#087F75] hover:bg-[#06665E]"
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{finding.reviewed ? t.evidence.reviewed : t.evidence.markReviewed}</span>
              </button>
              <button
                type="button"
                disabled={selectedIdx >= caseData.findings.length - 1}
                onClick={() => selectFinding(selectedIdx + 1)}
                className="min-h-[42px] rounded-lg border border-[#DCE5E7] bg-white px-4 text-xs font-semibold text-[#142C3D] disabled:opacity-40"
              >
                {t.evidence.next}
              </button>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

export default function EvidenceViewerPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F8F8] p-8">
          <div className="mx-auto h-96 max-w-6xl animate-pulse rounded-xl border border-[#DCE5E7] bg-white" />
        </div>
      }
    >
      <EvidenceViewerInner />
    </Suspense>
  );
}

