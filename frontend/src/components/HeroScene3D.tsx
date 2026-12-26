"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { CheckCircle2, FileText, ShieldCheck, ShieldAlert } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import type { LanguageCode } from "@/lib/types";

const CoverTraceHeroCanvas = dynamic(
  () => import("@/components/3d/CoverTraceHeroCanvas").then((m) => m.CoverTraceHeroCanvas),
  { ssr: false }
);

const HERO_3D_COPY: Record<
  LanguageCode,
  {
    aal2: string;
    sourceVerified: string;
    policySchedule: string;
    clauseText: string;
    hospitalInvoice: string;
    linesCount: string;
    billed: string;
    approved: string;
    diff: string;
    reconcileNote: string;
    redTeam: string;
    redTeamDesc: string;
    oneCase: string;
  }
> = {
  en: {
    aal2: "AAL2 Protected",
    sourceVerified: "Source Verified",
    policySchedule: "Policy Schedule · p.2",
    clauseText: "Clause 3.1 — Room eligible up to ₹6,000/day",
    hospitalInvoice: "Hospital Invoice",
    linesCount: "10 lines",
    billed: "Billed",
    approved: "Approved",
    diff: "Diff",
    reconcileNote: "Deterministic Decimal reconciliation · Illustrative preview",
    redTeam: "Red-Team Challenge",
    redTeamDesc: "Strongest counterargument checked → downgraded to Needs Clarification",
    oneCase: "One case. 3 voices.",
  },
  hi: {
    aal2: "AAL2 सुरक्षित",
    sourceVerified: "स्रोत सत्यापित",
    policySchedule: "पॉलिसी अनुसूची · पृ.२",
    clauseText: "क्लॉज़ 3.1 — प्रतिदिन ₹6,000 तक कमरा पात्र",
    hospitalInvoice: "अस्पताल बिल",
    linesCount: "१० मदें",
    billed: "कुल बिल",
    approved: "मंजूर",
    diff: "अंतर",
    reconcileNote: "सटीक Decimal मिलान · उदाहरणात्मक दृश्य",
    redTeam: "रेड-टीम जाँच",
    redTeamDesc: "मज़बूत प्रति-तर्क जाँचा गया → स्पष्टीकरण आवश्यक श्रेणी में",
    oneCase: "एक केस. ३ भाषाएँ.",
  },
  mr: {
    aal2: "AAL2 सुरक्षित",
    sourceVerified: "स्रोत पडताळलेला",
    policySchedule: "पॉलिसी अनुसूची · पा.२",
    clauseText: "कलम ३.१ — दररोज ₹६,००० पर्यंत खोली पात्र",
    hospitalInvoice: "रुग्णालयाचे बिल",
    linesCount: "१० नोंदी",
    billed: "बिलाची रक्कम",
    approved: "मंजूर रक्कम",
    diff: "फरक",
    reconcileNote: "अचूक Decimal जुळवणी · नमुना दृश्य",
    redTeam: "प्रतिवाद तपासणी",
    redTeamDesc: "संभाव्य युक्तिवाद तपासला → स्पष्टीकरण आवश्यक गटात",
    oneCase: "एक केस. ३ भाषा.",
  },
};

