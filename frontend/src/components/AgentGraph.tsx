"use client";

import React from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Loader2, AlertCircle, Circle } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import type { LanguageCode, ToolEvent } from "@/lib/types";

const AGENT_NODES: Array<{
  key: string;
  label: Record<LanguageCode, string>;
}> = [
  { key: "classify_documents", label: { en: "Classify", hi: "वर्गीकरण", mr: "वर्गीकरण" } },
  { key: "extract_case_facts", label: { en: "Extract", hi: "तथ्य निकालें", mr: "माहिती काढा" } },
  { key: "retrieve_policy_clauses", label: { en: "Clauses", hi: "क्लॉज़", mr: "कलमे" } },
  { key: "reconcile_bill", label: { en: "Math", hi: "गणना", mr: "गणित" } },
  { key: "check_policy_limits", label: { en: "Limits", hi: "सीमाएँ", mr: "मर्यादा" } },
  { key: "compare_decision", label: { en: "Compare", hi: "तुलना", mr: "तुलना" } },
  { key: "find_evidence_gaps", label: { en: "Gaps", hi: "कमियाँ", mr: "त्रुटी" } },
  { key: "challenge_findings", label: { en: "Red-Team", hi: "रेड-टीम", mr: "प्रतिवाद" } },
  { key: "draft_grievance_pack", label: { en: "Pack", hi: "ड्राफ्ट", mr: "मसुदा" } },
];

const GRAPH_COPY: Record<
  LanguageCode,
  { title: string; subtitle: string; completed: string }
> = {
  en: {
    title: "9-Tool Bounded Supervisor Graph",
    subtitle: "Driven strictly by real backend tool execution events",
    completed: "Completed",
  },
  hi: {
    title: "9-टूल बाउंडेड सुपरवाइज़र ग्राफ़",
    subtitle: "वास्तविक बैकएंड टूल निष्पादन घटनाओं द्वारा संचालित",
    completed: "पूर्ण",
  },
  mr: {
    title: "९-साधनांचा पर्यवेक्षक आलेख",
    subtitle: "प्रत्यक्ष बॅकएंड साधन अंमलबजावणीवर आधारित",
    completed: "पूर्ण",
  },
};

export function AgentGraph({ events }: { events: ToolEvent[] }) {
  const { lang } = useLanguage();
  const copy = GRAPH_COPY[lang];
  const byTool = new Map<string, ToolEvent>();
  for (const e of events) {
    byTool.set(e.tool_name, e);
  }

  const completedCount = events.filter((e) => e.status === "completed").length;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#DCE5E7] bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#087F75] to-[#142C3D] text-xs font-extrabold text-white shadow-sm">
            CT
          </span>
          <div>
            <p className="text-sm font-bold text-[#142C3D]">{copy.title}</p>
            <p className="text-[11px] text-[#526670]">{copy.subtitle}</p>
          </div>
        </div>
        <span className="rounded-full bg-[#EAF5F2] px-3 py-1 text-[11px] font-bold text-[#087F75]">
          {completedCount} / 9 {copy.completed}
        </span>
      </div>

      {/* Animated SVG Signal Rail behind nodes */}
      <div className="relative">
        <svg
          className="pointer-events-none absolute left-0 top-1/2 hidden h-6 w-full -translate-y-1/2 lg:block"
          viewBox="0 0 900 24"
          fill="none"
          aria-hidden="true"
        >
          <line
            x1="40"
            y1="12"
            x2="860"
            y2="12"
            stroke="#DCE5E7"
            strokeWidth="2"
            strokeDasharray="6 6"
          />
          <motion.line
            x1="40"
            y1="12"
            x2={40 + (820 * completedCount) / 9}
            y2="12"
            stroke="#087F75"
            strokeWidth="2.5"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.4 }}
          />
        </svg>

        <div className="relative z-10 grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-9">
          {AGENT_NODES.map((node, idx) => {
            const ev = byTool.get(node.key);
            const status = ev?.status || "pending";
            const isDone = status === "completed";
            const isRunning = status === "running";
            const isFailed = status === "failed";

            return (
              <motion.div
                key={node.key}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.22, delay: idx * 0.03 }}
                title={ev ? `${ev.tool_name}: ${ev.summary}` : node.key}
                className={`flex flex-col items-center justify-center rounded-xl border p-2.5 text-center transition-all ${
                  isDone
                    ? "border-[#BFE0D7] bg-[#EAF5F2] text-[#087F75] shadow-xs"
                    : isRunning
                    ? "border-[#087F75] bg-white text-[#087F75] shadow-md ring-2 ring-[#087F75]/20"
                    : isFailed
                    ? "border-[#F2C3BC] bg-[#FCECE9] text-[#A62B1F]"
                    : "border-[#DCE5E7] bg-[#F5F8F8] text-[#526670]"
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : isRunning ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isFailed ? (
                  <AlertCircle className="h-4 w-4" />
                ) : (
                  <Circle className="h-4 w-4 opacity-50" />
                )}
                <span className="mt-1.5 text-[11px] font-bold leading-tight">
                  {node.label[lang]}
                </span>
                <span className="mt-0.5 text-[10px] opacity-75">
                  {ev?.duration_ms ? `${ev.duration_ms}ms` : `#${idx + 1}`}
                </span>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
