import React, { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import PrivacyCvLogo from "../brand/PrivacyCvLogo";

interface WelcomeStarterCardProps {
  onStartStarterPack: () => void;
  onImportResume: () => void;
  onStartTour: () => void;
  onDismiss: () => void;
}

type SpecimenTemplate = "modern" | "ats-pro" | "minimalist" | "editorial";
type SpecimenBand = "summary" | "experience" | "skills";

const TEMPLATES: { id: SpecimenTemplate; label: string }[] = [
  { id: "modern", label: "Modern" },
  { id: "ats-pro", label: "ATS Pro" },
  { id: "minimalist", label: "Minimalist" },
  { id: "editorial", label: "Editorial" },
];

const BAND_CAPTIONS: Record<SpecimenBand, string> = {
  summary: "Step 1 sets your role headline and summary.",
  experience: "Step 2 turns casual work notes into structured bullets.",
  skills: "Step 4 organizes your selected skills automatically.",
};

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function WelcomeStarterCard({
  onStartStarterPack,
  onImportResume,
  onStartTour,
  onDismiss,
}: WelcomeStarterCardProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [template, setTemplate] = useState<SpecimenTemplate>("modern");
  const [activeBand, setActiveBand] = useState<SpecimenBand>("experience");

  const isEditorial = template === "editorial";
  const isMinimal = template === "minimalist";
  const isAts = template === "ats-pro";
  const isModern = template === "modern";

  const bandClass = (band: SpecimenBand) =>
    `w-full text-left rounded-md px-2 py-1.5 -mx-2 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
      activeBand === band
        ? isEditorial
          ? "bg-[color-mix(in_srgb,var(--accent-warm)_11%,transparent)]"
          : "bg-[color-mix(in_srgb,var(--accent-primary)_10%,transparent)]"
        : "hover:bg-stone-100/80"
    }`;

  return (
    <section
      aria-label="Getting started"
      className="rounded-2xl bg-[var(--surface)] px-6 py-6 sm:px-9 sm:py-8 lg:px-11 lg:py-9 shadow-[0_18px_48px_-28px_rgba(26,25,23,0.22)] dark:shadow-[0_24px_60px_-28px_rgba(0,0,0,0.65)]"
    >
      {/* Quiet utility row: wordmark and dismiss control */}
      <div className="flex items-center justify-between gap-4 pb-6 lg:pb-8">
        <div className="flex items-center gap-2 text-[var(--ink)]">
          <PrivacyCvLogo className="w-5 h-5 shrink-0" />
          <span className="text-sm font-semibold tracking-tight">DevJ-CV</span>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors duration-150 cursor-pointer"
        >
          Hide guide
        </button>
      </div>

      {/* Asymmetric two-column editorial stage (fits cleanly above the fold at 1280x800) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] items-center gap-8 lg:gap-12">
        {/* Left: headline, single sentence, actions, and three real product facts */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.4, ease: EASE_OUT }}
          className="min-w-0 space-y-5 sm:space-y-6"
        >
          <div className="space-y-3.5">
            <h1 className="text-[clamp(2rem,3.6vw,3.15rem)] leading-[1.08] tracking-[-0.03em] font-bold text-[var(--ink)] break-words min-w-0 max-w-[14ch]">
              Write a resume without a blank page.
            </h1>

            <p className="text-[0.98rem] sm:text-base leading-[1.6] max-w-[44ch] text-[var(--ink-muted)]">
              Answer five plain-English questions to shape an editable, local-only PDF draft.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-1">
            <button
              type="button"
              onClick={onStartStarterPack}
              className="tactile-btn h-12 px-6 rounded-xl bg-[var(--accent-primary)] hover:opacity-92 text-white dark:text-[#111110] text-sm font-semibold shadow-sm cursor-pointer whitespace-nowrap"
            >
              Build starter pack
            </button>

            <button
              type="button"
              onClick={onStartTour}
              className="text-sm font-medium text-[var(--ink)] hover:text-[var(--accent-primary)] transition-colors duration-150 cursor-pointer whitespace-nowrap"
            >
              Take a tour
            </button>

            <button
              type="button"
              onClick={onImportResume}
              className="text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors duration-150 cursor-pointer whitespace-nowrap"
            >
              Import file
            </button>
          </div>

          <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 border-t border-[var(--border-subtle)] text-xs font-medium text-[var(--ink-muted)]">
            <li>Zero server storage</li>
            <li>No API key needed</li>
            <li>Vector Typst PDF</li>
          </ul>
        </motion.div>

        {/* Right: recessed paper stage with live morphing miniature resume specimen */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.45, delay: prefersReducedMotion ? 0 : 0.08, ease: EASE_OUT }}
          className="min-w-0 rounded-xl bg-[var(--canvas-bg)] p-4 sm:p-5 space-y-4"
        >
          {/* Template switcher (Transitions.dev morphing pill) */}
          <div
            role="tablist"
            aria-label="Preview resume template"
            className="flex items-center gap-1 flex-wrap"
          >
            {TEMPLATES.map((tpl) => {
              const selected = template === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setTemplate(tpl.id)}
                  className={`relative px-3 py-1.5 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer ${
                    selected
                      ? "text-[var(--ink)] font-semibold"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="specimen-template-pill"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0.08 }
                          : { type: "spring", stiffness: 420, damping: 32 }
                      }
                      className="absolute inset-0 rounded-lg bg-[var(--surface)] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{tpl.label}</span>
                </button>
              );
            })}
          </div>

          {/* Physical white paper resume specimen (hover/focus bands map to Q&A steps) */}
          <div className="rounded-lg bg-white text-stone-900 shadow-[0_18px_45px_-20px_rgba(26,25,23,0.28)] overflow-hidden min-h-[268px] sm:min-h-[282px]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={template}
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: prefersReducedMotion ? 0.08 : 0.2, ease: EASE_OUT }}
                className={`p-5 sm:p-6 ${
                  isModern
                    ? "border-t-[5px] border-t-[#1F4E46]"
                    : isEditorial
                      ? "border-l-[5px] border-l-[#9A5B3C]"
                      : ""
                }`}
              >
                {/* Specimen Header */}
                <div
                  className={`pb-3 ${
                    isMinimal
                      ? "text-center border-b border-stone-200"
                      : isAts
                        ? "border-b-2 border-stone-900"
                        : "border-b border-stone-200/80"
                  }`}
                >
                  <div
                    className={`leading-tight text-stone-900 ${
                      isEditorial
                        ? "font-serif text-[1.45rem] font-normal tracking-tight"
                        : isMinimal
                          ? "font-serif text-[1.3rem] font-normal"
                          : "text-[1.1rem] font-bold tracking-tight"
                    }`}
                  >
                    Jordan Lee
                  </div>
                  <div className="text-[11px] text-stone-600 mt-0.5">
                    Customer Support Specialist, Manila
                  </div>
                </div>

                {/* Interactive Bencho micro-bands */}
                <div
                  className={`mt-3 ${
                    isModern
                      ? "grid grid-cols-1 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,0.9fr)] gap-3"
                      : "space-y-2.5"
                  }`}
                >
                  <div className="space-y-2.5 min-w-0">
                    <button
                      type="button"
                      onMouseEnter={() => setActiveBand("summary")}
                      onFocus={() => setActiveBand("summary")}
                      onClick={() => setActiveBand("summary")}
                      className={bandClass("summary")}
                    >
                      <div className="text-[10px] font-semibold text-stone-500">Summary</div>
                      <p className="text-[11px] leading-snug text-stone-700 mt-0.5">
                        Clear communicator handling live chat queues and onboarding new support associates.
                      </p>
                    </button>

                    <button
                      type="button"
                      onMouseEnter={() => setActiveBand("experience")}
                      onFocus={() => setActiveBand("experience")}
                      onClick={() => setActiveBand("experience")}
                      className={bandClass("experience")}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[10px] font-semibold text-stone-500">Experience</span>
                        <span className="text-[10px] text-stone-400 tabular-nums">2023–2026</span>
                      </div>
                      <div className="text-[11px] font-semibold text-stone-900 mt-0.5">
                        Support Associate, HelpDesk Co
                      </div>
                      <ul className="mt-1 space-y-0.5 text-[10.5px] leading-snug text-stone-700 list-disc pl-3.5">
                        <li>Resolved email and live chat billing inquiries.</li>
                        <li>Trained two incoming team members on workflows.</li>
                      </ul>
                    </button>
                  </div>

                  <button
                    type="button"
                    onMouseEnter={() => setActiveBand("skills")}
                    onFocus={() => setActiveBand("skills")}
                    onClick={() => setActiveBand("skills")}
                    className={`${bandClass("skills")} self-start`}
                  >
                    <div className="text-[10px] font-semibold text-stone-500">Skills</div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {["Zendesk", "Live chat", "Troubleshooting", "Writing"].map((skill) => (
                        <span
                          key={skill}
                          className="text-[10px] text-stone-700 bg-stone-100 px-2 py-0.5 rounded-md"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Live micro-caption explaining which Starter Pack step creates the hovered band */}
          <div className="min-h-[18px] px-0.5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={activeBand}
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: prefersReducedMotion ? 0.08 : 0.16, ease: EASE_OUT }}
                className="text-xs text-[var(--ink-muted)]"
              >
                {BAND_CAPTIONS[activeBand]}
              </motion.p>
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
