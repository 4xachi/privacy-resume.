import React from "react";
import {
  Briefcase,
  FileEdit,
  FileText,
  FolderKanban,
  HelpCircle,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Monitor,
  WifiOff,
  Lock,
} from "lucide-react";
import { NavTab, ThemeMode } from "../../types";
import PrivacyCvLogo from "../brand/PrivacyCvLogo";

interface DesktopRailProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  theme: ThemeMode;
  onCycleTheme: () => void;
  isOffline: boolean;
  hasActiveResume: boolean;
  onStartTour: () => void;
}

const TOUR_ANCHORS: Partial<Record<NavTab, string>> = {
  dashboard: "--tour-dashboard",
  studio: "--tour-studio",
  tailor: "--tour-tailor",
  privacy: "--tour-privacy",
};

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<any>; requiresResume?: boolean }[] = [
  { id: "dashboard", label: "Resumes", icon: FolderKanban },
  { id: "studio", label: "Studio", icon: FileEdit, requiresResume: true },
  { id: "tailor", label: "Tailor & ATS", icon: Sparkles, requiresResume: true },
  { id: "cover-letter", label: "Cover Letter", icon: FileText, requiresResume: true },
  { id: "tracker", label: "Tracker", icon: Briefcase },
  { id: "privacy", label: "Privacy & Keys", icon: ShieldCheck },
];

export default function DesktopRail({
  activeTab,
  onSelectTab,
  theme,
  onCycleTheme,
  isOffline,
  hasActiveResume,
  onStartTour,
}: DesktopRailProps) {
  const ThemeIcon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  const themeLabel = theme === "dark" ? "Dark" : theme === "light" ? "Light" : "Auto";

  return (
    <aside
      aria-label="Primary navigation"
      className="hidden lg:flex flex-col items-center justify-between w-[76px] shrink-0 py-4 px-2 my-3 ml-3 rounded-3xl liquid-glass select-none z-30"
    >
      <div className="flex flex-col items-center gap-4 w-full">
        <button
          onClick={() => onSelectTab("dashboard")}
          title="Privacy CV — Home"
          className="w-11 h-11 rounded-2xl flex items-center justify-center bg-white/90 dark:bg-slate-900/90 text-[#082F5E] dark:text-white shadow-sm ring-1 ring-slate-900/10 dark:ring-white/15 cursor-pointer transition-transform active:scale-95"
        >
          <PrivacyCvLogo className="w-7 h-7" />
        </button>

        <nav className="flex flex-col items-center gap-1.5 w-full mt-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const disabled = item.requiresResume && !hasActiveResume;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                disabled={disabled}
                onClick={() => onSelectTab(item.id)}
                title={item.label}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                style={
                  TOUR_ANCHORS[item.id]
                    ? ({ anchorName: TOUR_ANCHORS[item.id] } as React.CSSProperties)
                    : undefined
                }
                className={`group flex flex-col items-center justify-center w-full py-2.5 px-1 rounded-2xl text-[10px] font-semibold transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                  active
                    ? "bg-[#1F4E46] text-white dark:bg-[#4D9A89] dark:text-[#111110] shadow-md"
                    : "text-stone-600 dark:text-stone-300 hover:bg-stone-900/5 dark:hover:bg-white/10"
                }`}
              >
                <Icon className="w-5 h-5 mb-1 transition-transform group-hover:scale-105" />
                <span className="truncate max-w-[64px] leading-tight">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="flex flex-col items-center gap-2 w-full">
        {isOffline ? (
          <div
            title="Offline — local IndexedDB active"
            className="w-10 h-10 rounded-2xl flex items-center justify-center bg-amber-500/15 text-amber-600 dark:text-amber-400"
          >
            <WifiOff className="w-4 h-4" />
          </div>
        ) : (
          <div
            title="100% Local Storage — Zero Server"
            className="w-10 h-10 rounded-2xl flex items-center justify-center bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
          >
            <Lock className="w-4 h-4" />
          </div>
        )}

        <button
          onClick={onStartTour}
          title="Quick Website Guide"
          aria-label="Open quick website guide"
          className="flex flex-col items-center justify-center w-full py-2 rounded-2xl text-[10px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 cursor-pointer transition-colors"
        >
          <HelpCircle className="w-4 h-4 mb-0.5" />
          <span>Guide</span>
        </button>

        <button
          onClick={onCycleTheme}
          title={`Theme: ${themeLabel} (click to switch)`}
          aria-label={`Switch theme, current: ${themeLabel}`}
          className="flex flex-col items-center justify-center w-full py-2 rounded-2xl text-[10px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 cursor-pointer transition-colors"
        >
          <ThemeIcon className="w-4 h-4 mb-0.5" />
          <span>{themeLabel}</span>
        </button>
      </div>
    </aside>
  );
}
