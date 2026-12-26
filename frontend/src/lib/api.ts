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
  const token =
    typeof window !== "undefined"
      ? localStorage.getItem("covertrace_auth_token")
      : null;
  const headers = new Headers(init?.headers);
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    throw new Error(
      `Cannot reach CoverTrace backend at ${API_BASE}. Please ensure the API server is running.`
    );
  }
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error?.message) {
        message = data.error.retry_after_seconds
          ? `${data.error.message} (Retry in ${data.error.retry_after_seconds}s)`
          : String(data.error.message);
      } else if (data?.detail?.error?.message) {
        message = String(data.detail.error.message);
      } else if (data?.detail) {
        message = String(data.detail);
      }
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

  listCases: (mode?: "demo" | "guest" | "real") =>
    apiFetch<CaseSummaryItem[]>(`/api/cases${mode ? `?mode=${mode}` : ""}`),

  createGuestSession: () =>
    apiFetch<{ workspace_mode: string; retention_hours: number; notice: string }>(
      "/api/guest/session",
      { method: "POST" }
    ),

  archiveCase: (caseId: string) =>
    apiFetch<CaseRecord>(`/api/cases/${caseId}/archive`, { method: "POST" }),

  restoreCase: (caseId: string) =>
    apiFetch<CaseRecord>(`/api/cases/${caseId}/restore`, { method: "POST" }),

  searchCases: (q: string, status?: string, mode?: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    if (mode) params.set("mode", mode);
    return apiFetch<{ query: string; count: number; results: CaseSummaryItem[] }>(
      `/api/search?${params.toString()}`
    );
  },

  getCase: (caseId: string) => apiFetch<CaseRecord>(`/api/cases/${caseId}`),

  createCase: (payload: {
    title?: string;
    case_type: CaseType;
    workspace_mode?: "guest" | "real";
    insurer_name?: string;
    hospital_name?: string;
    claim_reference?: string;
    policyholder_alias?: string;
    retention_policy?: "immediate" | "24h" | "7d" | "manual";
    acting_on_behalf?: boolean;
    consent_acknowledged?: boolean;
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
