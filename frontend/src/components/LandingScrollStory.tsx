"use client";

import React from "react";
import { motion } from "framer-motion";
import { FileStack, SearchCheck, ShieldAlert, Languages, CheckCircle2 } from "lucide-react";

const STORY_STEPS = [
  {
    num: "01",
    label: "The Problem",
    title: "Scattered documents turned into one structured case",
    desc: "Policies, hospital invoices, discharge summaries, and settlement letters arrive in separate PDFs. CoverTrace extracts every page with preserved references.",
    badge: "Illustrative workflow",
    icon: FileStack,
    tone: "bg-[#F6F8F6] text-[#17343B] border-[#E2E9E6]",
  },
  {
    num: "02",
    label: "Investigate",
    title: "Exact policy clauses retrieved, math checked in Decimal",
    desc: "Instead of summarizing generically, our bounded supervisor agent checks every deduction against explicit clause wording and deterministic Python arithmetic.",
    badge: "Clause 3.1 → p.2",
    icon: SearchCheck,
    tone: "bg-[#EAF4F2] text-[#087E78] border-[#BFE0D7]",
  },
  {
    num: "03",
    label: "Challenge",
    title: "Steelman the insurer before accusing",
    desc: "Every proposed mismatch undergoes a red-team check for missing endorsements and alternative interpretations. Unsupported conclusions are downgraded honestly.",
    badge: "Truth over certainty",
    icon: ShieldAlert,
    tone: "bg-[#FFF3DF] text-[#9A5B00] border-[#F2D398]",
  },
  {
    num: "04",
    label: "Communicate",
    title: "One verified truth in English, Hindi, and Marathi",
    desc: "Generate a supportive Marathi explanation for the patient, a detailed Hindi update for family, and a formal English letter for the grievance officer — all sharing identical verified facts.",
    badge: "EN · हिन्दी · मराठी",
    icon: Languages,
    tone: "bg-[#EEF3FA] text-[#244B7A] border-[#CEDCEE]",
  },
  {
    num: "05",
    label: "Human Control",
    title: "Every deduction, traced to its source.",
    desc: "Nothing is sent or filed automatically. Edit, review, approve, and export your evidence-backed grievance pack when you are ready.",
    badge: "Human-in-the-loop",
    icon: CheckCircle2,
    tone: "bg-[#EAF4F2] text-[#087E78] border-[#BFE0D7]",
  },
];

export function LandingScrollStory() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-14 md:px-8">
      <div className="mb-10 max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-wider text-[#087E78]">
          Product Walkthrough · Illustrative Story
        </p>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#17343B] md:text-3xl">
          From confusing deduction to verified next step
        </h2>
      </div>

      <div className="relative space-y-5">
        {STORY_STEPS.map((step, idx) => {
          const Icon = step.icon;
          return (
            <motion.div
              key={step.num}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.42, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-1 items-center gap-4 rounded-2xl border border-[#E2E9E6] bg-white p-6 shadow-sm md:grid-cols-12"
            >
              <div className="flex items-center gap-4 md:col-span-4">
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${step.tone}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#667A78]">
                    Step {step.num} · {step.label}
                  </p>
                  <span className="mt-1 inline-block rounded-full border border-[#E2E9E6] bg-[#F6F8F6] px-2.5 py-0.5 text-[11px] font-semibold text-[#17343B]">
                    {step.badge}
                  </span>
                </div>
              </div>
              <div className="md:col-span-8">
                <h3 className="text-base font-bold text-[#17343B] md:text-lg">{step.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-[#667A78]">{step.desc}</p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
