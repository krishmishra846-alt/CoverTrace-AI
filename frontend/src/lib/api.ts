import type {
  CaseDocument,
  CaseRecord,
  CaseSummaryItem,
  CaseType,
  CommunicationDraft,
  PersonProfile,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    cache: "no-store",
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) message = String(data.detail);
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  ready: () =>
    apiFetch<{
      status: string;
      gemini_configured: boolean;
      gemini_model: string;
      runtime_mode: string;
    }>("/ready"),

  listCases: () => apiFetch<CaseSummaryItem[]>("/api/cases"),

  getCase: (caseId: string) => apiFetch<CaseRecord>(`/api/cases/${caseId}`),

  createCase: (payload: {
    title?: string;
    case_type: CaseType;
    insurer_name?: string;
    hospital_name?: string;
    claim_reference?: string;
    policyholder_alias?: string;
  }) =>
    apiFetch<CaseRecord>("/api/cases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  deleteCase: (caseId: string) =>
    apiFetch<{ deleted: boolean; case_id: string }>(`/api/cases/${caseId}`, {
      method: "DELETE",
    }),

  loadSampleCase: () =>
    apiFetch<CaseRecord>("/api/sample/load", { method: "POST" }),

  resetSampleCase: () =>
    apiFetch<CaseRecord>("/api/sample/reset", { method: "POST" }),

  uploadDocuments: async (caseId: string, files: File[]): Promise<CaseDocument[]> => {
    const form = new FormData();
    files.forEach((f) => form.append("files", f));
    return apiFetch<CaseDocument[]>(`/api/cases/${caseId}/documents`, {
      method: "POST",
      body: form,
    });
  },

  deleteDocument: (caseId: string, docId: string) =>
    apiFetch<{ deleted: boolean }>(`/api/cases/${caseId}/documents/${docId}`, {
      method: "DELETE",
    }),

  analyzeCase: (caseId: string) =>
    apiFetch<CaseRecord>(`/api/cases/${caseId}/analyze`, {
      method: "POST",
    }),

  saveReview: (
    caseId: string,
    payload: {
      facts?: Array<{ field_key: string; value: string | null; verification_status?: string }>;
      reviewed_finding_ids?: string[];
      editable_letter?: string;
      review_status?: string;
    }
  ) =>
    apiFetch<CaseRecord>(`/api/cases/${caseId}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  pageImageUrl: (caseId: string, docId: string, pageNumber: number) =>
    `${API_BASE}/api/cases/${caseId}/documents/${docId}/pages/${pageNumber}/image`,

  packPdfUrl: (caseId: string) => `${API_BASE}/api/cases/${caseId}/pack.pdf`,

  addPerson: (caseId: string, payload: Partial<PersonProfile>) =>
    apiFetch<PersonProfile>(`/api/cases/${caseId}/people`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  updatePerson: (caseId: string, personId: string, payload: Partial<PersonProfile>) =>
    apiFetch<PersonProfile>(`/api/cases/${caseId}/people/${personId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  deletePerson: (caseId: string, personId: string) =>
    apiFetch<{ deleted: boolean }>(`/api/cases/${caseId}/people/${personId}`, {
      method: "DELETE",
    }),

  generateCommunications: (
    caseId: string,
    payload: { recipient_ids?: string[]; finding_ids?: string[] } = {}
  ) =>
    apiFetch<CommunicationDraft[]>(`/api/cases/${caseId}/communications/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  updateCommunication: (
    caseId: string,
    draftId: string,
    payload: { subject?: string; body?: string; review_status?: string }
  ) =>
    apiFetch<CommunicationDraft>(`/api/cases/${caseId}/communications/${draftId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  approveCommunication: (caseId: string, draftId: string) =>
    apiFetch<CommunicationDraft>(
      `/api/cases/${caseId}/communications/${draftId}/review`,
      { method: "POST" }
    ),
};
