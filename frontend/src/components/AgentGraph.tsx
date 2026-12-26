"use client";

import React from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Loader2, AlertCircle, Circle } from "lucide-react";
import type { ToolEvent } from "@/lib/types";

const AGENT_NODES = [
  { key: "classify_documents", short: "Classify" },
  { key: "extract_case_facts", short: "Extract" },
  { key: "retrieve_policy_clauses", short: "Clauses" },
  { key: "reconcile_bill", short: "Math" },
  { key: "check_policy_limits", short: "Limits" },
  { key: "compare_decision", short: "Compare" },
  { key: "find_evidence_gaps", short: "Gaps" },
  { key: "challenge_findings", short: "Red-Team" },
  { key: "draft_grievance_pack", short: "Pack" },
];

export function AgentGraph({ events }: { events: ToolEvent[] }) {
  const byTool = new Map<string, ToolEvent>();
  for (const e of events) {
    byTool.set(e.tool_name, e);
  }

  return (
    <div className="rounded-xl border border-[#E2E9E6] bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#087E78] text-xs font-extrabold text-white">
            CT
          </span>
          <div>
            <p className="text-sm font-bold text-[#17343B]">9-Tool Bounded Supervisor Graph</p>
            <p className="text-[11px] text-[#667A78]">
              Driven strictly by real backend tool execution events
            </p>
          </div>
        </div>
        <span className="rounded-full bg-[#EAF4F2] px-2.5 py-1 text-[11px] font-bold text-[#087E78]">
          {events.filter((e) => e.status === "completed").length} / 9 Completed
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-9">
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
              transition={{ duration: 0.25, delay: idx * 0.03 }}
              title={ev ? `${ev.tool_name}: ${ev.summary}` : node.key}
              className={`flex flex-col items-center justify-center rounded-xl border p-2.5 text-center transition-colors ${
                isDone
                  ? "border-[#BFE0D7] bg-[#EAF4F2] text-[#087E78]"
                  : isRunning
                  ? "border-[#087E78] bg-white text-[#087E78] shadow-sm"
                  : isFailed
                  ? "border-[#F2C3BC] bg-[#FCECE9] text-[#A62B1F]"
                  : "border-[#E2E9E6] bg-[#F6F8F6] text-[#667A78]"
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
              <span className="mt-1.5 text-[11px] font-bold leading-tight">{node.short}</span>
              <span className="mt-0.5 text-[10px] opacity-75">
                {ev?.duration_ms ? `${ev.duration_ms}ms` : `#${idx + 1}`}
              </span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
