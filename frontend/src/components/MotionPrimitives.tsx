"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { getInitials } from "@/lib/format";

export function FadeSlideCard({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function ShimmerSkeleton({ className = "h-24 w-full" }: { className?: string }) {
  return (
    <div
      className={`shimmer-surface rounded-xl border border-[#E2E9E6] ${className}`}
      aria-hidden="true"
    />
  );
}

export function AnimatedCheckmark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <motion.circle
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="2"
        initial={{ pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
      />
      <motion.path
        d="M8 12.5l2.7 2.7L16.5 9.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.28, delay: 0.2, ease: "easeOut" }}
      />
    </svg>
  );
}

export function NumberOdometer({ value }: { value: string }) {
  return (
    <motion.span
      key={value}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="inline-block tabular-nums"
    >
      {value}
    </motion.span>
  );
}

export function AvatarFanOut({
  people,
}: {
  people: Array<{ id: string; name: string; language: string }>;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className="flex items-center"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      role="group"
      aria-label="Case recipients"
    >
      {people.slice(0, 6).map((p, idx) => (
        <motion.div
          key={p.id}
          animate={{
            marginLeft: idx === 0 ? 0 : hovered ? 6 : -10,
            y: hovered ? -1 : 0,
          }}
          transition={{ type: "spring", stiffness: 380, damping: 28 }}
          title={`${p.name} (${p.language.toUpperCase()})`}
          className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-white bg-[#EAF4F2] text-[11px] font-extrabold text-[#087E78] shadow-sm"
          style={{ zIndex: people.length - idx }}
        >
          {getInitials(p.name)}
        </motion.div>
      ))}
    </div>
  );
}
