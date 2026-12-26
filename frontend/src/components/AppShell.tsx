"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FolderPlus,
  FileText,
  ShieldCheck,
  SearchCheck,
  Scale,
  Languages,
  ArrowLeft,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { TalkToCoverTrace } from "./TalkToCoverTrace";

interface AppShellProps {
  caseId?: string;
  caseTitle?: string;
  children: React.ReactNode;
}

export function AppShell({ caseId, caseTitle, children }: AppShellProps) {
  const pathname = usePathname();
  const { t } = useLanguage();

  const globalItems = [
    { href: "/workspace", label: t.nav.overview, icon: LayoutDashboard },
    { href: "/workspace/new", label: t.nav.newCase, icon: FolderPlus },
  ];

  const caseItems = caseId
    ? [
        { href: `/workspace/${caseId}/documents`, label: t.nav.documents, icon: FileText },
        { href: `/workspace/${caseId}/audit`, label: t.nav.audit, icon: ShieldCheck },
        { href: `/workspace/${caseId}/evidence`, label: t.nav.evidence, icon: SearchCheck },
        { href: `/workspace/${caseId}/grievance`, label: t.nav.grievance, icon: Scale },
        { href: `/workspace/${caseId}/connect`, label: t.nav.connect, icon: Languages },
      ]
    : [];

  const mobileItems = caseId
    ? [
        { href: "/workspace", label: t.nav.cases, icon: LayoutDashboard },
        { href: `/workspace/${caseId}/audit`, label: t.nav.audit, icon: ShieldCheck },
        { href: `/workspace/${caseId}/evidence`, label: t.nav.evidence, icon: SearchCheck },
        { href: `/workspace/${caseId}/connect`, label: t.nav.connect, icon: Languages },
      ]
    : globalItems;

  return (
    <div className="flex min-h-screen bg-[#F5F8F8] text-[#142C3D]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[#DCE5E7] bg-white md:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-[#DCE5E7] px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#087F75] text-xs font-extrabold tracking-tight text-white">
              CT
            </span>
            <span className="text-sm font-extrabold tracking-tight text-[#142C3D]">
              CoverTrace <span className="text-[#087F75]">AI</span>
            </span>
          </Link>
        </div>

        <nav className="flex-1 space-y-6 p-4" aria-label="Workspace navigation">
          <div>
            <p className="mb-2 px-2.5 text-[11px] font-bold uppercase tracking-wider text-[#526670]">
              Workspace
            </p>
            <div className="space-y-1">
              {globalItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex min-h-[40px] items-center gap-2.5 rounded-lg px-3 text-sm font-semibold transition-colors ${
                      active
                        ? "bg-[#EAF5F2] text-[#087F75]"
                        : "text-[#142C3D] hover:bg-[#F5F8F8]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          {caseId && (
            <div>
              <p className="mb-2 px-2.5 text-[11px] font-bold uppercase tracking-wider text-[#526670]">
                {caseId}
              </p>
              <div className="space-y-1">
                {caseItems.map((item) => {
                  const Icon = item.icon;
                  const active = pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex min-h-[40px] items-center gap-2.5 rounded-lg px-3 text-sm font-semibold transition-colors ${
                        active
                          ? "bg-[#EAF5F2] text-[#087F75]"
                          : "text-[#142C3D] hover:bg-[#F5F8F8]"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </nav>

        <div className="border-t border-[#DCE5E7] p-4">
          <p className="text-[11px] leading-relaxed text-[#526670]">
            {t.disclaimer}
          </p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#DCE5E7] bg-white/95 px-4 backdrop-blur md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href={caseId ? "/workspace" : "/"}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE5E7] bg-white text-[#142C3D] hover:bg-[#F5F8F8] md:hidden"
              aria-label="Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              {caseId ? (
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#EAF5F2] px-2 py-0.5 text-xs font-bold text-[#087F75]">
                    {caseId}
                  </span>
                  {caseTitle && (
                    <span className="truncate text-sm font-semibold text-[#142C3D]">
                      {caseTitle}
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-sm font-bold text-[#142C3D]">
                  CoverTrace <span className="text-[#087F75]">AI</span>
                </span>
              )}
            </div>
          </div>
          <LanguageSwitcher />
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-12">
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-[#DCE5E7] bg-white px-2 py-1.5 md:hidden"
          aria-label="Mobile navigation"
        >
          {mobileItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/workspace"
                ? pathname === "/workspace"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-[44px] min-w-[60px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[11px] font-semibold ${
                  active ? "text-[#087F75]" : "text-[#526670]"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="max-w-[72px] truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
      <TalkToCoverTrace caseId={caseId} />
    </div>
  );
}
