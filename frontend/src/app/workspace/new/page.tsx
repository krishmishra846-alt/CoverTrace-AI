"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { UploadCloud, FileText, X, Loader2, CheckCircle2, ArrowRight } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useLanguage } from "@/lib/i18n";
import { api } from "@/lib/api";
import { formatBytes } from "@/lib/format";
import type { CaseType } from "@/lib/types";
import { useToast } from "@/components/ToastProvider";

export default function NewCasePage() {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [caseType, setCaseType] = useState<CaseType>("partial_settlement");
  const [hospital, setHospital] = useState("");
  const [insurer, setInsurer] = useState("");
  const [claimRef, setClaimRef] = useState("");
  const [policyholder, setPolicyholder] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const caseTypes: Array<{ value: CaseType; title: string; desc: string }> = [
    { value: "partial_settlement", title: t.intake.partial, desc: t.intake.partialDesc },
    { value: "claim_rejection", title: t.intake.rejection, desc: t.intake.rejectionDesc },
    { value: "unexpected_deduction", title: t.intake.unexpected, desc: t.intake.unexpectedDesc },
    { value: "unsure", title: t.intake.unsure, desc: t.intake.unsureDesc },
  ];

  const addFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    setError(null);
    const next: File[] = [];
    for (const f of Array.from(incoming)) {
      if (!f.name.toLowerCase().endsWith(".pdf")) {
        setError(`"${f.name}" is not a PDF. Only PDF documents are supported.`);
        continue;
      }
      if (f.size > 20 * 1024 * 1024) {
        setError(`"${f.name}" exceeds the 20 MB limit.`);
        continue;
      }
      next.push(f);
    }
    setFiles((prev) => [...prev, ...next]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const created = await api.createCase({
        case_type: caseType,
        hospital_name: hospital || undefined,
        insurer_name: insurer || undefined,
        claim_reference: claimRef || undefined,
        policyholder_alias: policyholder || undefined,
      });
      if (files.length > 0) {
        await api.uploadDocuments(created.case_id, files);
      }
      showToast(`Case ${created.case_id} created`);
      router.push(`/workspace/${created.case_id}/documents`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create case.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#142C3D]">
            {t.intake.title}
          </h1>
          <p className="mt-1 text-sm text-[#526670]">{t.intake.subtitle}</p>
        </div>

        {/* Issue type selector */}
        <section className="rounded-xl border border-[#DCE5E7] bg-white p-5 md:p-6">
          <h2 className="mb-3 text-sm font-bold text-[#142C3D]">{t.intake.issueType}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {caseTypes.map((ct) => {
              const selected = caseType === ct.value;
              return (
                <button
                  key={ct.value}
                  type="button"
                  onClick={() => setCaseType(ct.value)}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    selected
                      ? "border-[#087F75] bg-[#EAF5F2]"
                      : "border-[#DCE5E7] bg-white hover:bg-[#F5F8F8]"
                  }`}
                >
                  <p className="text-sm font-bold text-[#142C3D]">{ct.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#526670]">{ct.desc}</p>
                </button>
              );
            })}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#142C3D]">
                {t.intake.hospital}
              </span>
              <input
                type="text"
                value={hospital}
                onChange={(e) => setHospital(e.target.value)}
                placeholder="e.g. CityCare Hospital"
                className="min-h-[42px] w-full rounded-lg border border-[#DCE5E7] bg-white px-3 text-sm text-[#142C3D] focus:border-[#087F75]"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#142C3D]">
                {t.intake.insurer}
              </span>
              <input
                type="text"
                value={insurer}
                onChange={(e) => setInsurer(e.target.value)}
                placeholder="e.g. Suraksha Health Assurance"
                className="min-h-[42px] w-full rounded-lg border border-[#DCE5E7] bg-white px-3 text-sm text-[#142C3D] focus:border-[#087F75]"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#142C3D]">
                {t.intake.claimRef}
              </span>
              <input
                type="text"
                value={claimRef}
                onChange={(e) => setClaimRef(e.target.value)}
                placeholder="e.g. CLM-2026-0481"
                className="min-h-[42px] w-full rounded-lg border border-[#DCE5E7] bg-white px-3 text-sm text-[#142C3D] focus:border-[#087F75]"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#142C3D]">
                {t.intake.policyholder}
              </span>
              <input
                type="text"
                value={policyholder}
                onChange={(e) => setPolicyholder(e.target.value)}
                placeholder="Optional alias or name"
                className="min-h-[42px] w-full rounded-lg border border-[#DCE5E7] bg-white px-3 text-sm text-[#142C3D] focus:border-[#087F75]"
              />
            </label>
          </div>
        </section>

        {/* Drag-and-drop Upload */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-xl border border-[#DCE5E7] bg-white p-5 md:p-6 lg:col-span-8">
            <h2 className="mb-3 text-sm font-bold text-[#142C3D]">{t.intake.uploadTitle}</h2>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                addFiles(e.dataTransfer.files);
              }}
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
                dragging
                  ? "border-[#087F75] bg-[#EAF5F2]"
                  : "border-[#DCE5E7] bg-[#F5F8F8]"
              }`}
            >
              <UploadCloud className="mb-3 h-8 w-8 text-[#087F75]" />
              <p className="text-sm font-medium text-[#142C3D]">{t.intake.dropHint}</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                multiple
                className="hidden"
                onChange={(e) => addFiles(e.target.files)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 min-h-[40px] rounded-lg border border-[#DCE5E7] bg-white px-5 text-sm font-semibold text-[#142C3D] hover:bg-[#EAF5F2]"
              >
                {t.intake.browseFiles}
              </button>
            </div>

            {error && (
              <p className="mt-3 rounded-lg border border-[#F2C3BC] bg-[#FCECE9] px-3 py-2 text-xs font-medium text-[#A62B1F]">
                {error}
              </p>
            )}

            {files.length > 0 && (
              <ul className="mt-4 space-y-2">
                {files.map((f, idx) => (
                  <li
                    key={`${f.name}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#DCE5E7] bg-white px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText className="h-4 w-4 shrink-0 text-[#087F75]" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#142C3D]">{f.name}</p>
                        <p className="text-xs text-[#526670]">{formatBytes(f.size)}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded p-1 text-[#526670] hover:bg-[#FCECE9] hover:text-[#A62B1F]"
                      aria-label={`Remove ${f.name}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-[#DCE5E7] bg-white p-5 lg:col-span-4">
            <h2 className="mb-3 text-sm font-bold text-[#142C3D]">{t.intake.recommended}</h2>
            <ul className="space-y-2.5 text-sm text-[#142C3D]">
              {[
                "Insurance Policy / Schedule",
                "Hospital Final Invoice",
                "Discharge Summary",
                "Settlement or Rejection Letter",
              ].map((doc) => (
                <li key={doc} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#087F75]" />
                  <span>{doc}</span>
                </li>
              ))}
            </ul>
            <p className="mt-5 rounded-lg bg-[#EAF5F2] p-3 text-xs leading-relaxed text-[#142C3D]">
              {t.intake.privacyHint}
            </p>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#087F75] px-6 text-sm font-semibold text-white hover:bg-[#06665E] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowRight className="h-4 w-4" />
            )}
            <span>{submitting ? t.intake.creating : t.intake.createAndContinue}</span>
          </button>
        </div>
      </form>
    </AppShell>
  );
}
