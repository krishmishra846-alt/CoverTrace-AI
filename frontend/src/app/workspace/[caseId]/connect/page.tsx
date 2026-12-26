"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  UserPlus,
  Trash2,
  Sparkles,
  Copy,
  CheckCircle2,
  ShieldCheck,
  Loader2,
  Lock,
  Save,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AvatarFanOut } from "@/components/MotionPrimitives";
import { useLanguage } from "@/lib/i18n";
import { getExtra } from "@/lib/domain-i18n";
import { api } from "@/lib/api";
import { getInitials } from "@/lib/format";
import type {
  CaseRecord,
  CommunicationDraft,
  CommunicationPurpose,
  CommunicationTone,
  GenderPreference,
  LanguageCode,
  PersonRole,
} from "@/lib/types";
import { useToast } from "@/components/ToastProvider";

const LANG_LABEL: Record<LanguageCode, string> = {
  en: "English",
  hi: "हिन्दी (Hindi)",
  mr: "मराठी (Marathi)",
};

export default function ConnectPage() {
  const { caseId } = useParams<{ caseId: string }>();
  const { lang, t } = useLanguage();
  const { showToast } = useToast();

  const [caseData, setCaseData] = useState<CaseRecord | null>(null);
  const [selectedDraftId, setSelectedDraftId] = useState<string>("");
  const [editedBody, setEditedBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);

  // Add person form state (gender optional, never inferred)
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<PersonRole>("family_member");
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>("hi");
  const [purpose, setPurpose] = useState<CommunicationPurpose>("family_update");
  const [tone, setTone] = useState<CommunicationTone>("respectful");
  const [genderPreference, setGenderPreference] = useState<GenderPreference>("prefer_not_to_say");
  const [honorific, setHonorific] = useState("");
  const [pronouns, setPronouns] = useState("");

  const load = async () => {
    try {
      const c = await api.getCase(caseId);
      setCaseData(c);
      if (c.communication_drafts.length > 0 && !selectedDraftId) {
        setSelectedDraftId(c.communication_drafts[0].draft_id);
        setEditedBody(c.communication_drafts[0].body);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load Connect workspace", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId]);

  const handleAddPerson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    try {
      await api.addPerson(caseId, {
        display_name: displayName.trim(),
        role,
        preferred_language: preferredLanguage,
        communication_purpose: purpose,
        preferred_tone: tone,
        gender_preference: genderPreference,
        honorific: honorific.trim() || null,
        pronouns: pronouns.trim() || null,
      });
      setDisplayName("");
      setHonorific("");
      setPronouns("");
      setShowAddForm(false);
      await load();
      showToast("Recipient added");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not add person", "error");
    }
  };

  const handleDeletePerson = async (pid: string) => {
    try {
      await api.deletePerson(caseId, pid);
      const updated = await api.getCase(caseId);
      setCaseData(updated);
      if (updated.communication_drafts[0]) {
        setSelectedDraftId(updated.communication_drafts[0].draft_id);
        setEditedBody(updated.communication_drafts[0].body);
      } else {
        setSelectedDraftId("");
        setEditedBody("");
      }
      showToast("Recipient removed");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not remove recipient", "error");
    }
  };

  const handleGeneratePack = async () => {
    setGenerating(true);
    try {
      const drafts = await api.generateCommunications(caseId, {});
      const updated = await api.getCase(caseId);
      setCaseData(updated);
      if (drafts[0]) {
        setSelectedDraftId(drafts[0].draft_id);
        setEditedBody(drafts[0].body);
      }
      showToast(`Generated ${drafts.length} verified multilingual draft(s)`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Generation failed", "error");
    } finally {
      setGenerating(false);
    }
  };

  const activeDraft: CommunicationDraft | undefined = caseData?.communication_drafts.find(
    (d) => d.draft_id === selectedDraftId
  );

  const selectDraft = (d: CommunicationDraft) => {
    setSelectedDraftId(d.draft_id);
    setEditedBody(d.body);
  };

  const handleSaveEdit = async () => {
    if (!activeDraft) return;
    try {
      await api.updateCommunication(caseId, activeDraft.draft_id, { body: editedBody });
      await load();
      showToast("Draft updated");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Save failed", "error");
    }
  };

  const handleApprove = async () => {
    if (!activeDraft) return;
    try {
      await api.approveCommunication(caseId, activeDraft.draft_id);
      await load();
      showToast("Draft marked approved");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Approval failed", "error");
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast("Message copied to clipboard");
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

  return (
    <AppShell caseId={caseData?.case_id || caseId} caseTitle={caseData?.title}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#142C3D]">
              {t.connect.title}
            </h1>
            <p className="mt-1 text-sm text-[#526670]">{t.connect.subtitle}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#DCE5E7] bg-white px-4 text-sm font-semibold text-[#142C3D] hover:bg-[#EAF5F2]"
            >
              <UserPlus className="h-4 w-4" />
              <span>{t.connect.addPerson}</span>
            </button>
            <button
              type="button"
              onClick={handleGeneratePack}
              disabled={generating || !caseData || caseData.people.length === 0}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#087F75] px-5 text-sm font-semibold text-white hover:bg-[#06665E] disabled:opacity-60"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              <span>{generating ? t.connect.generating : t.connect.generatePack}</span>
            </button>
          </div>
        </div>

        {/* Privacy rule banner */}
        <div className="flex items-start gap-2.5 rounded-xl border border-[#F2D398] bg-[#FFF3DF] px-4 py-3 text-xs text-[#142C3D]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#9A5B00]" />
          <span>{t.connect.privacyRule}</span>
        </div>

        {/* Add Person Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddPerson}
            className="rounded-xl border border-[#DCE5E7] bg-white p-5 space-y-4"
          >
            <h2 className="text-sm font-bold text-[#142C3D]">{t.connect.addPerson}</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-[#142C3D]">
                  {t.connect.displayName} *
                </span>
                <input
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[#DCE5E7] px-3 text-sm"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-[#142C3D]">
                  {t.connect.role}
                </span>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as PersonRole)}
                  className="min-h-[40px] w-full rounded-lg border border-[#DCE5E7] bg-white px-3 text-sm"
                >
                  <option value="patient">Patient</option>
                  <option value="policyholder">Policyholder</option>
                  <option value="family_coordinator">Family Coordinator</option>
                  <option value="family_member">Family Member</option>
                  <option value="authorized_representative">Authorized Representative</option>
                  <option value="hospital_billing_contact">Hospital Billing Contact</option>
                  <option value="insurance_grievance_contact">Insurance Grievance Contact</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-[#142C3D]">
                  {t.connect.language}
                </span>
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as LanguageCode)}
                  className="min-h-[40px] w-full rounded-lg border border-[#DCE5E7] bg-white px-3 text-sm"
                >
                  <option value="en">English</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                  <option value="mr">मराठी (Marathi)</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-[#142C3D]">
                  {t.connect.purpose}
                </span>
                <select
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value as CommunicationPurpose)}
                  className="min-h-[40px] w-full rounded-lg border border-[#DCE5E7] bg-white px-3 text-sm"
                >
                  <option value="patient_explanation">Patient explanation</option>
                  <option value="family_update">Family update</option>
                  <option value="formal_grievance">Formal grievance</option>
                  <option value="insurer_clarification_request">Insurer clarification request</option>
                  <option value="hospital_document_request">Hospital document request</option>
                  <option value="evidence_summary">Evidence summary</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-[#142C3D]">
                  {t.connect.tone}
                </span>
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value as CommunicationTone)}
                  className="min-h-[40px] w-full rounded-lg border border-[#DCE5E7] bg-white px-3 text-sm"
                >
                  <option value="simple">Simple</option>
                  <option value="respectful">Respectful</option>
                  <option value="professional">Professional</option>
                  <option value="formal">Formal</option>
                  <option value="concise">Concise</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-[#142C3D]">
                  {t.connect.genderOptional}
                </span>
                <select
                  value={genderPreference}
                  onChange={(e) => setGenderPreference(e.target.value as GenderPreference)}
                  className="min-h-[40px] w-full rounded-lg border border-[#DCE5E7] bg-white px-3 text-sm"
                >
                  <option value="prefer_not_to_say">Prefer not to say</option>
                  <option value="woman">Woman</option>
                  <option value="man">Man</option>
                  <option value="non_binary">Non-binary</option>
                  <option value="self_described">Self-described</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-[#142C3D]">
                  {t.connect.honorificOptional}
                </span>
                <input
                  value={honorific}
                  onChange={(e) => setHonorific(e.target.value)}
                  placeholder="e.g. श्री / सौ / Dr."
                  className="min-h-[40px] w-full rounded-lg border border-[#DCE5E7] px-3 text-sm"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-[#142C3D]">
                  {t.connect.pronounsOptional}
                </span>
                <input
                  value={pronouns}
                  onChange={(e) => setPronouns(e.target.value)}
                  placeholder="Optional"
                  className="min-h-[40px] w-full rounded-lg border border-[#DCE5E7] px-3 text-sm"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="min-h-[38px] rounded-lg border border-[#DCE5E7] px-4 text-xs font-semibold text-[#142C3D]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[38px] rounded-lg bg-[#087F75] px-4 text-xs font-semibold text-white hover:bg-[#06665E]"
              >
                {t.connect.savePerson}
              </button>
            </div>
          </form>
        )}

        {/* People List with Avatar Fan-Out */}
        <section>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-[#17343B]">
              {t.connect.peopleTitle} ({caseData?.people.length || 0})
            </h2>
            {caseData && caseData.people.length > 0 && (
              <AvatarFanOut
                people={caseData.people.map((p) => ({
                  id: p.person_id,
                  name: p.display_name,
                  language: p.preferred_language,
                }))}
              />
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {caseData?.people.map((person) => (
              <div
                key={person.person_id}
                className="flex items-start justify-between gap-3 rounded-xl border border-[#E2E9E6] bg-white p-4"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EAF4F2] text-xs font-extrabold text-[#087E78]">
                    {getInitials(person.display_name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#17343B]">
                      {person.display_name}
                    </p>
                    <p className="text-xs text-[#667A78]">
                      {getExtra(lang, `role_${person.role}`)}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-[#EEF3FA] px-2 py-0.5 text-[11px] font-semibold text-[#244B7A]">
                        {LANG_LABEL[person.preferred_language]}
                      </span>
                      <span className="rounded-full bg-[#F6F8F6] px-2 py-0.5 text-[11px] font-medium text-[#667A78]">
                        {getExtra(lang, `tone_${person.preferred_tone}`)}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeletePerson(person.person_id)}
                  className="rounded p-1 text-[#667A78] hover:bg-[#FCECE9] hover:text-[#A62B1F]"
                  aria-label={`Remove ${person.display_name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Multilingual Composer */}
        {caseData && caseData.communication_drafts.length > 0 && (
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Recipient draft selector */}
            <div className="space-y-2.5 lg:col-span-4">
              <h2 className="text-sm font-bold text-[#142C3D]">
                {t.connect.messagesTitle} ({caseData.communication_drafts.length})
              </h2>
              {caseData.communication_drafts.map((d) => {
                const active = d.draft_id === selectedDraftId;
                return (
                  <button
                    key={d.draft_id}
                    type="button"
                    onClick={() => selectDraft(d)}
                    className={`block w-full rounded-xl border p-4 text-left transition-colors ${
                      active
                        ? "border-[#087F75] bg-[#EAF5F2]"
                        : "border-[#DCE5E7] bg-white hover:bg-[#F5F8F8]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-bold text-[#142C3D]">
                        {d.recipient_name}
                      </p>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#087F75]">
                        {LANG_LABEL[d.language]}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#667A78]">
                      {getExtra(lang, `purpose_${d.purpose}`)} · {getExtra(lang, `tone_${d.tone}`)}
                    </p>
                    <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#087F75]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>
                        {d.validation.status === "verified"
                          ? t.connect.factsVerified
                          : t.connect.needsReview}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active draft preview & editor */}
            {activeDraft && (
              <div className="space-y-3 rounded-xl border border-[#DCE5E7] bg-white p-5 lg:col-span-8">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DCE5E7] pb-3">
                  <div>
                    <h3 className="text-base font-bold text-[#142C3D]">
                      {activeDraft.recipient_name} — {LANG_LABEL[activeDraft.language]}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#526670]">{activeDraft.subject}</p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      activeDraft.validation.status === "verified"
                        ? "bg-[#EAF5F2] text-[#087F75]"
                        : "bg-[#FFF3DF] text-[#9A5B00]"
                    }`}
                  >
                    {activeDraft.validation.status === "verified"
                      ? t.connect.factsVerified
                      : t.connect.needsReview}
                  </span>
                </div>

                <textarea
                  value={editedBody}
                  onChange={(e) => setEditedBody(e.target.value)}
                  rows={14}
                  lang={activeDraft.language}
                  className="w-full rounded-lg border border-[#DCE5E7] bg-[#F5F8F8] p-4 text-sm leading-relaxed text-[#142C3D] focus:border-[#087F75] focus:bg-white"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#526670]">
                  <span>
                    Linked: {activeDraft.linked_finding_ids.join(", ") || "All findings"}
                  </span>
                  <span>{t.connect.noAutoSend}</span>
                </div>

                <div className="flex flex-wrap justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#DCE5E7] bg-white px-4 text-xs font-semibold text-[#142C3D] hover:bg-[#F5F8F8]"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{t.connect.saveEdit}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(`${activeDraft.subject}\n\n${editedBody}`)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#DCE5E7] bg-white px-4 text-xs font-semibold text-[#142C3D] hover:bg-[#EAF5F2]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{t.connect.copyMessage}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleApprove}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#087F75] px-5 text-xs font-semibold text-white hover:bg-[#06665E]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>
                      {activeDraft.review_status === "approved"
                        ? t.connect.approved
                        : t.connect.approveDraft}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}
