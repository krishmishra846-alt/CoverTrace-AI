"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  FileText,
  Play,
  Save,
  Trash2,
  AlertTriangle,
  Upload,
  Loader2,
  CheckCircle2,
  RotateCcw,
  ExternalLink,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  FadeSlideCard,
  ShimmerSkeleton,
} from "@/components/MotionPrimitives";
import { useLanguage } from "@/lib/i18n";
import {
  formatClassificationDescription,
  getConfidenceLabel,
  getDocTypeLabel,
  getExtra,
  getFactLabel,
} from "@/lib/domain-i18n";
import { api } from "@/lib/api";
import { formatBytes } from "@/lib/format";
import type { CaseRecord, ExtractedFact } from "@/lib/types";
import { useToast } from "@/components/ToastProvider";

const FACT_GROUPS: Array<{ titleKey: string; keys: string[] }> = [
  {
    titleKey: "groupPeople",
    keys: ["policyholder_name", "insurer_name", "hospital_name"],
  },
  {
    titleKey: "groupPolicy",
    keys: ["claim_id", "policy_number", "policy_period"],
  },
  {
    titleKey: "groupDates",
    keys: ["admission_date", "discharge_date", "settlement_date"],
  },
  {
    titleKey: "groupFinancial",
    keys: [
      "billed_amount",
      "approved_amount",
      "deducted_amount",
      "room_category",
      "room_rate_per_day",
      "co_payment_info",
      "room_limit_info",
    ],
  },
];

