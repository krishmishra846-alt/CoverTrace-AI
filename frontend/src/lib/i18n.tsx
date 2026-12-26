"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { LanguageCode } from "./types";

export interface Translations {
  brandTagline: string;
  nav: {
    overview: string;
    cases: string;
    newCase: string;
    documents: string;
    audit: string;
    evidence: string;
    grievance: string;
    connect: string;
    howItWorks: string;
    privacy: string;
  };
  landing: {
    eyebrow: string;
    headline: string;
    subhead: string;
    startCase: string;
    exploreSample: string;
    proof1: string;
    proof2: string;
    proof3: string;
    stepsTitle: string;
    stepBadge: string;
    s1Title: string;
    s1Desc: string;
    s2Title: string;
    s2Desc: string;
    s3Title: string;
    s3Desc: string;
    verbsTitle: string;
    investigateDesc: string;
    challengeDesc: string;
    communicateDesc: string;
    langNote: string;
  };
  dashboard: {
    greeting: string;
    subtitle: string;
    newCase: string;
    loadSample: string;
    resetSample: string;
    activeCases: string;
    docsUploaded: string;
    findingsLogged: string;
    yourCases: string;
    noCases: string;
    openCase: string;
    deleteCase: string;
    billedAmount: string;
    approvedAmount: string;
    difference: string;
    documents: string;
  };
  intake: {
    title: string;
    subtitle: string;
    issueType: string;
    partial: string;
    partialDesc: string;
    rejection: string;
    rejectionDesc: string;
    unexpected: string;
    unexpectedDesc: string;
    unsure: string;
    unsureDesc: string;
    hospital: string;
    insurer: string;
    claimRef: string;
    policyholder: string;
    uploadTitle: string;
    dropHint: string;
    browseFiles: string;
    createAndContinue: string;
    creating: string;
    recommended: string;
    privacyHint: string;
  };
  documents: {
    title: string;
    subtitle: string;
    runAudit: string;
    auditDurationDisclaimer: string;
    analyzing: string;
    saveFacts: string;
    saved: string;
    extractedFacts: string;
    aiExtractedNote: string;
    pageCount: string;
    warnings: string;
    addMore: string;
  };
  audit: {
    title: string;
    subtitle: string;
    billed: string;
    approved: string;
    differenceToExplain: string;
    findingsToReview: string;
    agentTimeline: string;
    findings: string;
    evidenceGaps: string;
    financialChecks: string;
    openEvidence: string;
    runAgain: string;
    redTeamDowngraded: string;
    duplicateVerify: string;
    viewGrievance: string;
    openConnect: string;
  };
  evidence: {
    title: string;
    sourcePage: string;
    whatSourceSays: string;
    agentChallenge: string;
    counterargument: string;
    falsification: string;
    markReviewed: string;
    reviewed: string;
    previous: string;
    next: string;
    sourceTab: string;
    findingTab: string;
  };
  grievance: {
    title: string;
    subtitle: string;
    downloadPdf: string;
    copyLetter: string;
    saveDraft: string;
    execSummary: string;
    issueTable: string;
    missingChecklist: string;
    editableLetter: string;
    escalationRoutes: string;
    noAutoSend: string;
  };
  connect: {
    title: string;
    subtitle: string;
    peopleTitle: string;
    addPerson: string;
    generatePack: string;
    generating: string;
    messagesTitle: string;
    copyMessage: string;
    approveDraft: string;
    approved: string;
    saveEdit: string;
    factsVerified: string;
    needsReview: string;
    privacyRule: string;
    noAutoSend: string;
    displayName: string;
    role: string;
    language: string;
    purpose: string;
    tone: string;
    genderOptional: string;
    honorificOptional: string;
    pronounsOptional: string;
    savePerson: string;
  };
  disclaimer: string;
  statusLabels: Record<string, string>;
}

