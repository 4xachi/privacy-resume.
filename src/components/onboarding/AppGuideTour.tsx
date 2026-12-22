import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, Compass, X } from "lucide-react";

interface AppGuideTourProps {
  open: boolean;
  onClose: () => void;
}

const TOUR_STEPS = [
  {
    title: "1. Your Resume Hub",
    body: "Keep one Master Resume here, create job-tailored variants in a click, or start fresh with the 5-step Starter Pack Q&A anytime.",
    anchorName: "--tour-dashboard",
  },
  {
    title: "2. Studio Editor & Live Preview",
    body: "Edit content and design side-by-side. Every change updates your print-ready vector resume preview immediately in your browser.",
    anchorName: "--tour-studio",
  },
  {
    title: "3. Tailor & ATS Match",
    body: "Paste a job description to see missing keywords and tighten your resume before applying — without leaving your device.",
    anchorName: "--tour-tailor",
  },
  {
    title: "4. Private Storage & Export",
    body: "All resumes live locally in your browser's IndexedDB. Export clean PDF/DOCX files or JSON backups from here anytime.",
    anchorName: "--tour-privacy",
  },
];

export default function AppGuideTour({ open, onClose }: AppGuideTourProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const nextBtnRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const prefersReducedMotion = useReducedMotion();

  const current = TOUR_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  useEffect(() => {
    const el = popoverRef.current;
    if (!el) return;

    if (open) {
      openerRef.current = document.activeElement as HTMLElement | null;
      setStepIndex(0);
      if (typeof el.showPopover === "function") {
        try {
          if (!el.matches(":popover-open")) el.showPopover();
        } catch {
          el.classList.add(":popover-open");
        }
      } else {
        el.classList.add(":popover-open");
      }
      requestAnimationFrame(() => nextBtnRef.current?.focus());
    } else {
      if (typeof el.hidePopover === "function") {
        try {
          if (el.matches(":popover-open")) el.hidePopover();
        } catch {
          el.classList.remove(":popover-open");
        }
      } else {
        el.classList.remove(":popover-open");
      }
      openerRef.current?.focus?.();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <div
      ref={popoverRef}
      id="app-guide-tour"
      role="dialog"
      aria-modal="false"
      aria-labelledby="app-guide-title"
      style={{ positionAnchor: current.anchorName } as React.CSSProperties}
      className="app-guide-popover has-anchor w-[min(92vw,348px)] rounded-3xl border border-stone-200/90 dark:border-white/15 bg-[var(--surface)]/95 backdrop-blur-md text-stone-900 dark:text-stone-100 shadow-2xl p-4 z-50"
      {...({ popover: "manual" } as Record<string, string>)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#9A5B3C] dark:text-[#D4956A]">
          <Compass className="w-3.5 h-3.5" />
          <span>
            Quick Tour ({stepIndex + 1}/{TOUR_STEPS.length})
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close website guide"
          className="tactile-btn p-1 rounded-full text-stone-500 hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Transitions.dev-style crossfading step content */}
      <div className="min-h-[82px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={stepIndex}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: prefersReducedMotion ? 0.1 : 0.18, ease: "easeOut" }}
          >
            <h2 id="app-guide-title" className="mt-2 text-sm font-extrabold tracking-tight">
              {current.title}
            </h2>
            <p className="mt-1 text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              {current.body}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Morphing step-indicator dot rail */}
      <div className="mt-3 flex items-center gap-1.5" aria-hidden="true">
        {TOUR_STEPS.map((_, idx) => (
          <span
            key={idx}
            className="relative h-1.5 rounded-full bg-stone-200 dark:bg-white/15 overflow-hidden transition-all duration-200"
            style={{ width: idx === stepIndex ? 24 : 6 }}
          >
            {idx === stepIndex && (
              <motion.span
                layoutId="tour-step-dot"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-full bg-[#1F4E46] dark:bg-[#4D9A89]"
              />
            )}
          </span>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={isFirst}
          onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
          className="tactile-btn px-2.5 py-1.5 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 flex items-center gap-1 cursor-pointer disabled:opacity-35"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back
        </button>

        <div className="flex items-center gap-1.5">
          {!isLast && (
            <button
              type="button"
              onClick={onClose}
              className="tactile-btn px-2.5 py-1.5 rounded-xl text-xs font-semibold text-stone-500 hover:text-stone-800 dark:hover:text-white cursor-pointer"
            >
              Skip
            </button>
          )}
          <button
            ref={nextBtnRef}
            type="button"
            onClick={() => (isLast ? onClose() : setStepIndex((i) => i + 1))}
            className="tactile-btn px-3.5 py-1.5 rounded-xl bg-[#1F4E46] hover:bg-[#183F38] dark:bg-[#4D9A89] dark:text-[#111110] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            {isLast ? "Got it" : "Next"}
            {!isLast && <ArrowRight className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
