"use client";

import React, { useRef } from "react";

interface OtpInputProps {
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
}

export function OtpInput({ value, onChange, disabled = false }: OtpInputProps) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || "");

  const setAt = (idx: number, ch: string) => {
    const clean = ch.replace(/\D/g, "");
    if (!clean) {
      const next = digits.map((d, i) => (i === idx ? "" : d)).join("");
      onChange(next);
      return;
    }
    const nextArr = [...digits];
    nextArr[idx] = clean[0];
    onChange(nextArr.join(""));
    if (idx < 5) {
      inputsRef.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted) {
      onChange(pasted);
      const focusIdx = Math.min(5, pasted.length);
      inputsRef.current[focusIdx]?.focus();
    }
  };

  return (
    <div
      className="flex items-center justify-center gap-2"
      onPaste={handlePaste}
      role="group"
      aria-label="Six-digit authenticator code"
    >
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            inputsRef.current[i] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={1}
          disabled={disabled}
          value={d}
          onChange={(e) => setAt(i, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !digits[i] && i > 0) {
              inputsRef.current[i - 1]?.focus();
            } else if (e.key === "ArrowLeft" && i > 0) {
              inputsRef.current[i - 1]?.focus();
            } else if (e.key === "ArrowRight" && i < 5) {
              inputsRef.current[i + 1]?.focus();
            }
          }}
          className="h-12 w-11 rounded-lg border border-[#E2E9E6] bg-white text-center text-lg font-extrabold text-[#17343B] focus:border-[#087E78] disabled:opacity-50"
          aria-label={`Digit ${i + 1}`}
        />
      ))}
    </div>
  );
}