export default function DocumentsReviewPage() {
  const { caseId } = useParams<{ caseId: string }>();
  const router = useRouter();
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const addRef = useRef<HTMLInputElement | null>(null);

  const [caseData, setCaseData] = useState<CaseRecord | null>(null);
  const [facts, setFacts] = useState<ExtractedFact[]>([]);
  const [originalFacts, setOriginalFacts] = useState<ExtractedFact[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    try {
      const c = await api.getCase(caseId);
      setCaseData(c);
      setFacts(c.extracted_facts || []);
      setOriginalFacts(c.extracted_facts || []);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : getExtra(lang, "genericUnknown"),
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId]);

  const handleSaveFacts = async () => {
    setSaving(true);
    try {
      const updated = await api.saveReview(caseId, {
        facts: facts.map((f) => ({
          field_key: f.field_key,
          value: f.value,
          verification_status: "user_verified",
        })),
      });
      setCaseData(updated);
      setFacts(updated.extracted_facts);
      setOriginalFacts(updated.extracted_facts);
      showToast(t.documents.saved);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Save failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleRunAudit = async () => {
    setAnalyzing(true);
    try {
      await api.analyzeCase(caseId);
      showToast(t.audit.title);
      router.push(`/workspace/${caseId}/audit`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Audit failed", "error");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleUploadMore = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    try {
      await api.uploadDocuments(caseId, Array.from(fileList));
      await load();
      showToast(t.documents.title);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Upload failed", "error");
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    try {
      await api.deleteDocument(caseId, docId);
      await load();
      showToast(t.nav.documents);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Delete failed", "error");
    }
  };

  const updateFactValue = (fieldKey: string, value: string) => {
    setFacts((prev) =>
      prev.map((f) => (f.field_key === fieldKey ? { ...f, value } : f))
    );
  };

  if (loading) {
    return (
      <AppShell caseId={caseId}>
        <div className="space-y-4">
          <ShimmerSkeleton className="h-20" />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <ShimmerSkeleton className="h-32" />
            <ShimmerSkeleton className="h-32" />
            <ShimmerSkeleton className="h-32" />
            <ShimmerSkeleton className="h-32" />
          </div>
          <ShimmerSkeleton className="h-72" />
        </div>
      </AppShell>
    );
  }

  if (!caseData) {
    return (
      <AppShell caseId={caseId}>
        <div className="rounded-xl border border-[#E2E9E6] bg-white p-8 text-center text-sm text-[#667A78]">
          {getExtra(lang, "genericUnknown")}
        </div>
      </AppShell>
    );
  }

  const factByKey = new Map(facts.map((f) => [f.field_key, f]));

  return (
    <AppShell caseId={caseData.case_id} caseTitle={caseData.title}>
      <div className="space-y-6">
        {/* Header */}
        <FadeSlideCard>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="mb-1 text-xs font-semibold text-[#667A78]">
                {caseData.case_id} / {t.nav.documents}
              </p>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#17343B]">
                {t.documents.title}
              </h1>
              <p className="mt-1 text-sm text-[#667A78]">{t.documents.subtitle}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                ref={addRef}
                type="file"
                accept=".pdf,application/pdf"
                multiple
                className="hidden"
                onChange={(e) => handleUploadMore(e.target.files)}
              />
              <button
                type="button"
                onClick={() => addRef.current?.click()}
                disabled={uploading}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#E2E9E6] bg-white px-4 text-sm font-semibold text-[#17343B] transition-colors hover:bg-[#EAF4F2]"
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                <span>{t.documents.addMore}</span>
              </button>
              <div className="flex flex-col items-end gap-1">
                <p className="text-[11px] font-medium text-[#7A5612] bg-[#FFF3DF] border border-[#F5D79E] rounded-md px-2.5 py-0.5">
                  {t.documents.auditDurationDisclaimer}
                </p>
                <button
                  type="button"
                  onClick={handleRunAudit}
                  disabled={analyzing || caseData.documents.length === 0}
                  className="relative inline-flex min-h-[42px] items-center gap-2 overflow-hidden rounded-lg bg-[#087E78] px-5 text-sm font-semibold text-white transition-all hover:bg-[#066661] disabled:opacity-70"
                >
                  {analyzing && (
                    <motion.span
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 1.6, ease: "easeInOut" }}
                      style={{ transformOrigin: "left" }}
                      className="absolute inset-0 bg-[#05524E]"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-2">
                    {analyzing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Play className="h-4 w-4" />
                    )}
                    <span>
                      {analyzing ? t.documents.analyzing : t.documents.runAudit}
                    </span>
                  </span>
                </button>
              </div>
            </div>
          </div>
        </FadeSlideCard>

        {/* SECTION A — Document Summary Grid (100% localized metadata!) */}
        <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <AnimatePresence mode="popLayout">
            {caseData.documents.map((doc, idx) => (
              <motion.div
                key={doc.document_id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0, marginBottom: 0, overflow: "hidden" }}
                transition={{ duration: 0.25, delay: idx * 0.04 }}
                className="rounded-xl border border-[#E2E9E6] bg-white p-4 transition-colors hover:border-[#087E78]/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EAF4F2] text-[#087E78]">
                      <FileText className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      {/* Original filename preserved intentionally */}
                      <p className="truncate text-sm font-bold text-[#17343B]">
                        {doc.filename}
                      </p>
                      <p className="mt-0.5 text-xs text-[#667A78]">
                        {doc.page_count} {t.documents.pageCount} ·{" "}
                        {formatBytes(doc.file_size_bytes)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Link
                      href={`/workspace/${caseData.case_id}/evidence`}
                      title={getExtra(lang, "previewSource")}
                      className="rounded p-1.5 text-[#667A78] hover:bg-[#EAF4F2] hover:text-[#087E78]"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDeleteDoc(doc.document_id)}
                      className="rounded p-1.5 text-[#667A78] hover:bg-[#FCECE9] hover:text-[#A62B1F]"
                      aria-label={`Remove ${doc.filename}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-[#BFE0D7] bg-[#EAF4F2] px-2.5 py-0.5 text-xs font-semibold text-[#087E78]">
                    {getDocTypeLabel(lang, doc.doc_type)}
                  </span>
                  <span className="text-[11px] font-medium text-[#667A78]">
                    {getExtra(lang, "confidencePrefix")}:{" "}
                    <strong className="text-[#17343B]">
                      {getConfidenceLabel(lang, doc.classification_confidence)}
                    </strong>
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[#667A78]">
                  {formatClassificationDescription(
                    lang,
                    doc.classification_indicator_count,
                    doc.classification_indicators
                  )}
                </p>

                {doc.warnings.length > 0 && (
                  <div className="mt-2.5 space-y-1 rounded-lg border border-[#F2D398] bg-[#FFF3DF] p-2.5 text-xs text-[#9A5B00]">
                    {doc.warnings.map((w, wIdx) => (
                      <p key={wIdx} className="flex items-start gap-1.5">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{w}</span>
                      </p>
                    ))}
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </section>

        {/* SECTION B — Categorized Extracted Information */}
        {facts.length > 0 && (
          <FadeSlideCard delay={0.08}>
            <section className="rounded-2xl border border-[#E2E9E6] bg-white p-5 md:p-6">
              <div className="mb-5 flex flex-col justify-between gap-3 border-b border-[#E2E9E6] pb-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-base font-bold text-[#17343B]">
                    {t.documents.extractedFacts}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#667A78]">
                    {t.documents.aiExtractedNote}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setFacts(originalFacts)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E2E9E6] bg-white px-3.5 text-xs font-semibold text-[#667A78] hover:bg-[#F6F8F6] hover:text-[#17343B]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{getExtra(lang, "resetEdits")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveFacts}
                    disabled={saving}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E2E9E6] bg-[#EAF4F2] px-4 text-xs font-semibold text-[#087E78] hover:bg-[#DCEEE9]"
                  >
                    {saving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    <span>{t.documents.saveFacts}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-6">
                {FACT_GROUPS.map((group) => {
                  const groupFacts = group.keys
                    .map((k) => factByKey.get(k))
                    .filter((f): f is ExtractedFact => Boolean(f));
                  if (groupFacts.length === 0) return null;

                  return (
                    <div key={group.titleKey}>
                      <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#667A78]">
                        {getExtra(lang, group.titleKey)}
                      </h3>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {groupFacts.map((fact) => (
                          <div key={fact.field_key} className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <label
                                htmlFor={`fact-${fact.field_key}`}
                                className="text-xs font-semibold text-[#17343B]"
                              >
                                {getFactLabel(lang, fact.field_key)}
                              </label>
                              {fact.verification_status === "user_corrected" ||
                              fact.verification_status === "user_verified" ? (
                                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#087E78]">
                                  <CheckCircle2 className="h-3 w-3" />
                                  {getExtra(lang, "verified")}
                                </span>
                              ) : fact.page_number ? (
                                <Link
                                  href={`/workspace/${caseData.case_id}/evidence`}
                                  className="truncate text-[11px] font-medium text-[#667A78] hover:text-[#087E78]"
                                >
                                  {fact.document_name} · {getExtra(lang, "pageShort")}
                                  {fact.page_number}
                                </Link>
                              ) : (
                                <span className="shrink-0 text-[11px] font-semibold text-[#9A5B00]">
                                  {getExtra(lang, "missing")}
                                </span>
                              )}
                            </div>
                            <input
                              id={`fact-${fact.field_key}`}
                              type="text"
                              value={fact.value ?? ""}
                              placeholder={getExtra(lang, "noValuePlaceholder")}
                              onChange={(e) =>
                                updateFactValue(fact.field_key, e.target.value)
                              }
                              className="min-h-[42px] w-full rounded-lg border border-[#E2E9E6] bg-[#F6F8F6]/60 px-3 text-sm text-[#17343B] transition-colors focus:border-[#087E78] focus:bg-white"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </FadeSlideCard>
        )}
      </div>
    </AppShell>
  );
}
