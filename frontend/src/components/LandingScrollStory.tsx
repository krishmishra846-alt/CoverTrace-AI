"use client";

import React from "react";
import { motion } from "framer-motion";
import { FileStack, SearchCheck, ShieldAlert, Languages, CheckCircle2 } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import type { LanguageCode } from "@/lib/types";

interface StoryStep {
  num: string;
  label: Record<LanguageCode, string>;
  title: Record<LanguageCode, string>;
  desc: Record<LanguageCode, string>;
  badge: Record<LanguageCode, string>;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
}

const HEADER_COPY: Record<
  LanguageCode,
  { eyebrow: string; heading: string; stepWord: string }
> = {
  en: {
    eyebrow: "Product Walkthrough · Illustrative Story",
    heading: "From confusing deduction to verified next step",
    stepWord: "Step",
  },
  hi: {
    eyebrow: "प्रोडक्ट वॉकथ्रू · उदाहरणात्मक प्रवाह",
    heading: "उलझन भरी कटौती से सत्यापित अगले कदम तक",
    stepWord: "चरण",
  },
  mr: {
    eyebrow: "उत्पादन कार्यप्रणाली · नमुना प्रवाह",
    heading: "गोंधळात टाकणाऱ्या कपातीपासून पडताळलेल्या पुढच्या पावलापर्यंत",
    stepWord: "टप्पा",
  },
};

