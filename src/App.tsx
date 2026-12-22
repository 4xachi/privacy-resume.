import React, { lazy, Suspense, useEffect, useState } from "react";
import {
  Loader2,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useAppStore } from "./lib/store";
import { NavTab, ThemeMode } from "./types";
import { DEFAULT_DESIGN_CONFIG, slugifyFilename } from "./lib/utils";
import { buildResumeTypst } from "./lib/typst/templates";
import { typstService } from "./lib/typst/typstService";
import DesktopRail from "./components/layout/DesktopRail";
import MobileNav from "./components/layout/MobileNav";
import DashboardView from "./components/dashboard/DashboardView";
import ResumeEditor from "./components/editor/ResumeEditor";
import { ToastContainer } from "./components/ToastContainer";
import SplashLoader from "./components/brand/SplashLoader";
import StarterPackReviewBanner from "./components/onboarding/StarterPackReviewBanner";

const DesignStudioPanel = lazy(() => import("./components/studio/DesignStudioPanel"));
const TypstPaperStage = lazy(() => import("./components/preview/TypstPaperStage"));
const TailorAtsView = lazy(() => import("./components/tailor/TailorAtsView"));
const CoverLetterView = lazy(() => import("./components/cover-letter/CoverLetterView"));
const ApplicationTrackerView = lazy(
  () => import("./components/tracker/ApplicationTrackerView")
);
const PrivacySettingsView = lazy(() => import("./components/privacy/PrivacySettingsView"));
const StarterPackWizard = lazy(() => import("./components/onboarding/StarterPackWizard"));
const AppGuideTour = lazy(() => import("./components/onboarding/AppGuideTour"));

function ViewFallback() {
  return (
    <div className="flex-1 flex items-center justify-center p-8 text-slate-400">
      <Loader2 className="w-5 h-5 animate-spin text-[#1F4E46] dark:text-[#4D9A89]" />
    </div>
  );
}

