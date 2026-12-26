"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  ShieldAlert,
  Calculator,
  ChevronDown,
  ChevronUp,
  Loader2,
  Scale,
  Languages,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AgentGraph } from "@/components/AgentGraph";
import { StatusBadge } from "@/components/StatusBadge";
import { NumberOdometer } from "@/components/MotionPrimitives";
import { useLanguage } from "@/lib/i18n";
import { getExtra } from "@/lib/domain-i18n";
import { api } from "@/lib/api";
import { formatDuration, formatINR } from "@/lib/format";
import type { CaseRecord } from "@/lib/types";
import { useToast } from "@/components/ToastProvider";

export default function AuditResultsPage() {
  const { caseId } = useParams<{ caseId: string }>();
  const { lang, t } = useLanguage();
  const { showToast } = useToast();

  const [caseData, setCaseData] = useState<CaseRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [showTimeline, setShowTimeline] = useState(true);

  const load = async () => {
    try {
      const c = await api.getCase(caseId);
      setCaseData(c);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load audit", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId]);

  const handleRun = async () => {
    setRunning(true);
    try {
      const updated = await api.analyzeCase(caseId);
      setCaseData(updated);
      showToast("Bounded 9-step audit completed");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Audit failed", "error");
    } finally {
      setRunning(false);
    }
  };

  if (loading) {
    return (
      <AppShell caseId={caseId}>
        <div className="space-y-4">
          <div className="h-28 animate-pulse rounded-xl border border-[#DCE5E7] bg-white" />
          <div className="h-64 animate-pulse rounded-xl border border-[#DCE5E7] bg-white" />
        </div>
      </AppShell>
    );
  }

  if (!caseData) {
    return (
      <AppShell caseId={caseId}>
        <div className="rounded-xl border border-[#DCE5E7] bg-white p-8 text-center text-sm text-[#526670]">
          Case not found.
        </div>
      </AppShell>
    );
  }

  const fin = caseData.financial_summary;

  return (
    <AppShell caseId={caseData.case_id} caseTitle={caseData.title}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#142C3D]">
              {t.audit.title}
            </h1>
            <p className="mt-1 text-sm text-[#526670]">{t.audit.subtitle}</p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <p className="text-[11px] font-medium text-[#7A5612] bg-[#FFF3DF] border border-[#F5D79E] rounded-md px-2.5 py-0.5">
              {t.documents.auditDurationDisclaimer}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleRun}
                disabled={running}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#DCE5E7] bg-white px-4 text-sm font-semibold text-[#142C3D] hover:bg-[#EAF5F2]"
              >
                {running ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                <span>{t.audit.runAgain}</span>
              </button>
              <Link
                href={`/workspace/${caseId}/grievance`}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#DCE5E7] bg-white px-4 text-sm font-semibold text-[#142C3D] hover:bg-[#EAF5F2]"
              >
                <Scale className="h-4 w-4" />
                <span>{t.audit.viewGrievance}</span>
              </Link>
              <Link
                href={`/workspace/${caseId}/connect`}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#087F75] px-4 text-sm font-semibold text-white hover:bg-[#06665E]"
              >
                <Languages className="h-4 w-4" />
                <span>{t.audit.openConnect}</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Empty state if not run yet */}
        {caseData.findings.length === 0 && (
          <div className="rounded-xl border border-dashed border-[#DCE5E7] bg-white p-10 text-center">
            <p className="text-sm text-[#526670]">
              The audit agent has not run on this case yet.
            </p>
            <p className="mt-3 inline-block rounded-md border border-[#F5D79E] bg-[#FFF3DF] px-3 py-1 text-xs font-medium text-[#7A5612]">
              {t.documents.auditDurationDisclaimer}
            </p>
            <div>
              <button
                type="button"
                onClick={handleRun}
                disabled={running}
                className="mt-3 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#087F75] px-5 text-sm font-semibold text-white hover:bg-[#06665E]"
              >
                {running && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{t.documents.runAudit}</span>
              </button>
            </div>
          </div>
        )}

        {/* Financial Bento KPIs */}
        {fin && (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-[#E2E9E6] bg-white p-4">
              <p className="text-xs font-semibold text-[#667A78]">{t.audit.billed}</p>
              <p className="mt-1.5 text-2xl font-extrabold text-[#17343B]">
                <NumberOdometer value={formatINR(fin.billed_amount)} />
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E9E6] bg-white p-4">
              <p className="text-xs font-semibold text-[#667A78]">{t.audit.approved}</p>
              <p className="mt-1.5 text-2xl font-extrabold text-[#17343B]">
                <NumberOdometer value={formatINR(fin.approved_amount)} />
              </p>
            </div>
            <div className="rounded-xl border border-[#F2D398] bg-[#FFF3DF] p-4">
              <p className="text-xs font-semibold text-[#9A5B00]">
                {t.audit.differenceToExplain}
              </p>
              <p className="mt-1.5 text-2xl font-extrabold text-[#9A5B00]">
                <NumberOdometer value={formatINR(fin.total_difference)} />
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E9E6] bg-white p-4">
              <p className="text-xs font-semibold text-[#667A78]">
                {t.audit.findingsToReview}
              </p>
              <p className="mt-1.5 text-2xl font-extrabold text-[#17343B]">
                <NumberOdometer value={String(caseData.findings.length).padStart(2, "0")} />
              </p>
            </div>
          </div>
        )}

        {/* 9-Node Live Agent Visualization */}
        {caseData.tool_events.length > 0 && (
          <AgentGraph events={caseData.tool_events} />
        )}

        {/* Collapsible Real Agent Execution Timeline */}
        {caseData.tool_events.length > 0 && (
          <section className="rounded-xl border border-[#DCE5E7] bg-white">
            <button
              type="button"
              onClick={() => setShowTimeline((v) => !v)}
              className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-sm font-bold text-[#142C3D]">
                  {t.audit.agentTimeline} ({caseData.tool_events.length} steps)
                </h2>
                <span className="rounded-full bg-[#EAF5F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#087F75]">
                  {caseData.runtime_mode === "gemini_function_calling"
                    ? "Gemini Function Calling"
                    : "Deterministic Tool Pipeline"}
                </span>
              </div>
              {showTimeline ? (
                <ChevronUp className="h-4 w-4 text-[#526670]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#526670]" />
              )}
            </button>
            {showTimeline && (
              <div className="border-t border-[#DCE5E7] px-5 py-4">
                <ol className="space-y-2.5">
                  {caseData.tool_events.map((evt) => (
                    <li
                      key={evt.event_id}
                      className="flex flex-col gap-1 rounded-lg border border-[#DCE5E7] bg-[#F5F8F8] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#087F75]" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#142C3D]">
                            {evt.step_number}. {evt.action_label}{" "}
                            <code className="ml-1 rounded bg-white px-1.5 py-0.5 text-[11px] font-normal text-[#087F75]">
                              {evt.tool_name}
                            </code>
                          </p>
                          <p className="mt-0.5 text-xs text-[#526670]">{evt.summary}</p>
                        </div>
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold text-[#526670]">
                        {formatDuration(evt.duration_ms)}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </section>
        )}

        {/* Evidence-Backed Findings */}
        {caseData.findings.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-base font-bold text-[#142C3D]">{t.audit.findings}</h2>
            {caseData.findings.map((f) => (
              <div
                key={f.finding_id}
                className="rounded-xl border border-[#DCE5E7] bg-white p-5 transition-colors hover:border-[#087F75]/50"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#F5F8F8] px-2 py-0.5 text-xs font-bold text-[#142C3D]">
                        {f.finding_id}
                      </span>
                      <StatusBadge status={f.status} />
                      {f.challenge?.was_downgraded && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#F2D398] bg-[#FFF3DF] px-2.5 py-0.5 text-[11px] font-semibold text-[#9A5B00]">
                          <ShieldAlert className="h-3 w-3" />
                          {t.audit.redTeamDowngraded}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-[#142C3D]">{f.title}</h3>
                    <p className="text-sm leading-relaxed text-[#526670]">{f.explanation}</p>
                  </div>
                  {f.amount_inr && (
                    <div className="shrink-0 text-left sm:text-right">
                      <p className="text-xs text-[#526670]">Amount</p>
                      <p className="text-lg font-extrabold text-[#142C3D]">
                        {formatINR(f.amount_inr)}
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-col justify-between gap-3 border-t border-[#DCE5E7] pt-3 sm:flex-row sm:items-center">
                  <div className="text-xs text-[#526670]">
                    {f.policy_reference ? (
                      <span>Source: <strong className="text-[#142C3D]">{f.policy_reference}</strong></span>
                    ) : f.supporting_evidence[0] ? (
                      <span>
                        Source:{" "}
                        <strong className="text-[#142C3D]">
                          {f.supporting_evidence[0].document_name} (p.
                          {f.supporting_evidence[0].page_number})
                        </strong>
                      </span>
                    ) : (
                      <span>Confidence: {f.confidence_category}</span>
                    )}
                  </div>
                  <Link
                    href={`/workspace/${caseId}/evidence?finding=${f.finding_id}`}
                    className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-[#DCE5E7] bg-white px-3.5 text-xs font-semibold text-[#142C3D] hover:bg-[#EAF5F2]"
                  >
                    <span>{t.audit.openEvidence}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Deterministic Financial Checks + Evidence Gaps */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {fin && fin.checks.length > 0 && (
            <section className="rounded-xl border border-[#DCE5E7] bg-white p-5 lg:col-span-7">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#142C3D]">
                <Calculator className="h-4 w-4 text-[#087F75]" />
                {t.audit.financialChecks}
              </h2>
              <div className="space-y-2.5">
                {fin.checks.map((ch) => (
                  <div
                    key={ch.check_id}
                    className="rounded-lg border border-[#DCE5E7] bg-[#F5F8F8] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#142C3D]">{ch.label}</p>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#087E78]">
                        {getExtra(lang, `check_${ch.classification}`)}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#142C3D]">{ch.formula}</p>
                    <p className="mt-1 text-xs text-[#526670]">{ch.explanation}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {caseData.evidence_gaps.length > 0 && (
            <section className="rounded-xl border border-[#F2D398] bg-[#FFF3DF] p-5 lg:col-span-5">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#9A5B00]">
                <AlertTriangle className="h-4 w-4" />
                {t.audit.evidenceGaps}
              </h2>
              <ul className="space-y-2.5">
                {caseData.evidence_gaps.map((g) => (
                  <li
                    key={g.gap_id}
                    className="rounded-lg border border-[#F2D398] bg-white/80 p-3 text-xs"
                  >
                    <p className="font-bold text-[#142C3D]">{g.title}</p>
                    <p className="mt-1 text-[#526670]">{g.reason}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </AppShell>
  );
}