export const DICTIONARY: Record<LanguageCode, Translations> = {
  en: {
    brandTagline: "Every deduction, traced to its source.",
    nav: {
      overview: "Overview",
      cases: "Cases",
      newCase: "New Case",
      documents: "Documents",
      audit: "Audit Results",
      evidence: "Evidence",
      grievance: "Grievance Pack",
      connect: "Connect",
      howItWorks: "How it works",
      privacy: "Privacy",
    },
    landing: {
      eyebrow: "EVIDENCE-FIRST CLAIM SUPPORT",
      headline: "Understand every deduction. Challenge with evidence.",
      subhead:
        "Your AI-powered health insurance claim auditing companion. Inspect policies, verify hospital math, challenge findings, and communicate in English, Hindi, or Marathi.",
      startCase: "Start a case",
      exploreSample: "Explore sample case",
      proof1: "Page-linked evidence",
      proof2: "Deterministic Decimal math",
      proof3: "Human-reviewed drafts",
      stepsTitle: "Your case, made clearer",
      stepBadge: "3 steps",
      s1Title: "Upload your documents",
      s1Desc: "Policy, hospital bill, discharge summary & settlement letter",
      s2Title: "Review verified evidence",
      s2Desc: "Clause citations, math reconciliation & red-team challenge",
      s3Title: "Communicate with clarity",
      s3Desc: "Tailored messages in English, Hindi & Marathi",
      verbsTitle: "Investigate · Challenge · Communicate",
      investigateDesc:
        "Bounded supervisor agent classifies documents, extracts cited facts, retrieves policy clauses, and reconciles amounts with Python Decimal.",
      challengeDesc:
        "Steelmans the insurer's strongest interpretation, checks missing endorsements, and downgrades unsupported conclusions automatically.",
      communicateDesc:
        "Generates recipient-specific explanations for patients, family coordinators, and insurers directly from the same verified canonical facts.",
      langNote: "Full interface & messages in English · हिन्दी · मराठी",
    },
    dashboard: {
      greeting: "Claim Workspace",
      subtitle: "Pick up an active claim review or start a new evidence-first audit.",
      newCase: "New case",
      loadSample: "Load sample case",
      resetSample: "Reset sample case",
      activeCases: "Active cases",
      docsUploaded: "Documents uploaded",
      findingsLogged: "Findings recorded",
      yourCases: "Your cases",
      noCases: "No cases yet. Start with a claim decision or load the synthetic sample case.",
      openCase: "Open case",
      deleteCase: "Delete case",
      billedAmount: "Billed amount",
      approvedAmount: "Approved",
      difference: "Difference",
      documents: "Documents",
    },
    intake: {
      title: "Start a claim review",
      subtitle: "Tell us what happened and add the PDF documents you have. You can proceed even if something is missing.",
      issueType: "What do you need help with?",
      partial: "Partial settlement",
      partialDesc: "Some amount was deducted from the bill.",
      rejection: "Claim rejected",
      rejectionDesc: "The insurer declined the claim.",
      unexpected: "Unexpected deduction",
      unexpectedDesc: "A specific charge looks unclear.",
      unsure: "Not sure",
      unsureDesc: "Help me understand the decision.",
      hospital: "Hospital / provider (optional)",
      insurer: "Insurer name (optional)",
      claimRef: "Claim reference (optional)",
      policyholder: "Policyholder / patient alias (optional)",
      uploadTitle: "Upload supporting PDFs",
      dropHint: "Drop your PDF files here or browse from your device (max 20 MB each)",
      browseFiles: "Browse files",
      createAndContinue: "Continue to document review",
      creating: "Processing PDFs…",
      recommended: "Recommended documents",
      privacyHint: "All documents are treated as untrusted evidence to analyze. Nothing is sent externally.",
    },
    documents: {
      title: "Review extracted information",
      subtitle: "Verify key facts extracted from your PDFs before running the audit agent.",
      runAudit: "Run audit agent",
      auditDurationDisclaimer: "This process may take 1–1.5 minutes. Please be patient.",
      analyzing: "Running 9-step audit…",
      saveFacts: "Save corrections",
      saved: "Corrections saved",
      extractedFacts: "Extracted facts (AI extracted — please verify)",
      aiExtractedNote: "Edit any misread value directly. Corrected values are preserved during agent analysis.",
      pageCount: "pages",
      warnings: "Warnings",
      addMore: "Add PDF",
    },
    audit: {
      title: "Your claim audit",
      subtitle: "A balanced review of the settlement against the documents you provided.",
      billed: "Hospital bill",
      approved: "Approved by insurer",
      differenceToExplain: "Difference to explain",
      findingsToReview: "Findings to review",
      agentTimeline: "Agent execution timeline",
      findings: "Evidence-backed findings",
      evidenceGaps: "Missing documents & evidence gaps",
      financialChecks: "Deterministic financial reconciliation",
      openEvidence: "Open evidence",
      runAgain: "Re-run audit",
      redTeamDowngraded: "Downgraded after red-team challenge",
      duplicateVerify: "Potential duplicate — verify only",
      viewGrievance: "Open Grievance Pack",
      openConnect: "Open Connect",
    },
    evidence: {
      title: "Evidence viewer",
      sourcePage: "Source page preview",
      whatSourceSays: "What the source says",
      agentChallenge: "Agent's challenge check",
      counterargument: "Strongest insurer counterargument",
      falsification: "What would disprove / resolve this",
      markReviewed: "Mark reviewed",
      reviewed: "Reviewed",
      previous: "Previous finding",
      next: "Next finding",
      sourceTab: "Source PDF",
      findingTab: "Finding & challenge",
    },
    grievance: {
      title: "Grievance workbench",
      subtitle: "An editable, cautious, evidence-linked clarification pack. You own the final wording.",
      downloadPdf: "Download PDF Pack",
      copyLetter: "Copy letter",
      saveDraft: "Save draft",
      execSummary: "Executive summary",
      issueTable: "Issue-wise summary",
      missingChecklist: "Missing-document checklist",
      editableLetter: "Editable clarification / grievance draft",
      escalationRoutes: "Official grievance routes",
      noAutoSend: "CoverTrace never submits or sends grievances automatically. Review and send manually.",
    },
    connect: {
      title: "CoverTrace Connect",
      subtitle: "One verified case, tailored messages for every person in English, Hindi, or Marathi.",
      peopleTitle: "People in this case",
      addPerson: "Add person",
      generatePack: "Generate Multilingual Pack",
      generating: "Generating…",
      messagesTitle: "Recipient messages",
      copyMessage: "Copy message",
      approveDraft: "Approve draft",
      approved: "Approved",
      saveEdit: "Save edit",
      factsVerified: "Protected facts verified",
      needsReview: "Needs manual review",
      privacyRule: "Gender is optional, user-provided, and never inferred. It never affects audit findings or calculations.",
      noAutoSend: "No message is sent automatically. Review each draft before sharing.",
      displayName: "Display name",
      role: "Role",
      language: "Preferred language",
      purpose: "Communication purpose",
      tone: "Tone",
      genderOptional: "Gender preference (optional)",
      honorificOptional: "Honorific (optional)",
      pronounsOptional: "Pronouns (optional)",
      savePerson: "Save person",
    },
    disclaimer:
      "CoverTrace provides document analysis and grievance preparation assistance. It does not determine legal entitlement, guarantee claim recovery, or replace qualified professional advice.",
    statusLabels: {
      supported_mismatch: "Supported mismatch",
      calculation_issue: "Calculation issue",
      needs_clarification: "Needs clarification",
      likely_policy_supported: "Likely policy-supported",
      insufficient_evidence: "Insufficient evidence",
      completed: "Completed",
      draft: "Draft",
      documents_ready: "Ready for audit",
      analyzing: "Analyzing",
      partial: "Partial",
      failed: "Failed",
      needs_review: "Needs review",
    },
  },
  hi: {
    brandTagline: "हर कटौती, अपने मूल स्रोत से जुड़ी।",
    nav: {
      overview: "सारांश",
      cases: "केस",
      newCase: "नया केस",
      documents: "दस्तावेज़",
      audit: "ऑडिट परिणाम",
      evidence: "साक्ष्य",
      grievance: "शिकायत पैक",
      connect: "कनेक्ट",
      howItWorks: "यह कैसे काम करता है",
      privacy: "गोपनीयता",
    },
    landing: {
      eyebrow: "साक्ष्य-आधारित दावा सहायता",
      headline: "हर कटौती को समझें। साक्ष्य के साथ स्पष्टीकरण माँगें।",
      subhead:
        "आपका AI स्वास्थ्य बीमा दावा ऑडिट साथी। पॉलिसी जाँचें, बिल गणना सत्यापित करें, निष्कर्षों को परखें, और अंग्रेज़ी, हिन्दी या मराठी में संदेश तैयार करें।",
      startCase: "नया केस शुरू करें",
      exploreSample: "नमूना केस देखें",
      proof1: "पेज-लिंक्ड साक्ष्य",
      proof2: "सटीक Decimal गणना",
      proof3: "मानव-समीक्षित ड्राफ़्ट",
      stepsTitle: "आपका केस, आसान चरणों में",
      stepBadge: "3 चरण",
      s1Title: "दस्तावेज़ अपलोड करें",
      s1Desc: "पॉलिसी, अस्पताल बिल, डिस्चार्ज सारांश और सेटलमेंट पत्र",
      s2Title: "सत्यापित साक्ष्य देखें",
      s2Desc: "क्लॉज़ संदर्भ, गणित मिलान और रेड-टीम जाँच",
      s3Title: "स्पष्ट संवाद तैयार करें",
      s3Desc: "अंग्रेज़ी, हिन्दी और मराठी में अलग-अलग संदेश",
      verbsTitle: "जाँचें · परखें · संवाद करें",
      investigateDesc:
        "एजेंट दस्तावेज़ों को वर्गीकृत करता है, तथ्य निकालता है, पॉलिसी क्लॉज़ ढूँढता है और Python Decimal से बिल का मिलान करता है।",
      challengeDesc:
        "बीमा कंपनी के संभावित तर्क की भी जाँच करता है और अधूरे साक्ष्य वाले निष्कर्षों को स्वतः स्पष्टीकरण श्रेणी में रखता है।",
      communicateDesc:
        "एक ही सत्यापित केस से रोगी, परिवार और बीमा अधिकारी के लिए उनकी भाषा में संदेश तैयार करता है।",
      langNote: "पूर्ण इंटरफ़ेस और संदेश: English · हिन्दी · मराठी",
    },
    dashboard: {
      greeting: "दावा कार्यक्षेत्र",
      subtitle: "किसी सक्रिय केस की समीक्षा जारी रखें या नया साक्ष्य-आधारित ऑडिट शुरू करें।",
      newCase: "नया केस",
      loadSample: "नमूना केस लोड करें",
      resetSample: "नमूना रीसेट करें",
      activeCases: "सक्रिय केस",
      docsUploaded: "अपलोड दस्तावेज़",
      findingsLogged: "दर्ज निष्कर्ष",
      yourCases: "आपके केस",
      noCases: "अभी कोई केस नहीं है। नया दावा शुरू करें या नमूना केस लोड करें।",
      openCase: "केस खोलें",
      deleteCase: "केस हटाएँ",
      billedAmount: "कुल बिल",
      approvedAmount: "मंजूर राशि",
      difference: "अंतर",
      documents: "दस्तावेज़",
    },
    intake: {
      title: "दावा समीक्षा शुरू करें",
      subtitle: "बताएँ कि क्या हुआ और आपके पास मौजूद PDF दस्तावेज़ जोड़ें। अधूरे दस्तावेज़ों के साथ भी आगे बढ़ सकते हैं।",
      issueType: "आपको किस विषय में सहायता चाहिए?",
      partial: "आंशिक भुगतान",
      partialDesc: "बिल में से कुछ राशि काटी गई है।",
      rejection: "दावा अस्वीकृत",
      rejectionDesc: "बीमा कंपनी ने दावा अस्वीकार किया।",
      unexpected: "अप्रत्याशित कटौती",
      unexpectedDesc: "कोई विशेष शुल्क अस्पष्ट लगता है।",
      unsure: "निश्चित नहीं",
      unsureDesc: "निर्णय समझने में मदद करें।",
      hospital: "अस्पताल (वैकल्पिक)",
      insurer: "बीमा कंपनी (वैकल्पिक)",
      claimRef: "क्लेम संदर्भ (वैकल्पिक)",
      policyholder: "पॉलिसीधारक / रोगी नाम (वैकल्पिक)",
      uploadTitle: "सहायक PDF अपलोड करें",
      dropHint: "अपनी PDF फ़ाइलें यहाँ छोड़ें या चुनें (अधिकतम 20 MB प्रत्येक)",
      browseFiles: "फ़ाइलें चुनें",
      createAndContinue: "दस्तावेज़ समीक्षा पर जाएँ",
      creating: "PDF प्रोसेस हो रहे हैं…",
      recommended: "सुझाए गए दस्तावेज़",
      privacyHint: "सभी दस्तावेज़ केवल विश्लेषण हेतु साक्ष्य माने जाते हैं। कुछ भी बाहर नहीं भेजा जाता।",
    },
    documents: {
      title: "निकाली गई जानकारी की समीक्षा",
      subtitle: "ऑडिट एजेंट चलाने से पहले मुख्य तथ्यों की पुष्टि या सुधार करें।",
      runAudit: "ऑडिट एजेंट चलाएँ",
      auditDurationDisclaimer: "ऑडिट प्रक्रिया में 1–1.5 मिनट लग सकते हैं। कृपया धैर्य रखें।",
      analyzing: "9-चरणीय ऑडिट चल रहा है…",
      saveFacts: "सुधार सहेजें",
      saved: "सुधार सहेजे गए",
      extractedFacts: "निकाले गए तथ्य (AI द्वारा — कृपया जाँचें)",
      aiExtractedNote: "किसी भी गलत मान को सीधे संपादित करें। विश्लेषण के दौरान आपके सुधार सुरक्षित रहते हैं।",
      pageCount: "पृष्ठ",
      warnings: "चेतावनियाँ",
      addMore: "PDF जोड़ें",
    },
    audit: {
      title: "आपका दावा ऑडिट",
      subtitle: "आपके दस्तावेज़ों के आधार पर सेटलमेंट की संतुलित समीक्षा।",
      billed: "अस्पताल बिल",
      approved: "बीमा द्वारा मंजूर",
      differenceToExplain: "स्पष्टीकरण योग्य अंतर",
      findingsToReview: "समीक्षा हेतु निष्कर्ष",
      agentTimeline: "एजेंट निष्पादन समयरेखा",
      findings: "साक्ष्य-आधारित निष्कर्ष",
      evidenceGaps: "लापता दस्तावेज़ व साक्ष्य अंतर",
      financialChecks: "निर्धारक वित्तीय मिलान",
      openEvidence: "साक्ष्य देखें",
      runAgain: "पुनः ऑडिट करें",
      redTeamDowngraded: "रेड-टीम जाँच के बाद स्तर बदला गया",
      duplicateVerify: "संभावित दोहराव — केवल पुष्टि करें",
      viewGrievance: "शिकायत पैक खोलें",
      openConnect: "कनेक्ट खोलें",
    },
    evidence: {
      title: "साक्ष्य व्यूअर",
      sourcePage: "स्रोत पृष्ठ पूर्वावलोकन",
      whatSourceSays: "मूल दस्तावेज़ क्या कहता है",
      agentChallenge: "एजेंट की चुनौती जाँच",
      counterargument: "बीमा कंपनी का सबसे मज़बूत तर्क",
      falsification: "यह निष्कर्ष कब बदलेगा",
      markReviewed: "समीक्षित चिह्नित करें",
      reviewed: "समीक्षित",
      previous: "पिछला निष्कर्ष",
      next: "अगला निष्कर्ष",
      sourceTab: "मूल PDF",
      findingTab: "निष्कर्ष व जाँच",
    },
    grievance: {
      title: "शिकायत कार्यक्षेत्र",
      subtitle: "संपादन योग्य, संतुलित और साक्ष्य-लिंक्ड स्पष्टीकरण पैक।",
      downloadPdf: "PDF पैक डाउनलोड करें",
      copyLetter: "पत्र कॉपी करें",
      saveDraft: "ड्राफ़्ट सहेजें",
      execSummary: "कार्यकारी सारांश",
      issueTable: "मुद्देवार सारांश",
      missingChecklist: "लापता दस्तावेज़ सूची",
      editableLetter: "संपादन योग्य स्पष्टीकरण / शिकायत ड्राफ़्ट",
      escalationRoutes: "आधिकारिक शिकायत मार्ग",
      noAutoSend: "CoverTrace कभी भी स्वतः शिकायत नहीं भेजता। समीक्षा कर स्वयं भेजें।",
    },
    connect: {
      title: "CoverTrace कनेक्ट",
      subtitle: "एक सत्यापित केस, हर व्यक्ति के लिए उनकी भाषा में संदेश।",
      peopleTitle: "इस केस से जुड़े लोग",
      addPerson: "व्यक्ति जोड़ें",
      generatePack: "बहुभाषी पैक तैयार करें",
      generating: "तैयार हो रहा है…",
      messagesTitle: "प्राप्तकर्ता संदेश",
      copyMessage: "संदेश कॉपी करें",
      approveDraft: "ड्राफ़्ट स्वीकृत करें",
      approved: "स्वीकृत",
      saveEdit: "संपादन सहेजें",
      factsVerified: "संरक्षित तथ्य सत्यापित",
      needsReview: "मैन्युअल समीक्षा आवश्यक",
      privacyRule: "लिंग विकल्प पूर्णतः वैकल्पिक है और कभी अनुमानित नहीं किया जाता। यह गणना या ऑडिट को प्रभावित नहीं करता।",
      noAutoSend: "कोई भी संदेश स्वतः नहीं भेजा जाता। साझा करने से पहले समीक्षा करें।",
      displayName: "नाम",
      role: "भूमिका",
      language: "पसंदीदा भाषा",
      purpose: "संवाद का उद्देश्य",
      tone: "शैली",
      genderOptional: "लिंग प्राथमिकता (वैकल्पिक)",
      honorificOptional: "संबोधन (वैकल्पिक)",
      pronounsOptional: "सर्वनाम (वैकल्पिक)",
      savePerson: "सहेजें",
    },
    disclaimer:
      "CoverTrace दस्तावेज़ विश्लेषण और शिकायत तैयारी सहायता प्रदान करता है। यह कानूनी पात्रता तय नहीं करता, दावा वसूली की गारंटी नहीं देता और विशेषज्ञ सलाह का विकल्प नहीं है।",
    statusLabels: {
      supported_mismatch: "समर्थित असंगति",
      calculation_issue: "गणना जाँच",
      needs_clarification: "स्पष्टीकरण आवश्यक",
      likely_policy_supported: "संभवतः पॉलिसी समर्थित",
      insufficient_evidence: "अपर्याप्त साक्ष्य",
      completed: "पूर्ण",
      draft: "ड्राफ़्ट",
      documents_ready: "ऑडिट हेतु तैयार",
      analyzing: "जाँच जारी",
      partial: "आंशिक",
      failed: "विफल",
      needs_review: "समीक्षा आवश्यक",
    },
  },
  mr: {
    brandTagline: "प्रत्येक कपात, तिच्या मूळ पुराव्याशी जोडलेली.",
    nav: {
      overview: "आढावा",
      cases: "केसेस",
      newCase: "नवीन केस",
      documents: "कागदपत्रे",
      audit: "ऑडिट निकाल",
      evidence: "पुरावे",
      grievance: "तक्रार पॅक",
      connect: "कनेक्ट",
      howItWorks: "हे कसे चालते",
      privacy: "गोपनीयता",
    },
    landing: {
      eyebrow: "पुराव्यावर आधारित दावा सहाय्य",
      headline: "प्रत्येक कपात समजून घ्या. पुराव्यासह स्पष्टीकरण मागा.",
      subhead:
        "तुमचा AI आरोग्य विमा दावा ऑडिट सोबती. पॉलिसी तपासा, बिलाची गणिते पडताळा, निष्कर्ष तपासा आणि इंग्रजी, हिंदी किंवा मराठीत संदेश तयार करा.",
      startCase: "नवीन केस सुरू करा",
      exploreSample: "नमुना केस पहा",
      proof1: "पान-संदर्भित पुरावे",
      proof2: "अचूक Decimal गणित",
      proof3: "मानव-तपासलेले मसुदे",
      stepsTitle: "तुमचा दावा, ३ सोप्या टप्प्यांत",
      stepBadge: "3 टप्पे",
      s1Title: "कागदपत्रे अपलोड करा",
      s1Desc: "पॉलिसी, रुग्णालय बिल, डिस्चार्ज सारांश आणि सेटलमेंट पत्र",
      s2Title: "पडताळलेले पुरावे पहा",
      s2Desc: "कलम संदर्भ, हिशोब जुळवणी आणि रेड-टीम तपासणी",
      s3Title: "स्पष्ट संवाद तयार करा",
      s3Desc: "इंग्रजी, हिंदी आणि मराठीत वेगवेगळे संदेश",
      verbsTitle: "तपासा · पडताळा · संवाद साधा",
      investigateDesc:
        "एजंट कागदपत्रे वर्गीकृत करतो, माहिती काढतो, पॉलिसी कलमे शोधतो आणि Python Decimal द्वारे बिलाचा हिशोब जुळवतो.",
      challengeDesc:
        "विमा कंपनीच्या संभाव्य युक्तिवादाचीही तपासणी करून अपुऱ्या पुराव्याचे निष्कर्ष स्पष्टीकरण गटात ठेवतो.",
      communicateDesc:
        "एकाच पडताळलेल्या माहितीवरून रुग्ण, कुटुंबीय आणि विमा अधिकाऱ्यासाठी त्यांच्या भाषेत संदेश तयार करतो.",
      langNote: "संपूर्ण इंटरफेस आणि संदेश: English · हिन्दी · मराठी",
    },
    dashboard: {
      greeting: "दावा कार्यक्षेत्र",
      subtitle: "सक्रिय केस पुढे सुरू ठेवा किंवा नवीन पुराव्यावर आधारित ऑडिट सुरू करा.",
      newCase: "नवीन केस",
      loadSample: "नमुना केस लोड करा",
      resetSample: "नमुना रीसेट करा",
      activeCases: "सक्रिय केसेस",
      docsUploaded: "अपलोड कागदपत्रे",
      findingsLogged: "नोंदवलेले निष्कर्ष",
      yourCases: "तुमच्या केसेस",
      noCases: "अद्याप कोणतीही केस नाही. नवीन केस सुरू करा किंवा नमुना केस लोड करा.",
      openCase: "केस उघडा",
      deleteCase: "केस हटवा",
      billedAmount: "एकूण बिल",
      approvedAmount: "मंजूर रक्कम",
      difference: "फरक",
      documents: "कागदपत्रे",
    },
    intake: {
      title: "दावा तपासणी सुरू करा",
      subtitle: "काय झाले ते सांगा आणि तुमच्याकडे असलेली PDF कागदपत्रे जोडा. काही कागदपत्रे नसली तरी पुढे जाऊ शकता.",
      issueType: "तुम्हाला कशाबद्दल मदत हवी आहे?",
      partial: "अंशतः मंजूर",
      partialDesc: "बिलातून काही रक्कम वजा झाली आहे.",
      rejection: "दावा नाकारला",
      rejectionDesc: "विमा कंपनीने दावा नामंजूर केला.",
      unexpected: "अनपेक्षित कपात",
      unexpectedDesc: "एखादी कपात अस्पष्ट वाटते.",
      unsure: "निश्चित नाही",
      unsureDesc: "निर्णय समजून घेण्यास मदत करा.",
      hospital: "रुग्णालय (ऐच्छिक)",
      insurer: "विमा कंपनी (ऐच्छिक)",
      claimRef: "क्लेम क्रमांक (ऐच्छिक)",
      policyholder: "पॉलिसीधारक / रुग्ण नाव (ऐच्छिक)",
      uploadTitle: "सहाय्यक PDF अपलोड करा",
      dropHint: "तुमच्या PDF फाईल्स येथे टाका किंवा निवडा (कमाल 20 MB प्रत्येक)",
      browseFiles: "फाईल्स निवडा",
      createAndContinue: "कागदपत्र तपासणीकडे जा",
      creating: "PDF प्रक्रिया सुरू आहे…",
      recommended: "शिफारस केलेली कागदपत्रे",
      privacyHint: "सर्व कागदपत्रे केवळ विश्लेषणासाठी पुरावा मानली जातात. काहीही बाहेर पाठवले जात नाही.",
    },
    documents: {
      title: "मिळालेल्या माहितीची तपासणी",
      subtitle: "ऑडिट एजंट चालवण्यापूर्वी मुख्य माहिती तपासा किंवा दुरुस्त करा.",
      runAudit: "ऑडिट एजंट चालवा",
      auditDurationDisclaimer: "ऑडिट प्रक्रियेस 1–1.5 मिनिटे लागू शकतात. कृपया धीर धरा.",
      analyzing: "9-टप्प्यांचे ऑडिट सुरू आहे…",
      saveFacts: "दुरुस्ती जतन करा",
      saved: "दुरुस्ती जतन झाली",
      extractedFacts: "मिळालेली माहिती (AI द्वारे — कृपया तपासा)",
      aiExtractedNote: "कोणतीही चुकीची नोंद थेट बदला. विश्लेषणात तुमची दुरुस्ती कायम राहील.",
      pageCount: "पाने",
      warnings: "सूचना",
      addMore: "PDF जोडा",
    },
    audit: {
      title: "तुमचा दावा ऑडिट",
      subtitle: "तुमच्या कागदपत्रांवर आधारित सेटलमेंटचा संतुलित आढावा.",
      billed: "रुग्णालय बिल",
      approved: "विमा कंपनीने मंजूर",
      differenceToExplain: "स्पष्टीकरण आवश्यक फरक",
      findingsToReview: "तपासण्यासाठी निष्कर्ष",
      agentTimeline: "एजंट कार्यप्रवाह वेळरेषा",
      findings: "पुराव्यावर आधारित निष्कर्ष",
      evidenceGaps: "गहाळ कागदपत्रे व पुरावे",
      financialChecks: "अचूक आर्थिक जुळवणी",
      openEvidence: "पुरावा पहा",
      runAgain: "पुन्हा ऑडिट करा",
      redTeamDowngraded: "रेड-टीम तपासणीनंतर स्थिती सुधारली",
      duplicateVerify: "संभाव्य दुहेरी नोंद — फक्त खात्री करा",
      viewGrievance: "तक्रार पॅक उघडा",
      openConnect: "कनेक्ट उघडा",
    },
    evidence: {
      title: "पुरावा दर्शक",
      sourcePage: "मूळ पान पूर्वावलोकन",
      whatSourceSays: "मूळ कागदपत्र काय सांगते",
      agentChallenge: "एजंटची प्रति-तपासणी",
      counterargument: "विमा कंपनीचा संभाव्य युक्तिवाद",
      falsification: "हा निष्कर्ष कधी बदलेल",
      markReviewed: "तपासले म्हणून खूण करा",
      reviewed: "तपासले",
      previous: "मागील निष्कर्ष",
      next: "पुढील निष्कर्ष",
      sourceTab: "मूळ PDF",
      findingTab: "निष्कर्ष व तपासणी",
    },
    grievance: {
      title: "तक्रार कार्यक्षेत्र",
      subtitle: "संपादन करण्यायोग्य, संतुलित आणि पुराव्यावर आधारित स्पष्टीकरण पॅक.",
      downloadPdf: "PDF पॅक डाउनलोड करा",
      copyLetter: "पत्र कॉपी करा",
      saveDraft: "मसुदा जतन करा",
      execSummary: "कार्यकारी सारांश",
      issueTable: "मुद्देनिहाय सारांश",
      missingChecklist: "गहाळ कागदपत्र यादी",
      editableLetter: "संपादन करण्यायोग्य स्पष्टीकरण / तक्रार मसुदा",
      escalationRoutes: "अधिकृत तक्रार मार्ग",
      noAutoSend: "CoverTrace आपोआप कोणतीही तक्रार पाठवत नाही. तपासून स्वतः पाठवा.",
    },
    connect: {
      title: "CoverTrace कनेक्ट",
      subtitle: "एक पडताळलेली केस, प्रत्येकासाठी त्यांच्या भाषेत संदेश.",
      peopleTitle: "या केसशी संबंधित व्यक्ती",
      addPerson: "व्यक्ती जोडा",
      generatePack: "बहुभाषिक पॅक तयार करा",
      generating: "तयार होत आहे…",
      messagesTitle: "प्राप्तकर्ता संदेश",
      copyMessage: "संदेश कॉपी करा",
      approveDraft: "मसुदा मंजूर करा",
      approved: "मंजूर",
      saveEdit: "बदल जतन करा",
      factsVerified: "संरक्षित माहिती पडताळली",
      needsReview: "तपासणी आवश्यक",
      privacyRule: "लिंग निवड पूर्णतः ऐच्छिक आहे आणि कधीही अंदाजाने ठरवली जात नाही. ती ऑडिट किंवा गणितावर परिणाम करत नाही.",
      noAutoSend: "कोणताही संदेश आपोआप पाठवला जात नाही. शेअर करण्यापूर्वी तपासून घ्या.",
      displayName: "नाव",
      role: "भूमिका",
      language: "पसंतीची भाषा",
      purpose: "संवादाचा उद्देश",
      tone: "शैली",
      genderOptional: "लिंग पसंती (ऐच्छिक)",
      honorificOptional: "आदरार्थी संबोधन (ऐच्छिक)",
      pronounsOptional: "सर्वनामे (ऐच्छिक)",
      savePerson: "जतन करा",
    },
    disclaimer:
      "CoverTrace कागदपत्रांचे विश्लेषण आणि तक्रार तयारीसाठी सहाय्य करते. हे कायदेशीर हक्क ठरवत नाही, रक्कम मिळण्याची हमी देत नाही किंवा तज्ज्ञ सल्ल्याला पर्याय नाही.",
    statusLabels: {
      supported_mismatch: "समर्थित तफावत",
      calculation_issue: "गणना तपासणी",
      needs_clarification: "स्पष्टीकरण आवश्यक",
      likely_policy_supported: "शक्यतो पॉलिसीनुसार समर्थित",
      insufficient_evidence: "अपुरा पुरावा",
      completed: "पूर्ण",
      draft: "मसुदा",
      documents_ready: "ऑडिटसाठी तयार",
      analyzing: "तपासणी सुरू",
      partial: "अंशतः",
      failed: "अयशस्वी",
      needs_review: "तपासणी आवश्यक",
    },
  },
};

interface LanguageContextValue {
  lang: LanguageCode;
  setLang: (l: LanguageCode) => void;
  t: Translations;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  t: DICTIONARY.en,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LanguageCode>("en");

  useEffect(() => {
    try {
      const saved = (localStorage.getItem("covertrace_lang") || sessionStorage.getItem("covertrace_lang")) as LanguageCode | null;
      if (saved === "en" || saved === "hi" || saved === "mr") {
        setLangState(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = (next: LanguageCode) => {
    setLangState(next);
    try {
      localStorage.setItem("covertrace_lang", next);
      sessionStorage.setItem("covertrace_lang", next);
    } catch {
      // ignore
    }
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t: DICTIONARY[lang] }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
