"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Copy, Download, Save, ExternalLink, Lock, Loader2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useLanguage } from "@/lib/i18n";
import { api } from "@/lib/api";
import type { CaseRecord } from "@/lib/types";
import { useToast } from "@/components/ToastProvider";

export default function GrievanceWorkbenchPage() {
  const { caseId } = useParams<{ caseId: string }>();
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [caseData, setCaseData] = useState<CaseRecord | null>(null);
  const [letter, setLetter] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const c = await api.getCase(caseId);
        setCaseData(c);
        setLetter(c.grievance_pack?.editable_letter || "");
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Could not load grievance pack", "error");
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await api.saveReview(caseId, { editable_letter: letter });
      setCaseData(updated);
      showToast("Grievance draft saved");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Save failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(letter);
      showToast("Copied grievance draft to clipboard");
    } catch {
      showToast("Could not copy automatically", "error");
    }
  };

  if (loading) {
    return (
      <AppShell caseId={caseId}>
        <div className="h-96 animate-pulse rounded-xl border border-[#DCE5E7] bg-white" />
      </AppShell>
    );
  }

  const pack = caseData?.grievance_pack;

  return (
    <AppShell caseId={caseData?.case_id || caseId} caseTitle={caseData?.title}>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#142C3D]">
              {t.grievance.title}
            </h1>
            <p className="mt-1 text-sm text-[#526670]">{t.grievance.subtitle}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#DCE5E7] bg-white px-4 text-sm font-semibold text-[#142C3D] hover:bg-[#EAF5F2]"
            >
              <Copy className="h-4 w-4" />
              <span>{t.grievance.copyLetter}</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#DCE5E7] bg-white px-4 text-sm font-semibold text-[#142C3D] hover:bg-[#EAF5F2]"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>{t.grievance.saveDraft}</span>
            </button>
            <a
              href={api.packPdfUrl(caseId)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#087F75] px-4 text-sm font-semibold text-white hover:bg-[#06665E]"
            >
              <Download className="h-4 w-4" />
              <span>{t.grievance.downloadPdf}</span>
            </a>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-[#BFE0D7] bg-[#EAF5F2] px-4 py-3 text-xs text-[#142C3D]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#087F75]" />
          <span>{t.grievance.noAutoSend}</span>
        </div>

        {!pack ? (
          <div className="rounded-xl border border-[#DCE5E7] bg-white p-8 text-center text-sm text-[#526670]">
            Run the audit agent first to generate an evidence-linked grievance pack.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Focused writing surface */}
            <section className="space-y-4 lg:col-span-7">
              <div className="rounded-xl border border-[#DCE5E7] bg-white p-5">
                <h2 className="mb-2 text-sm font-bold text-[#142C3D]">
                  {t.grievance.execSummary}
                </h2>
                <p className="text-sm leading-relaxed text-[#526670]">
                  {pack.executive_summary}
                </p>
              </div>

              <div className="rounded-xl border border-[#DCE5E7] bg-white p-5">
                <h2 className="mb-3 text-sm font-bold text-[#142C3D]">
                  {t.grievance.editableLetter}
                </h2>
                <textarea
                  value={letter}
                  onChange={(e) => setLetter(e.target.value)}
                  rows={18}
                  className="w-full rounded-lg border border-[#DCE5E7] bg-[#F5F8F8] p-4 font-mono text-xs leading-relaxed text-[#142C3D] focus:border-[#087F75] focus:bg-white"
                />
              </div>
            </section>

            {/* Right sidebar: Issue Table, Missing Checklist & Official Routes */}
            <section className="space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-[#DCE5E7] bg-white p-5">
                <h2 className="mb-3 text-sm font-bold text-[#142C3D]">
                  {t.grievance.issueTable}
                </h2>
                <div className="space-y-2.5">
                  {pack.issue_table.map((row) => (
                    <div
                      key={row.finding_id}
                      className="rounded-lg border border-[#DCE5E7] bg-[#F5F8F8] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#142C3D]">
                          {row.finding_id} · {row.title}
                        </span>
                        <span className="shrink-0 font-bold text-[#142C3D]">{row.amount}</span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <StatusBadge status={row.status} />
                        <span className="truncate text-[#526670]">{row.policy_reference}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {pack.missing_document_checklist.length > 0 && (
                <div className="rounded-xl border border-[#F2D398] bg-[#FFF3DF] p-5">
                  <h2 className="mb-2 text-sm font-bold text-[#9A5B00]">
                    {t.grievance.missingChecklist}
                  </h2>
                  <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-[#142C3D]">
                    {pack.missing_document_checklist.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rounded-xl border border-[#DCE5E7] bg-white p-5">
                <h2 className="mb-3 text-sm font-bold text-[#142C3D]">
                  {t.grievance.escalationRoutes}
                </h2>
                <div className="space-y-2.5">
                  {pack.official_escalation_routes.map((route) => (
                    <a
                      key={route.step}
                      href={route.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block rounded-lg border border-[#DCE5E7] p-3 transition-colors hover:border-[#087F75] hover:bg-[#EAF5F2]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#142C3D]">
                          {route.step}. {route.title}
                        </p>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#087F75]" />
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#526670]">
                        {route.description}
                      </p>
                    </a>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
