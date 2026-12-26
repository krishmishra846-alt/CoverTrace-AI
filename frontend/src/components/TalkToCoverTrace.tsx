"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  X,
  Loader2,
  MessageSquare,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { API_BASE } from "@/lib/api";
import type { LanguageCode } from "@/lib/types";

interface VoiceMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  citations?: string[];
  isError?: boolean;
}

const SPEECH_LOCALE: Record<LanguageCode, string> = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
};

const LABELS: Record<
  LanguageCode,
  {
    title: string;
    subtitle: string;
    placeholder: string;
    micHint: string;
    unsupported: string;
    listening: string;
    processing: string;
    speaking: string;
    readAloud: string;
    stopSpeaking: string;
    prompts: string[];
  }
> = {
  en: {
    title: "Talk to CoverTrace",
    subtitle: "Your claim. Your language. Your answers.",
    placeholder: "Ask anything or say hello…",
    micHint: "Tap mic to speak or pick a quick question below",
    unsupported: "Browser voice input unavailable — type your question below.",
    listening: "Listening…",
    processing: "Thinking with Gemini…",
    speaking: "Speaking response…",
    readAloud: "Read aloud",
    stopSpeaking: "Stop",
    prompts: ["Why was ₹18,500 deducted?", "What documents are missing?", "Summarize my audit"],
  },
  hi: {
    title: "CoverTrace से बात करें",
    subtitle: "आपका दावा। आपकी भाषा। आपके जवाब।",
    placeholder: "कुछ भी पूछें या नमस्ते कहें…",
    micHint: "बोलने के लिए माइक दबाएँ या नीचे से प्रश्न चुनें",
    unsupported: "ब्राउज़र वॉइस इनपुट उपलब्ध नहीं — नीचे टाइप करें।",
    listening: "सुन रहे हैं…",
    processing: "Gemini से उत्तर तैयार हो रहा है…",
    speaking: "उत्तर पढ़ा जा रहा है…",
    readAloud: "सुनें",
    stopSpeaking: "रोकें",
    prompts: ["₹18,500 क्यों काटे गए?", "कौन से दस्तावेज़ लापता हैं?", "ऑडिट का सारांश बताएँ"],
  },
  mr: {
    title: "CoverTrace शी बोला",
    subtitle: "तुमचा दावा. तुमची भाषा. तुमची उत्तरे.",
    placeholder: "काहीही विचारा किंवा नमस्कार म्हणा…",
    micHint: "बोलण्यासाठी माइक दाबा किंवा खालील प्रश्न निवडा",
    unsupported: "ब्राउझर व्हॉइस इनपुट उपलब्ध नाही — खाली टाईप करा.",
    listening: "ऐकत आहे…",
    processing: "Gemini द्वारे उत्तर तयार होत आहे…",
    speaking: "उत्तर वाचून दाखवत आहे…",
    readAloud: "ऐका",
    stopSpeaking: "थांबा",
    prompts: ["₹१८,५०० का कापले?", "कोणती कागदपत्रे गहाळ आहेत?", "ऑडिटचा सारांश सांगा"],
  },
};

