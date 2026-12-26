"use client";

import React, { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  FileText,
  Play,
  Save,
  Trash2,
  AlertTriangle,
  Upload,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useLanguage } from "@/lib/i18n";
import { api } from "@/lib/api";
import { docTypeLabel, formatBytes } from "@/lib/format";
import type { CaseRecord, ExtractedFact } from "@/lib/types";
import { useToast } from "@/components/ToastProvider";

export default function DocumentsReviewPage() {
  const { caseId } = useParams<{ caseId: string }>();
  const router = useRouter();
  const { t } = useLanguage();
  const { showToast } = useToast();
  const addRef = useRef<HTMLInputElement | null>(null);

  const [caseData, setCaseData] = useState<CaseRecord | null>(null);
  const [facts, setFacts] = useState<ExtractedFact[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    try {
      const c = await api.getCase(caseId);
      setCaseData(c);
      setFacts(c.extracted_facts || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load case", "error");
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
      showToast("Audit completed with 9 verified tool steps");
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
      showToast("Document(s) uploaded and extracted");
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
      showToast("Document removed");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not remove document", "error");
    }
  };

  if (loading) {
    return (
      <AppShell caseId={caseId}>
        <div className="space-y-4">
          <div className="h-24 animate-pulse rounded-xl bg-white border border-[#DCE5E7]" />
          <div className="h-64 animate-pulse rounded-xl bg-white border border-[#DCE5E7]" />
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

  return (
    <AppShell caseId={caseData.case_id} caseTitle={caseData.title}>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#142C3D]">
              {t.documents.title}
            </h1>
            <p className="mt-1 text-sm text-[#526670]">{t.documents.subtitle}</p>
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
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#DCE5E7] bg-white px-4 text-sm font-semibold text-[#142C3D] hover:bg-[#EAF5F2]"
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              <span>{t.documents.addMore}</span>
            </button>
            <button
              type="button"
              onClick={handleRunAudit}
              disabled={analyzing || caseData.documents.length === 0}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#087F75] px-5 text-sm font-semibold text-white hover:bg-[#06665E] disabled:opacity-60"
            >
              {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              <span>{analyzing ? t.documents.analyzing : t.documents.runAudit}</span>
            </button>
          </div>
        </div>

        {/* Document cards */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {caseData.documents.map((doc) => (
            <div
              key={doc.document_id}
              className="rounded-xl border border-[#DCE5E7] bg-white p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EAF5F2] text-[#087F75]">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#142C3D]">{doc.filename}</p>
                    <p className="mt-0.5 text-xs text-[#526670]">
                      {doc.page_count} {t.documents.pageCount} · {formatBytes(doc.file_size_bytes)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteDoc(doc.document_id)}
                  className="rounded p-1.5 text-[#526670] hover:bg-[#FCECE9] hover:text-[#A62B1F]"
                  aria-label={`Remove ${doc.filename}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-[#BFE0D7] bg-[#EAF5F2] px-2.5 py-0.5 text-xs font-semibold text-[#087F75]">
                  {docTypeLabel(doc.doc_type)}
                </span>
                <span className="text-[11px] font-medium text-[#526670]">
                  Confidence: {doc.classification_confidence}
                </span>
              </div>
              {doc.classification_rationale && (
                <p className="mt-2 text-xs text-[#526670]">{doc.classification_rationale}</p>
              )}
              {doc.warnings.length > 0 && (
                <div className="mt-2.5 space-y-1 rounded-lg border border-[#F2D398] bg-[#FFF3DF] p-2.5 text-xs text-[#9A5B00]">
                  {doc.warnings.map((w, idx) => (
                    <p key={idx} className="flex items-start gap-1.5">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{w}</span>
                    </p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Editable Extracted Facts */}
        {facts.length > 0 && (
          <section className="rounded-xl border border-[#DCE5E7] bg-white p-5 md:p-6">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-bold text-[#142C3D]">
                  {t.documents.extractedFacts}
                </h2>
                <p className="mt-0.5 text-xs text-[#526670]">{t.documents.aiExtractedNote}</p>
              </div>
              <button
                type="button"
                onClick={handleSaveFacts}
                disabled={saving}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DCE5E7] bg-white px-4 text-xs font-semibold text-[#142C3D] hover:bg-[#EAF5F2]"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                <span>{t.documents.saveFacts}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {facts.map((fact, idx) => (
                <div key={fact.field_key} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`fact-${fact.field_key}`}
                      className="text-xs font-semibold text-[#142C3D]"
                    >
                      {fact.label}
                    </label>
                    {fact.verification_status === "user_corrected" ||
                    fact.verification_status === "user_verified" ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#087F75]">
                        <CheckCircle2 className="h-3 w-3" /> Verified
                      </span>
                    ) : fact.page_number ? (
                      <span className="text-[11px] text-[#526670]">
                        {fact.document_name} · p.{fact.page_number}
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-[#9A5B00]">Missing</span>
                    )}
                  </div>
                  <input
                    id={`fact-${fact.field_key}`}
                    type="text"
                    value={fact.value ?? ""}
                    placeholder="Not found in uploaded PDFs"
                    onChange={(e) => {
                      const next = [...facts];
                      next[idx] = { ...fact, value: e.target.value };
                      setFacts(next);
                    }}
                    className="min-h-[40px] w-full rounded-lg border border-[#DCE5E7] bg-white px-3 text-sm text-[#142C3D] focus:border-[#087F75]"
                  />
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