export function HeroScene3D() {
  const { lang } = useLanguage();
  const c = HERO_3D_COPY[lang];
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [pointer, setPointer] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -py * 8, y: px * 10 });
    setPointer({ x: px, y: py });
  };

  const resetTilt = () => {
    setTilt({ x: 0, y: 0 });
    setPointer({ x: 0, y: 0 });
  };

  return (
    <div
      className="relative mx-auto flex h-[400px] w-full max-w-[500px] items-center justify-center sm:h-[430px]"
      onMouseMove={handleMouseMove}
      onMouseLeave={resetTilt}
      style={{ perspective: 1100 }}
      aria-label={c.oneCase}
    >
      {/* Real Three.js WebGL PBR 3D Backdrop (lazy-loaded, DPR<=1.5, auto-pauses offscreen) */}
      <CoverTraceHeroCanvas pointerOffset={pointer} />
      {/* Ambient floating teal orbs */}
      <motion.div
        animate={{ y: [0, -10, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute -top-2 right-6 h-28 w-28 rounded-full bg-[#087E78]/12 blur-2xl"
      />
      <motion.div
        animate={{ y: [0, 10, 0] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute bottom-4 left-2 h-32 w-32 rounded-full bg-[#EAF4F2] blur-2xl"
      />

      {/* 3D tilted container */}
      <motion.div
        animate={{ rotateX: tilt.x, rotateY: tilt.y }}
        transition={{ type: "spring", stiffness: 160, damping: 20 }}
        style={{ transformStyle: "preserve-3d" }}
        className="relative h-full w-full"
      >
        {/* Back layer: Policy Document */}
        <motion.div
          initial={{ opacity: 0, y: 26, rotate: -6 }}
          animate={{ opacity: 1, y: 0, rotate: -5 }}
          transition={{ duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="absolute left-3 top-8 w-[245px] rounded-2xl border border-[#DCE5E7] bg-white p-4 shadow-md sm:left-6 sm:w-[275px]"
          style={{ transform: "translateZ(10px)" }}
        >
          <div className="flex items-center gap-2 text-xs font-bold text-[#087F75]">
            <FileText className="h-4 w-4 shrink-0" />
            <span>{c.policySchedule}</span>
          </div>
          <div className="mt-3 space-y-2">
            <div className="h-2 w-4/5 rounded bg-[#EAF5F2]" />
            <div className="h-2 w-full rounded bg-[#F5F8F8]" />
            <div className="rounded-lg border border-[#BFE0D7] bg-[#EAF5F2] p-2 text-[11px] font-medium text-[#142C3D]">
              {c.clauseText}
            </div>
            <div className="h-2 w-2/3 rounded bg-[#F5F8F8]" />
          </div>
        </motion.div>

        {/* Middle layer: Hospital Invoice */}
        <motion.div
          initial={{ opacity: 0, y: 34, rotate: 4 }}
          animate={{ opacity: 1, y: 0, rotate: 3 }}
          transition={{ duration: 0.55, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="absolute right-2 top-24 w-[250px] rounded-2xl border border-[#DCE5E7] bg-white p-4 shadow-lg sm:right-4 sm:w-[285px]"
          style={{ transform: "translateZ(35px)" }}
        >
          <div className="flex items-center justify-between text-xs font-bold text-[#142C3D]">
            <span>{c.hospitalInvoice}</span>
            <span className="rounded bg-[#F5F8F8] px-2 py-0.5 text-[10px] font-semibold text-[#526670]">
              {c.linesCount}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-[#F5F8F8] p-2">
              <p className="text-[10px] text-[#526670]">{c.billed}</p>
              <p className="text-xs font-extrabold text-[#142C3D]">₹1,84,500</p>
            </div>
            <div className="rounded-lg bg-[#EAF5F2] p-2">
              <p className="text-[10px] text-[#087F75]">{c.approved}</p>
              <p className="text-xs font-extrabold text-[#087F75]">₹1,42,000</p>
            </div>
            <div className="rounded-lg bg-[#FFF3DF] p-2">
              <p className="text-[10px] text-[#9A5B00]">{c.diff}</p>
              <p className="text-xs font-extrabold text-[#9A5B00]">₹42,500</p>
            </div>
          </div>
          <p className="mt-2.5 text-[10px] text-[#526670]">{c.reconcileNote}</p>
        </motion.div>

        {/* Front floating chip: Source Verified */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: -12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.36 }}
          className="absolute right-6 top-2 flex items-center gap-2 rounded-full border border-[#BFE0D7] bg-white/95 px-3.5 py-2 text-xs font-bold text-[#087F75] shadow-md backdrop-blur"
          style={{ transform: "translateZ(60px)" }}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{c.sourceVerified}</span>
        </motion.div>

        {/* Bottom left floating chip: Red-Team Challenge */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.46 }}
          className="absolute bottom-14 left-2 w-[240px] rounded-xl border border-[#F2D398] bg-[#FFF3DF]/95 p-3 shadow-md backdrop-blur sm:left-4"
          style={{ transform: "translateZ(50px)" }}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#9A5B00]">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            <span>{c.redTeam}</span>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-[#142C3D]">{c.redTeamDesc}</p>
        </motion.div>

        {/* Bottom right floating chip: Multilingual */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.56 }}
          className="absolute bottom-3 right-4 flex items-center gap-2 rounded-xl border border-[#DCE5E7] bg-white p-3 shadow-lg"
          style={{ transform: "translateZ(55px)" }}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#087F75] text-xs font-extrabold text-white">
            CT
          </span>
          <div className="text-[11px]">
            <p className="font-bold text-[#142C3D]">{c.oneCase}</p>
            <div className="mt-0.5 flex gap-1.5 font-semibold text-[#087F75]">
              <span>EN</span>
              <span>·</span>
              <span>हिन्दी</span>
              <span>·</span>
              <span>मराठी</span>
            </div>
          </div>
        </motion.div>

        {/* Subtle SVG connecting path */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
          viewBox="0 0 460 400"
          fill="none"
          aria-hidden="true"
        >
          <motion.path
            d="M 135 120 Q 230 160 310 190"
            stroke="#087F75"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.1, delay: 0.5 }}
          />
          <motion.path
            d="M 140 295 Q 230 275 300 320"
            stroke="#9A5B00"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.1, delay: 0.7 }}
          />
        </svg>

        {/* Top-left subtle security badge */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.65 }}
          className="absolute left-6 top-0 hidden items-center gap-1.5 rounded-full border border-[#DCE5E7] bg-white px-3 py-1 text-[10px] font-semibold text-[#526670] shadow-sm sm:inline-flex"
          style={{ transform: "translateZ(40px)" }}
        >
          <ShieldCheck className="h-3 w-3 text-[#087F75]" />
          <span>{c.aal2}</span>
        </motion.div>
      </motion.div>
    </div>
  );
}
