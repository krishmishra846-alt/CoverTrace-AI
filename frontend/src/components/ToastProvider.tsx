"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";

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
      setToasts((prev) => [...prev, { id, message, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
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
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`animate-fade-lift flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-md ${
              toast.variant === "error"
                ? "border-[#F2C3BC] bg-[#FCECE9] text-[#A62B1F]"
                : "border-[#BFE0D7] bg-white text-[#142C3D]"
            }`}
          >
            {toast.variant === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-[#A62B1F]" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#087F75]" />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="ml-1 rounded p-0.5 text-[#526670] hover:bg-[#F5F8F8]"
              aria-label="Dismiss"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
