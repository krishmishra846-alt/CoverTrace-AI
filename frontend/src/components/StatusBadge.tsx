"use client";

import React from "react";
import { useLanguage } from "@/lib/i18n";

export function StatusBadge({ status }: { status: string }) {
  const { t } = useLanguage();
  const label = t.statusLabels[status] || status.replace(/_/g, " ");

  let classes = "bg-[#F1F5F6] text-[#526670] border-[#DCE5E7]";
  if (status === "supported_mismatch") {
    classes = "bg-[#EAF5F2] text-[#087F75] border-[#BFE0D7]";
  } else if (status === "needs_clarification" || status === "needs_review" || status === "partial") {
    classes = "bg-[#FFF3DF] text-[#9A5B00] border-[#F2D398]";
  } else if (status === "calculation_issue" || status === "failed") {
    classes = "bg-[#FCECE9] text-[#A62B1F] border-[#F2C3BC]";
  } else if (status === "likely_policy_supported" || status === "completed" || status === "verified" || status === "approved") {
    classes = "bg-[#EEF3FA] text-[#244B7A] border-[#CEDCEE]";
  }

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${classes}`}
    >
      {label}
    </span>
  );
}
