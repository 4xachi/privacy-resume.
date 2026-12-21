import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  Download,
  FileCode2,
  FileText,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { DesignConfig, Resume } from "../../types";
import { buildResumeTypst } from "../../lib/typst/templates";
import { typstService } from "../../lib/typst/typstService";
import { slugifyFilename } from "../../lib/utils";
import { useAppStore } from "../../lib/store";

interface TypstPaperStageProps {
  resume: Resume;
  design: DesignConfig;
  onOpenDesign?: () => void;
  paused?: boolean;
}

export default function TypstPaperStage({
  resume,
  design,
  onOpenDesign,
  paused = false,
}: TypstPaperStageProps) {
  const flushAutosave = useAppStore((s) => s.flushAutosave);
  const addToast = useAppStore((s) => s.addToast);
  const [svgMarkup, setSvgMarkup] = useState<string>("");
  const [isCompiling, setIsCompiling] = useState<boolean>(true);
  const [compileError, setCompileError] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);

  const photoDataUrl = resume.resumeData.personalInfo.photo;
  const typSource = useMemo(() => {
    if (paused) return "";
    return buildResumeTypst(
      resume.resumeData,
      resume.template,
      design,
      Boolean(photoDataUrl)
    );
  }, [paused, resume.resumeData, resume.template, design, photoDataUrl]);

  useEffect(() => {
    if (paused || !typSource) return;
    let cancelled = false;
    setIsCompiling(true);
    const delay =
      typeof navigator !== "undefined" &&
      navigator.hardwareConcurrency &&
      navigator.hardwareConcurrency <= 4
        ? 300
        : 160;
    const timer = setTimeout(async () => {
      try {
        const svg = await typstService.compileToSvg(typSource, photoDataUrl);
        if (!cancelled && svg !== null) {
          setSvgMarkup(svg);
          setCompileError(null);
          setIsCompiling(false);
        }
      } catch (err: any) {
        if (!cancelled) {
          setCompileError(err?.message || "Failed to compile resume preview.");
          setIsCompiling(false);
        }
      }
    }, delay);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [paused, typSource, photoDataUrl]);

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    setExportMenuOpen(false);
    try {
      await flushAutosave();
      const latest = useAppStore.getState().currentResume || resume;
      const latestPhoto = latest.resumeData.personalInfo.photo;
      const latestSource = buildResumeTypst(
        latest.resumeData,
        latest.template,
        latest.design || design,
        Boolean(latestPhoto)
      );
      await typstService.exportPdfDirect(
        latestSource,
        `${slugifyFilename(latest.name)}.pdf`,
        latestPhoto
      );
      addToast("PDF downloaded directly (ATS vector format).", "success");
    } catch (err: any) {
      addToast(`PDF export failed: ${err?.message || err}`, "error");
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadPng = async () => {
    setExportMenuOpen(false);
    try {
      await flushAutosave();
      const latest = useAppStore.getState().currentResume || resume;
      const latestPhoto = latest.resumeData.personalInfo.photo;
      const latestSource = buildResumeTypst(
        latest.resumeData,
        latest.template,
        latest.design || design,
        Boolean(latestPhoto)
      );
      await typstService.exportPngFromPdf(
        latestSource,
        `${slugifyFilename(latest.name)}.png`,
        latestPhoto,
        2.5
      );
      addToast("High-DPI PNG downloaded.", "success");
    } catch (err: any) {
      addToast(`PNG export failed: ${err?.message || err}`, "error");
    }
  };

  const handleDownloadDocx = async () => {
    setExportMenuOpen(false);
    try {
      await flushAutosave();
      const latest = useAppStore.getState().currentResume || resume;
      const { exportResumeToDocx } = await import("../../lib/docxGenerator");
      await exportResumeToDocx(
        latest.resumeData,
        slugifyFilename(latest.name),
        latest.template,
        latest.design || design
      );
      addToast("Word (.docx) downloaded.", "success");
    } catch (err: any) {
      addToast(`DOCX export failed: ${err?.message || err}`, "error");
    }
  };

  const handleDownloadJson = () => {
    setExportMenuOpen(false);
    const blob = new Blob([JSON.stringify(resume, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slugifyFilename(resume.name)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    addToast("Resume JSON exported.", "info");
  };

  // Pinch-to-zoom support for mobile touch
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDistRef.current = Math.hypot(dx, dy);
      pinchStartZoomRef.current = zoom;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / pinchStartDistRef.current;
      const next = Math.min(1.8, Math.max(0.6, pinchStartZoomRef.current * ratio));
      setZoom(Number(next.toFixed(2)));
    }
  };

  const handleTouchEnd = () => {
    pinchStartDistRef.current = null;
  };

  return (
    <div className="relative flex-1 h-full flex flex-col studio-dot-grid overflow-hidden">
      {/* Scrollable Paper Viewport */}
      <div
        className="flex-1 overflow-auto p-3 sm:p-6 md:p-8 pb-28 lg:pb-24 flex justify-center items-start"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {compileError ? (
          <div className="max-w-md w-full bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-2xl p-5 text-sm text-red-700 dark:text-red-300">
            <p className="font-bold mb-1">Preview Compilation Error</p>
            <p className="text-xs font-mono break-words">{compileError}</p>
          </div>
        ) : (
          <div
            style={{
              width: `${Math.round(zoom * 100)}%`,
              maxWidth: zoom === 1 ? "790px" : `${Math.round(790 * zoom)}px`,
            }}
            className="transition-[width] duration-150 ease-out"
          >
            <div className="bg-white rounded-lg shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)] ring-1 ring-slate-900/8 overflow-hidden relative">
              {isCompiling && (
                <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/80 text-white text-[11px] font-medium">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Typesetting
                </div>
              )}
              {svgMarkup ? (
                <div
                  className="typst-svg-page w-full"
                  dangerouslySetInnerHTML={{ __html: svgMarkup }}
                />
              ) : (
                <div className="aspect-[8.5/11] w-full flex flex-col items-center justify-center text-slate-400 gap-2 p-8">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                  <span className="text-xs font-medium">
                    Initializing local Typst WASM engine...
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Floating Bottom Liquid Glass Pill */}
      <div className="pointer-events-none fixed lg:absolute bottom-22 lg:bottom-5 left-0 right-0 flex justify-center px-3 z-30">
        <div className="pointer-events-auto relative max-w-full flex items-center gap-1 sm:gap-2 px-2 sm:px-2.5 py-1.5 rounded-full liquid-glass-pill liquid-glass-refract">
          {/* Zoom Controls */}
          <button
            onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <button
            onClick={() => setZoom(1)}
            title="Reset zoom to Fit"
            className="px-1.5 sm:px-2 py-1 rounded-full text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-900/8 dark:hover:bg-white/10 tabular-nums cursor-pointer shrink-0"
          >
            {Math.round(zoom * 100)}%
          </button>

          <button
            onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          {onOpenDesign && (
            <button
              onClick={onOpenDesign}
              className="lg:hidden px-2.5 h-8 rounded-full text-[11px] font-semibold bg-slate-900/8 dark:bg-white/10 text-slate-800 dark:text-slate-100 flex items-center gap-1 shrink-0"
            >
              <Maximize2 className="w-3 h-3" />
              Design
            </button>
          )}

          <div className="w-px h-5 bg-slate-900/15 dark:bg-white/15 mx-0.5 shrink-0" />

          {/* 1-Click Direct Vector PDF Download */}
          <button
            onClick={handleDownloadPdf}
            disabled={isExportingPdf}
            data-testid="download-pdf-btn"
            className="h-8 sm:h-9 px-3 sm:px-4 rounded-full bg-[#1F4E46] hover:bg-[#183F38] dark:bg-[#4D9A89] dark:hover:bg-[#3E8475] dark:text-[#111110] text-white text-[11px] sm:text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-60 shrink-0 whitespace-nowrap"
          >
            {isExportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span className="sm:hidden">PDF</span>
            <span className="hidden sm:inline">Download PDF</span>
          </button>

          {/* Secondary Export Menu */}
          <div className="relative shrink-0">
            <button
              onClick={() => setExportMenuOpen((v) => !v)}
              aria-label="More export formats"
              aria-expanded={exportMenuOpen}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" />
            </button>

            {exportMenuOpen && (
              <div className="absolute bottom-12 right-0 w-48 rounded-2xl liquid-glass p-1.5 space-y-0.5 z-40">
                <button
                  onClick={handleDownloadDocx}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-blue-600" />
                  Export Word (.docx)
                </button>
                <button
                  onClick={handleDownloadPng}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4 text-emerald-600" />
                  Export 3x PNG
                </button>
                <button
                  onClick={handleDownloadJson}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer"
                >
                  <FileCode2 className="w-4 h-4 text-amber-600" />
                  Export JSON Backup
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