export function TalkToCoverTrace({ caseId }: { caseId?: string }) {
  const { lang } = useLanguage();
  const l = LABELS[lang];

  const [open, setOpen] = useState(false);
  const [orbState, setOrbState] = useState<"idle" | "listening" | "processing" | "speaking" | "error">("idle");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<VoiceMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const w = window as unknown as {
        SpeechRecognition?: unknown;
        webkitSpeechRecognition?: unknown;
      };
      setSpeechSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    }
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Reset conversation memory if active case switches
  useEffect(() => {
    setConversationId(null);
    setMessages([]);
  }, [caseId]);

  const stopSpeaking = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setOrbState((prev) => (prev === "speaking" ? "idle" : prev));
  };

  const speak = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = SPEECH_LOCALE[lang];
    utter.onstart = () => setOrbState("speaking");
    utter.onend = () => setOrbState("idle");
    utter.onerror = () => setOrbState("idle");
    window.speechSynthesis.speak(utter);
  };

  const toggleMic = () => {
    if (orbState === "listening") {
      recognitionRef.current?.stop();
      setOrbState("idle");
      return;
    }
    if (!speechSupported) return;

    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) return;

    const rec = new Rec();
    rec.lang = SPEECH_LOCALE[lang];
    rec.interimResults = false;
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript || "";
      if (transcript) setInput(transcript);
    };
    rec.onerror = () => setOrbState("error");
    rec.onend = () => setOrbState((p) => (p === "listening" ? "idle" : p));
    recognitionRef.current = rec;
    setOrbState("listening");
    rec.start();
  };

  const sendMessageText = async (rawText: string) => {
    const q = rawText.trim();
    if (!q || inFlightRef.current) return;
    inFlightRef.current = true;
    setInput("");
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", text: q }]);
    setOrbState("processing");

    try {
      const token =
        typeof window !== "undefined"
          ? localStorage.getItem("covertrace_auth_token")
          : null;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${API_BASE}/api/assistant/chat`, {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify({
          case_id: caseId || null,
          conversation_id: conversationId,
          message: q,
          language: lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const errMsg =
          data?.detail?.error?.message ||
          data?.error?.message ||
          `Assistant unavailable (${res.status})`;
        throw new Error(errMsg);
      }
      if (data.conversation_id) setConversationId(data.conversation_id);
      setMessages((prev) => [
        ...prev,
        {
          id: data.message?.id || `a-${Date.now()}`,
          role: "assistant",
          text: data.message?.content || "",
          citations: data.message?.citations || [],
        },
      ]);
      setOrbState("idle");
    } catch (err) {
      setOrbState("error");
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          isError: true,
          text:
            err instanceof Error
              ? err.message
              : "Assistant is temporarily unavailable. Please retry.",
        },
      ]);
    } finally {
      inFlightRef.current = false;
    }
  };

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    sendMessageText(input);
  };

  return (
    <>
      {/* Tactile 3D Floating Launcher */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={l.title}
        className="ct-btn-primary fixed bottom-20 right-4 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-[#087E78] px-4 text-xs font-bold text-white md:bottom-6 md:right-6"
      >
        <span className="relative flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-40" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-[#EAF4F2]" />
        </span>
        <MessageSquare className="h-4 w-4" />
        <span className="hidden sm:inline">{l.title}</span>
      </button>

      {/* Companion Drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-36 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-[390px] flex-col overflow-hidden rounded-2xl border border-[#E2E9E6] bg-white shadow-2xl md:bottom-22 md:right-6"
            role="dialog"
            aria-label={l.title}
          >
            {/* Header + Animated Voice Orb */}
            <div className="flex items-center justify-between border-b border-[#E2E9E6] bg-[#F6F8F6] px-4 py-3">
              <div className="flex items-center gap-3">
                <motion.div
                  animate={
                    orbState === "listening"
                      ? { scale: [1, 1.16, 1] }
                      : orbState === "speaking"
                      ? { scale: [1, 1.1, 1] }
                      : orbState === "processing"
                      ? { rotate: 360 }
                      : { scale: 1 }
                  }
                  transition={
                    orbState === "idle" || orbState === "error"
                      ? { duration: 0.2 }
                      : { duration: 1.4, repeat: Infinity, ease: "easeInOut" }
                  }
                  className={`flex h-9 w-9 items-center justify-center rounded-full shadow-inner ${
                    orbState === "error"
                      ? "bg-[#A62B1F]"
                      : orbState === "listening"
                      ? "bg-[#9A5B00]"
                      : "bg-gradient-to-br from-[#087E78] to-[#17343B]"
                  }`}
                >
                  <span className="h-3 w-3 rounded-full bg-white/90" />
                </motion.div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-extrabold text-[#17343B]">{l.title}</p>
                    {caseId && (
                      <span className="rounded bg-[#EAF4F2] px-1.5 py-0.5 text-[10px] font-bold text-[#087E78]">
                        {caseId}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#667A78]">
                    {orbState === "listening"
                      ? l.listening
                      : orbState === "processing"
                      ? l.processing
                      : orbState === "speaking"
                      ? l.speaking
                      : l.subtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setOpen(false);
                }}
                className="ct-btn-icon rounded-lg p-1.5 text-[#667A78] hover:bg-white"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex max-h-[290px] min-h-[180px] flex-col gap-2.5 overflow-y-auto p-4 text-xs">
              {messages.length === 0 && (
                <div className="space-y-2.5">
                  <p className="rounded-xl bg-[#EAF4F2] p-3 text-[#17343B]">
                    {speechSupported ? l.micHint : l.unsupported}
                  </p>
                  {caseId && (
                    <div className="flex flex-wrap gap-1.5">
                      {l.prompts.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => sendMessageText(p)}
                          className="ct-btn-pill rounded-full border border-[#E2E9E6] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#087E78]"
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`max-w-[90%] rounded-xl px-3 py-2.5 leading-relaxed ${
                    m.role === "user"
                      ? "self-end bg-[#087E78] text-white"
                      : m.isError
                      ? "self-start border border-[#F2C3BC] bg-[#FCECE9] text-[#A62B1F]"
                      : "self-start border border-[#E2E9E6] bg-[#F6F8F6] text-[#17343B]"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.text}</p>
                  {m.citations && m.citations.length > 0 && (
                    <p className="mt-1.5 text-[10px] font-semibold text-[#087E78]">
                      {m.citations.join(" · ")}
                    </p>
                  )}
                  {m.role === "assistant" && !m.isError && (
                    <div className="mt-1.5 flex gap-2">
                      {orbState === "speaking" ? (
                        <button
                          type="button"
                          onClick={stopSpeaking}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-[#A62B1F]"
                        >
                          <VolumeX className="h-3 w-3" /> {l.stopSpeaking}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => speak(m.text)}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-[#087E78]"
                        >
                          <Volume2 className="h-3 w-3" /> {l.readAloud}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSend}
              className="flex items-center gap-2 border-t border-[#E2E9E6] bg-white p-3"
            >
              <button
                type="button"
                onClick={toggleMic}
                disabled={!speechSupported}
                title={speechSupported ? l.micHint : l.unsupported}
                className={`ct-btn-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border disabled:opacity-40 ${
                  orbState === "listening"
                    ? "border-[#9A5B00] bg-[#FFF3DF] text-[#9A5B00]"
                    : "border-[#E2E9E6] bg-[#F6F8F6] text-[#17343B]"
                }`}
                aria-label="Toggle microphone"
              >
                {orbState === "listening" ? (
                  <MicOff className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={l.placeholder}
                className="min-h-[36px] min-w-0 flex-1 rounded-lg border border-[#E2E9E6] px-2.5 text-xs focus:border-[#087E78]"
              />
              <button
                type="submit"
                disabled={orbState === "processing" || !input.trim()}
                className="ct-btn-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#087E78] text-white disabled:opacity-50"
                aria-label="Send"
              >
                {orbState === "processing" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