const STORY_STEPS: StoryStep[] = [
  {
    num: "01",
    label: { en: "The Problem", hi: "समस्या", mr: "समस्या" },
    title: {
      en: "Scattered documents turned into one structured case",
      hi: "बिखरे दस्तावेज़ एक सुव्यवस्थित केस में बदले जाते हैं",
      mr: "विखुरलेली कागदपत्रे एका सुसंगत प्रकरणात रूपांतरित",
    },
    desc: {
      en: "Policies, hospital invoices, discharge summaries, and settlement letters arrive in separate PDFs. CoverTrace extracts every page with preserved references.",
      hi: "पॉलिसी, अस्पताल बिल, डिस्चार्ज सारांश और सेटलमेंट पत्र अलग-अलग PDF में आते हैं। CoverTrace पृष्ठ संदर्भ सहित हर पृष्ठ निकालता है।",
      mr: "पॉलिसी, रुग्णालयाचे बिल, डिस्चार्ज सारांश आणि सेटलमेंट पत्र वेगवेगळ्या PDF मध्ये येतात. CoverTrace पृष्ठ संदर्भासह प्रत्येक पान वाचते.",
    },
    badge: {
      en: "Illustrative workflow",
      hi: "उदाहरणात्मक कार्यप्रवाह",
      mr: "नमुना कार्यप्रवाह",
    },
    icon: FileStack,
    tone: "bg-[#F5F8F8] text-[#142C3D] border-[#DCE5E7]",
  },
  {
    num: "02",
    label: { en: "Investigate", hi: "जाँच", mr: "तपास" },
    title: {
      en: "Exact policy clauses retrieved, math checked in Decimal",
      hi: "सटीक पॉलिसी क्लॉज़ निकाले जाते हैं, Decimal से गणित जाँचा जाता है",
      mr: "अचूक पॉलिसी कलमे काढली जातात, Decimal द्वारे गणित तपासले जाते",
    },
    desc: {
      en: "Instead of summarizing generically, our bounded supervisor agent checks every deduction against explicit clause wording and deterministic Python arithmetic.",
      hi: "सामान्य सारांश के बजाय, हमारा सुपरवाइज़र एजेंट हर कटौती को स्पष्ट क्लॉज़ और सटीक Python अंकगणित से जाँचता है।",
      mr: "सर्वसाधारण सारांशाऐवजी, आमचा एजंट प्रत्येक कपात स्पष्ट कलम आणि अचूक Python गणिताने तपासतो.",
    },
    badge: {
      en: "Clause 3.1 → p.2",
      hi: "क्लॉज़ 3.1 → पृ.२",
      mr: "कलम ३.१ → पा.२",
    },
    icon: SearchCheck,
    tone: "bg-[#EAF5F2] text-[#087F75] border-[#BFE0D7]",
  },
  {
    num: "03",
    label: { en: "Challenge", hi: "प्रति-जाँच", mr: "प्रतिवाद" },
    title: {
      en: "Steelman the insurer before accusing",
      hi: "आरोप लगाने से पहले बीमाकर्ता के पक्ष की भी जाँच",
      mr: "आरोप करण्यापूर्वी विमा कंपनीच्या बाजूचीही तपासणी",
    },
    desc: {
      en: "Every proposed mismatch undergoes a red-team check for missing endorsements and alternative interpretations. Unsupported conclusions are downgraded honestly.",
      hi: "हर संभावित विसंगति की रेड-टीम जाँच होती है। बिना ठोस प्रमाण के निष्कर्ष को ईमानदारी से डाउनग्रेड किया जाता है।",
      mr: "प्रत्येक संभाव्य विसंगतीची प्रतिवाद तपासणी होते. पुराव्याअभावी निष्कर्ष प्रामाणिकपणे खाली आणले जातात.",
    },
    badge: {
      en: "Truth over certainty",
      hi: "अनुमान से ऊपर सत्य",
      mr: "अंदाजापेक्षा सत्य",
    },
    icon: ShieldAlert,
    tone: "bg-[#FFF3DF] text-[#9A5B00] border-[#F2D398]",
  },
  {
    num: "04",
    label: { en: "Communicate", hi: "संवाद", mr: "संवाद" },
    title: {
      en: "One verified truth in English, Hindi, and Marathi",
      hi: "अंग्रेज़ी, हिंदी और मराठी में एक ही सत्यापित तथ्य",
      mr: "इंग्रजी, हिंदी आणि मराठीमध्ये एकच पडताळलेले सत्य",
    },
    desc: {
      en: "Generate a supportive Marathi explanation for the patient, a detailed Hindi update for family, and a formal English letter for the grievance officer — all sharing identical verified facts.",
      hi: "मरीज़ के लिए मराठी में सरल व्याख्या, परिवार के लिए हिंदी अपडेट और शिकायत अधिकारी के लिए औपचारिक अंग्रेज़ी पत्र — सभी समान सत्यापित तथ्यों पर आधारित।",
      mr: "रुग्णासाठी मराठीत सोपे स्पष्टीकरण, कुटुंबासाठी हिंदी माहिती आणि तक्रार अधिकाऱ्यासाठी औपचारिक इंग्रजी पत्र — सर्व समान पडताळलेल्या तथ्यांवर आधारित.",
    },
    badge: {
      en: "EN · हिन्दी · मराठी",
      hi: "EN · हिन्दी · मराठी",
      mr: "EN · हिन्दी · मराठी",
    },
    icon: Languages,
    tone: "bg-[#EEF3FA] text-[#244B7A] border-[#CEDCEE]",
  },
  {
    num: "05",
    label: { en: "Human Control", hi: "मानवीय नियंत्रण", mr: "मानवी नियंत्रण" },
    title: {
      en: "Every deduction, traced to its source.",
      hi: "हर कटौती, अपने मूल स्रोत से जुड़ी।",
      mr: "प्रत्येक कपात, तिच्या मूळ पुराव्याशी जोडलेली.",
    },
    desc: {
      en: "Nothing is sent or filed automatically. Edit, review, approve, and export your evidence-backed grievance pack when you are ready.",
      hi: "कुछ भी अपने आप नहीं भेजा जाता। तैयार होने पर संपादित करें, समीक्षा करें और प्रमाण-आधारित शिकायत पैक निर्यात करें।",
      mr: "काहीही आपोआप पाठवले जात नाही. तुम्ही तयार असाल तेव्हा संपादित करा, तपासा आणि पुराव्यासह तक्रार पॅक एक्सपोर्ट करा.",
    },
    badge: {
      en: "Human-in-the-loop",
      hi: "उपयोगकर्ता नियंत्रण",
      mr: "मानवी पडताळणी",
    },
    icon: CheckCircle2,
    tone: "bg-[#EAF5F2] text-[#087F75] border-[#BFE0D7]",
  },
];

export function LandingScrollStory() {
  const { lang } = useLanguage();
  const h = HEADER_COPY[lang];

  return (
    <section className="mx-auto max-w-6xl px-4 py-14 md:px-8">
      <div className="mb-10 max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-wider text-[#087F75]">{h.eyebrow}</p>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#142C3D] md:text-3xl">
          {h.heading}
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
              className="grid grid-cols-1 items-center gap-4 rounded-2xl border border-[#DCE5E7] bg-white p-6 shadow-sm md:grid-cols-12"
            >
              <div className="flex items-center gap-4 md:col-span-4">
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${step.tone}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#526670]">
                    {h.stepWord} {step.num} · {step.label[lang]}
                  </p>
                  <span className="mt-1 inline-block rounded-full border border-[#DCE5E7] bg-[#F5F8F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#142C3D]">
                    {step.badge[lang]}
                  </span>
                </div>
              </div>
              <div className="md:col-span-8">
                <h3 className="text-base font-bold text-[#142C3D] md:text-lg">
                  {step.title[lang]}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#526670]">{step.desc[lang]}</p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
