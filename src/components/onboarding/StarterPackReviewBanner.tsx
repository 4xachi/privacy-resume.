import React, { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, CheckCircle2, Sparkles, X } from "lucide-react";

interface StarterPackReviewBannerProps {
  onDismiss: () => void;
}

const REVIEW_ITEMS = [
  "Verify dates and organization names in Experience & Education.",
  "Add real numbers or results to your bullet points where you have them.",
  "Double-check your email, phone, and location before exporting.",
];

export default function StarterPackReviewBanner({ onDismiss }: StarterPackReviewBannerProps) {
  const prefersReducedMotion = useReducedMotion();
  const [checked, setChecked] = useState<boolean[]>(() => REVIEW_ITEMS.map(() => false));

  const checkedCount = checked.filter(Boolean).length;
  const allDone = checkedCount === REVIEW_ITEMS.length;

  const toggleItem = (idx: number) => {
    setChecked((prev) => prev.map((val, i) => (i === idx ? !val : val)));
  };

  return (
    <motion.div
      role="status"
      aria-live="polite"
      initial={prefersReducedMotion ? false : { opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className={`mx-3 mt-3 mb-1 rounded-2xl border p-3 text-xs transition-colors duration-200 ${
        allDone
          ? "border-emerald-500/35 bg-emerald-50/90 dark:bg-emerald-950/35 text-emerald-950 dark:text-emerald-100"
          : "border-[#1F4E46]/25 dark:border-[#4D9A89]/30 bg-[#F1F6F4] dark:bg-[#162320] text-stone-800 dark:text-stone-100"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-[#1F4E46] dark:text-[#7CC5B4]">
          {allDone ? (
            <Sparkles className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>
            {allDone
              ? "All set! Ready to export PDF."
              : "Starter Pack ready — review & edit"}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/80 dark:bg-white/10 text-stone-600 dark:text-stone-300">
            {checkedCount}/{REVIEW_ITEMS.length}
          </span>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss starter pack checklist"
            className="tactile-btn p-1 rounded-lg text-stone-500 hover:text-stone-900 dark:hover:text-white hover:bg-stone-900/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <ul className="mt-2 space-y-1">
        {REVIEW_ITEMS.map((label, idx) => {
          const isDone = checked[idx];
          return (
            <li key={idx}>
              <button
                type="button"
                onClick={() => toggleItem(idx)}
                aria-pressed={isDone}
                className="w-full text-left flex items-start gap-2 rounded-xl px-1.5 py-1 hover:bg-white/60 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                <span
                  className={`mt-0.5 w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 transition-all duration-150 ${
                    isDone
                      ? "bg-[#1F4E46] border-[#1F4E46] dark:bg-[#4D9A89] dark:border-[#4D9A89] text-white dark:text-[#111110]"
                      : "border-stone-400/70 dark:border-stone-500 bg-white/70 dark:bg-transparent"
                  }`}
                >
                  {isDone && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </span>
                <span
                  className={`text-[11px] leading-snug transition-colors ${
                    isDone
                      ? "line-through text-stone-400 dark:text-stone-500"
                      : "text-stone-700 dark:text-stone-300"
                  }`}
                >
                  {label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </motion.div>
  );
}
