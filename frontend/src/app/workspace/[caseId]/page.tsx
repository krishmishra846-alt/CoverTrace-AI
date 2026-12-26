"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

export default function CaseIndexRedirect() {
  const params = useParams<{ caseId: string }>();
  const router = useRouter();
  useEffect(() => {
    if (params?.caseId) {
      router.replace(`/workspace/${params.caseId}/audit`);
    }
  }, [params, router]);
  return null;
}
