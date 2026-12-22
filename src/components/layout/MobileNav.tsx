import React, { useState } from "react";
import {
  Briefcase,
  Download,
  Eye,
  FileEdit,
  FileText,
  FolderKanban,
  HelpCircle,
  Menu,
  Moon,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Monitor,
  X,
} from "lucide-react";
import { NavTab, ThemeMode } from "../../types";

interface MobileNavProps {
  activeTab: NavTab;
  studioPane: "edit" | "preview" | "design";
  onSelectTab: (tab: NavTab) => void;
  onSelectStudioPane: (pane: "edit" | "preview" | "design") => void;
  hasActiveResume: boolean;
  theme: ThemeMode;
  onCycleTheme: () => void;
  onDownloadPdf: () => void;
  isExportingPdf: boolean;
  onStartTour: () => void;
}

export default function MobileNav({
  activeTab,
  studioPane,
  onSelectTab,
  onSelectStudioPane,
  hasActiveResume,
  theme,
  onCycleTheme,
  onDownloadPdf,
  isExportingPdf,
  onStartTour,
}: MobileNavProps) {
  const [sheetOpen, setSheetOpen] = useState(false);

  const ThemeIcon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  const themeLabel = theme === "dark" ? "Dark Mode" : theme === "light" ? "Light Mode" : "System Theme";

  const isEditActive = activeTab === "studio" && studioPane === "edit";
  const isPreviewActive = activeTab === "studio" && (studioPane === "preview" || studioPane === "design");

  const handleOpenDrawerTab = (tab: NavTab) => {
    onSelectTab(tab);
    setSheetOpen(false);
  };

  return (
    <>
      {sheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px] flex items-end"
          onClick={() => setSheetOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl liquid-glass-sheet p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                Career Studio & Tools
              </span>
              <button
                onClick={() => setSheetOpen(false)}
                aria-label="Close menu"
                className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-900/5 dark:bg-white/10 text-slate-700 dark:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                disabled={!hasActiveResume}
                onClick={() => handleOpenDrawerTab("tailor")}
                className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-white/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-white/10 text-left min-h-[52px] disabled:opacity-40"
              >
                <SlidersHorizontal className="w-5 h-5 text-[#1F4E46] dark:text-[#4D9A89] shrink-0" />
                <div>
                  <div className="text-xs font-bold text-stone-900 dark:text-white">Tailor &amp; ATS</div>
                  <div className="text-[11px] text-stone-500 dark:text-stone-400">Keyword match</div>
                </div>
              </button>

              <button
                disabled={!hasActiveResume}
                onClick={() => handleOpenDrawerTab("cover-letter")}
                className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-white/85 dark:bg-stone-800/80 border border-stone-200/80 dark:border-white/10 text-left min-h-[52px] disabled:opacity-40"
              >
                <FileText className="w-5 h-5 text-[#1F4E46] dark:text-[#4D9A89] shrink-0" />
                <div>
                  <div className="text-xs font-bold text-stone-900 dark:text-white">Cover letter</div>
                  <div className="text-[11px] text-stone-500 dark:text-stone-400">Matching PDF</div>
                </div>
              </button>

              <button
                onClick={() => handleOpenDrawerTab("tracker")}
                className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-white/85 dark:bg-stone-800/80 border border-stone-200/80 dark:border-white/10 text-left min-h-[52px]"
              >
                <Briefcase className="w-5 h-5 text-[#9A5B3C] dark:text-[#D4956A] shrink-0" />
                <div>
                  <div className="text-xs font-bold text-stone-900 dark:text-white">Job tracker</div>
                  <div className="text-[11px] text-stone-500 dark:text-stone-400">Applications</div>
                </div>
              </button>

              <button
                onClick={() => handleOpenDrawerTab("privacy")}
                className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-white/85 dark:bg-stone-800/80 border border-stone-200/80 dark:border-white/10 text-left min-h-[52px]"
              >
                <ShieldCheck className="w-5 h-5 text-[#1F4E46] dark:text-[#4D9A89] shrink-0" />
                <div>
                  <div className="text-xs font-bold text-stone-900 dark:text-white">Privacy</div>
                  <div className="text-[11px] text-stone-500 dark:text-stone-400">Keys &amp; backup</div>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                onClick={() => {
                  setSheetOpen(false);
                  onStartTour();
                }}
                className="flex items-center justify-center gap-1.5 py-3 px-3.5 rounded-2xl bg-slate-900/5 dark:bg-white/10 text-xs font-semibold text-slate-800 dark:text-slate-200 min-h-[46px]"
              >
                <HelpCircle className="w-4 h-4" />
                Guide
              </button>

              <button
                onClick={onCycleTheme}
                className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-slate-900/5 dark:bg-white/10 text-xs font-semibold text-slate-800 dark:text-slate-200 min-h-[46px]"
              >
                <ThemeIcon className="w-4 h-4" />
                {themeLabel}
              </button>

              {hasActiveResume && (
                <button
                  disabled={isExportingPdf}
                  onClick={() => {
                    setSheetOpen(false);
                    onDownloadPdf();
                  }}
                  className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#1F4E46] dark:bg-[#4D9A89] dark:text-[#111110] text-white text-xs font-bold shadow-sm min-h-[46px] disabled:opacity-60"
                >
                  <Download className="w-4 h-4" />
                  {isExportingPdf ? "Compiling..." : "Download PDF"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-3 left-3 right-3 z-40 rounded-3xl liquid-glass-pill liquid-glass-refract px-2 py-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-4 gap-1">
          <button
            onClick={() => onSelectTab("dashboard")}
            className={`flex flex-col items-center justify-center min-h-[46px] rounded-2xl text-[11px] font-semibold transition-colors ${
              activeTab === "dashboard"
                ? "bg-[#1F4E46] text-white dark:bg-[#4D9A89] dark:text-[#111110]"
                : "text-stone-600 dark:text-stone-300"
            }`}
          >
            <FolderKanban className="w-4 h-4 mb-0.5" />
            Resumes
          </button>

          <button
            disabled={!hasActiveResume}
            onClick={() => {
              onSelectTab("studio");
              onSelectStudioPane("edit");
            }}
            className={`flex flex-col items-center justify-center min-h-[46px] rounded-2xl text-[11px] font-semibold transition-colors disabled:opacity-35 ${
              isEditActive
                ? "bg-[#1F4E46] text-white dark:bg-[#4D9A89] dark:text-[#111110]"
                : "text-stone-600 dark:text-stone-300"
            }`}
          >
            <FileEdit className="w-4 h-4 mb-0.5" />
            Edit
          </button>

          <button
            disabled={!hasActiveResume}
            onClick={() => {
              onSelectTab("studio");
              onSelectStudioPane("preview");
            }}
            className={`flex flex-col items-center justify-center min-h-[46px] rounded-2xl text-[11px] font-semibold transition-colors disabled:opacity-35 ${
              isPreviewActive
                ? "bg-[#1F4E46] text-white dark:bg-[#4D9A89] dark:text-[#111110]"
                : "text-stone-600 dark:text-stone-300"
            }`}
          >
            <Eye className="w-4 h-4 mb-0.5" />
            Preview
          </button>

          <button
            onClick={() => setSheetOpen(true)}
            className={`flex flex-col items-center justify-center min-h-[46px] rounded-2xl text-[11px] font-semibold transition-colors ${
              ["tailor", "cover-letter", "tracker", "privacy"].includes(activeTab)
                ? "bg-[#1F4E46] text-white dark:bg-[#4D9A89] dark:text-[#111110]"
                : "text-stone-600 dark:text-stone-300"
            }`}
          >
            <Menu className="w-4 h-4 mb-0.5" />
            Tools
          </button>
        </div>
      </nav>
    </>
  );
}