export default function App() {
  const {
    currentResume,
    theme,
    setTheme,
    isOffline,
    setOffline,
    isLoading,
    loadInitialData,
    flushAutosave,
    updateResumeMeta,
    undo,
    redo,
    addToast,
    starterPackReviewId,
    dismissStarterPackReview,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    const saved = localStorage.getItem("active_nav_tab") as NavTab | null;
    return saved || "dashboard";
  });
  const [studioSideTab, setStudioSideTab] = useState<"content" | "design">("content");
  const [mobileStudioPane, setMobileStudioPane] = useState<"edit" | "preview" | "design">("edit");
  const [mobileDesignOpen, setMobileDesignOpen] = useState(false);
  const [editorCollapsed, setEditorCollapsed] = useState(false);
  const [starterWizardOpen, setStarterWizardOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [splashMinDone, setSplashMinDone] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 1024px)").matches : true
  );

  useEffect(() => {
    const t = setTimeout(() => setSplashMinDone(true), 300);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const handleSelectTab = (tab: NavTab) => {
    setActiveTab(tab);
    localStorage.setItem("active_nav_tab", tab);
  };

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Network status + reliable autosave flush on unload/tab hide
  useEffect(() => {
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    const onBeforeUnload = () => {
      flushAutosave();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushAutosave();
      }
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [flushAutosave, setOffline]);

  // Global Undo / Redo keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        const target = e.target as HTMLElement | null;
        if (target && ["INPUT", "TEXTAREA"].includes(target.tagName)) return;
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo]);

  const cycleTheme = () => {
    const order: ThemeMode[] = ["light", "dark", "system"];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(next);
  };

  const handleMobileDownloadPdf = async () => {
    if (!currentResume) return;
    setIsExportingPdf(true);
    try {
      await flushAutosave();
      const latest = useAppStore.getState().currentResume || currentResume;
      const photo = latest.resumeData.personalInfo.photo;
      const typ = buildResumeTypst(
        latest.resumeData,
        latest.template,
        latest.design || DEFAULT_DESIGN_CONFIG,
        Boolean(photo)
      );
      await typstService.exportPdfDirect(
        typ,
        `${slugifyFilename(latest.name)}.pdf`,
        photo
      );
      addToast("PDF downloaded directly (ATS vector format).", "success");
    } catch (err: any) {
      addToast(err?.message || "PDF export failed.", "error");
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="h-dvh w-screen overflow-hidden flex bg-[var(--canvas-bg)] text-[var(--ink)]">
      <SplashLoader show={isLoading || !splashMinDone} />
      {/* Hidden SVG Refraction Filter for Tier-1 Chromium Liquid Glass */}
      <svg className="hidden" aria-hidden="true">
        <defs>
          <filter id="liquid-glass-refract" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.015"
              numOctaves="2"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="6"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      {/* Desktop Liquid Glass Rail */}
      <DesktopRail
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        theme={theme}
        onCycleTheme={cycleTheme}
        isOffline={isOffline}
        hasActiveResume={Boolean(currentResume)}
        onStartTour={() => setTourOpen(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 h-full overflow-hidden flex flex-col">
        {isLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
            <p className="text-xs font-semibold text-slate-500">
              Loading your local encrypted workspace...
            </p>
          </div>
        ) : (
          <>
            {activeTab === "dashboard" && (
              <DashboardView
                onOpenStudio={() => handleSelectTab("studio")}
                onOpenTailor={() => handleSelectTab("tailor")}
                onOpenStarterPack={() => setStarterWizardOpen(true)}
                onStartTour={() => setTourOpen(true)}
              />
            )}

            {activeTab === "studio" && currentResume && (
              <div className="flex-1 h-full flex flex-col lg:flex-row overflow-hidden">
                {/* Left Editor / Design Pane (Desktop) or Mobile Edit Pane */}
                {!editorCollapsed && (
                  <section
                    className={`${
                      mobileStudioPane === "edit" ? "flex" : "hidden lg:flex"
                    } flex-col w-full lg:w-[460px] xl:w-[500px] shrink-0 h-full border-r border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-950/60 overflow-hidden`}
                  >
                    {/* Studio Sub-Header */}
                    <div className="px-4 py-3 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
                      <div className="min-w-0 flex-1">
                        <input
                          value={currentResume.name}
                          onChange={(e) =>
                            updateResumeMeta(e.target.value, currentResume.template)
                          }
                          aria-label="Resume name"
                          className="w-full bg-transparent font-extrabold text-sm text-slate-900 dark:text-white truncate focus:outline-none focus:ring-1 focus:ring-blue-500 rounded px-1 -ml-1"
                        />
                      </div>

                      {/* Content vs Design Toggle */}
                      <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
                        <button
                          onClick={() => setStudioSideTab("content")}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            studioSideTab === "content"
                              ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs"
                              : "text-slate-500"
                          }`}
                        >
                          Content
                        </button>
                        <button
                          onClick={() => setStudioSideTab("design")}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                            studioSideTab === "design"
                              ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs"
                              : "text-slate-500"
                          }`}
                        >
                          <Palette className="w-3.5 h-3.5" />
                          Design
                        </button>
                      </div>

                      <button
                        onClick={() => setEditorCollapsed(true)}
                        title="Collapse editor pane"
                        aria-label="Collapse editor"
                        className="hidden lg:flex w-8 h-8 rounded-xl items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <PanelLeftClose className="w-4 h-4" />
                      </button>
                    </div>

                    {studioSideTab === "content" ? (
                      <div className="flex-1 overflow-hidden flex flex-col">
                        {starterPackReviewId === currentResume.id && (
                          <StarterPackReviewBanner onDismiss={dismissStarterPackReview} />
                        )}
                        <div className="flex-1 overflow-hidden">
                          <ResumeEditor />
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1 overflow-y-auto p-4 sm:p-5 pb-28 lg:pb-8">
                        <Suspense fallback={<ViewFallback />}>
                          <DesignStudioPanel resume={currentResume} />
                        </Suspense>
                      </div>
                    )}
                  </section>
                )}

                {/* Right Live Typst Paper Stage */}
                <section
                  className={`${
                    mobileStudioPane === "preview" || mobileStudioPane === "design"
                      ? "flex"
                      : "hidden lg:flex"
                  } relative flex-1 h-full overflow-hidden`}
                >
                  {editorCollapsed && (
                    <button
                      onClick={() => setEditorCollapsed(false)}
                      title="Show editor"
                      aria-label="Show editor"
                      className="hidden lg:flex absolute top-4 left-4 z-30 px-3 py-2 rounded-full liquid-glass-pill text-xs font-bold items-center gap-1.5 cursor-pointer"
                    >
                      <PanelLeftOpen className="w-4 h-4" /> Editor
                    </button>
                  )}

                  <Suspense fallback={<ViewFallback />}>
                    <TypstPaperStage
                      resume={currentResume}
                      design={currentResume.design || DEFAULT_DESIGN_CONFIG}
                      onOpenDesign={() => setMobileDesignOpen(true)}
                      paused={mobileStudioPane === "edit" && !isDesktop}
                    />
                  </Suspense>
                </section>

                {/* Mobile Design Studio Bottom Sheet */}
                {mobileDesignOpen && (
                  <div
                    className="lg:hidden fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px] flex items-end"
                    onClick={() => setMobileDesignOpen(false)}
                  >
                    <div
                      className="w-full max-h-[82vh] rounded-t-3xl liquid-glass-sheet flex flex-col overflow-hidden"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200/70 dark:border-white/10">
                        <span className="text-sm font-bold flex items-center gap-2">
                          <SlidersHorizontal className="w-4 h-4 text-blue-600" />
                          Design Studio
                        </span>
                        <button
                          onClick={() => setMobileDesignOpen(false)}
                          className="w-9 h-9 rounded-full flex items-center justify-center bg-slate-900/5 dark:bg-white/10"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex-1 overflow-y-auto p-5 pb-10">
                        <Suspense fallback={<ViewFallback />}>
                          <DesignStudioPanel resume={currentResume} />
                        </Suspense>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <Suspense fallback={<ViewFallback />}>
              {activeTab === "tailor" && <TailorAtsView />}
              {activeTab === "cover-letter" && <CoverLetterView />}
              {activeTab === "tracker" && <ApplicationTrackerView />}
              {activeTab === "privacy" && <PrivacySettingsView />}
            </Suspense>
          </>
        )}
      </main>

      {/* Mobile Liquid Glass Bottom Bar */}
      <MobileNav
        activeTab={activeTab}
        studioPane={mobileStudioPane}
        onSelectTab={handleSelectTab}
        onSelectStudioPane={setMobileStudioPane}
        hasActiveResume={Boolean(currentResume)}
        theme={theme}
        onCycleTheme={cycleTheme}
        onDownloadPdf={handleMobileDownloadPdf}
        isExportingPdf={isExportingPdf}
        onStartTour={() => setTourOpen(true)}
      />

      {starterWizardOpen && (
        <Suspense fallback={null}>
          <StarterPackWizard
            open={starterWizardOpen}
            onClose={() => setStarterWizardOpen(false)}
            onComplete={() => {
              setStarterWizardOpen(false);
              handleSelectTab("studio");
            }}
          />
        </Suspense>
      )}

      {tourOpen && (
        <Suspense fallback={null}>
          <AppGuideTour open={tourOpen} onClose={() => setTourOpen(false)} />
        </Suspense>
      )}

      <ToastContainer />
    </div>
  );
}
