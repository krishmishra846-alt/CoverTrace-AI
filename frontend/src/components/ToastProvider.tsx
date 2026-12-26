"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, X } from "lucide-react";
import { AnimatedCheckmark } from "./MotionPrimitives";

interface ToastItem {
  id: number;
  message: string;
  variant: "success" | "error" | "info";
}

interface ToastContextValue {
  showToast: (message: string, variant?: "success" | "error" | "info") => void;
}

const ToastContext = createContext<ToastContextValue>({ showToast: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback(
    (message: string, variant: "success" | "error" | "info" = "success") => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => {
        // Deduplicate identical concurrent error/success toasts
        if (prev.some((t) => t.message === message && t.variant === variant)) {
          return prev;
        }
        return [...prev.slice(-2), { id, message, variant }];
      });
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-20 right-4 z-50 flex flex-col gap-2 md:bottom-5"
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((toast, idx) => (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 - (toasts.length - 1 - idx) * 0.02 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
                toast.variant === "error"
                  ? "border-[#F2C3BC] bg-[#FCECE9] text-[#A62B1F]"
                  : "border-[#E2E9E6] bg-white text-[#17343B]"
              }`}
            >
              {toast.variant === "error" ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-[#A62B1F]" />
              ) : (
                <AnimatedCheckmark className="h-4 w-4 shrink-0 text-[#087E78]" />
              )}
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                className="ml-1 rounded p-0.5 text-[#667A78] hover:bg-[#F6F8F6]"
                aria-label="Dismiss"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
