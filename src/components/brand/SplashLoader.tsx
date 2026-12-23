import React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import PrivacyCvLogo from "./PrivacyCvLogo";

interface SplashLoaderProps {
  show: boolean;
}

export default function SplashLoader({ show }: SplashLoaderProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="devj-resume-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: prefersReducedMotion ? 1 : 0.985 }}
          transition={{ duration: prefersReducedMotion ? 0.15 : 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center studio-dot-grid select-none"
          aria-label="Loading DevJ-Resume"
        >
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="w-24 h-24 rounded-[28px] liquid-glass-pill flex items-center justify-center text-[#1F4E46] dark:text-[#F2F0EB] shadow-xl"
          >
            <PrivacyCvLogo animated className="w-14 h-14" />
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="mt-4 text-center"
          >
            <div className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
              DevJ-Resume
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
