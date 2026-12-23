import React from "react";
import { motion, useReducedMotion } from "motion/react";

interface PrivacyCvLogoProps {
  className?: string;
  animated?: boolean;
}

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/**
 * Exact geometric monoline DevJ-Resume monogram:
 * Document outline with dog-ear corner, pointed shield base, and intertwined P + C strokes.
 */
export default function PrivacyCvLogo({
  className = "w-8 h-8",
  animated = false,
}: PrivacyCvLogoProps) {
  const prefersReducedMotion = useReducedMotion();
  const shouldAnimate = animated && !prefersReducedMotion;

  const strokeProps = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 7.5,
    strokeLinecap: "square" as const,
    strokeLinejoin: "miter" as const,
  };

  if (!shouldAnimate) {
    return (
      <svg
        viewBox="0 0 120 140"
        className={className}
        aria-label="DevJ-Resume Logo"
        role="img"
      >
        {/* Outer document top-left & right-side */}
        <path
          {...strokeProps}
          d="M 20 68 V 16 H 78 L 100 38 V 82"
        />
        {/* Dog-ear corner */}
        <path {...strokeProps} d="M 78 16 V 38 H 100" />
        {/* Left-to-bottom pointed shield */}
        <path
          {...strokeProps}
          d="M 20 82 V 92 C 20 112 36 122 60 132 C 84 122 100 112 100 92 V 82"
        />
        {/* Intertwined P stem + upper loop flowing down */}
        <path
          {...strokeProps}
          d="M 36 82 V 30 H 56 C 72 30 78 40 78 52 C 78 64 70 72 56 76 C 46 79 44 88 44 96"
        />
        {/* Inner P counter */}
        <path
          {...strokeProps}
          d="M 46 44 H 55 C 62 44 65 47 65 52 C 65 57 62 60 55 60 H 46"
        />
        {/* Intertwined C arc */}
        <path
          {...strokeProps}
          d="M 86 68 C 78 58 64 58 56 68 C 46 80 46 98 56 108 C 66 117 82 114 88 102"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 120 140"
      className={className}
      aria-label="DevJ-Resume Logo"
      role="img"
    >
      <motion.path
        {...strokeProps}
        d="M 20 68 V 16 H 78 L 100 38 V 82"
        initial={{ pathLength: 0, opacity: 0.2 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.45, ease: EASE_OUT }}
      />
      <motion.path
        {...strokeProps}
        d="M 78 16 V 38 H 100"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.25, delay: 0.18, ease: EASE_OUT }}
      />
      <motion.path
        {...strokeProps}
        d="M 20 82 V 92 C 20 112 36 122 60 132 C 84 122 100 112 100 92 V 82"
        initial={{ pathLength: 0, opacity: 0.2 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.12, ease: EASE_OUT }}
      />
      <motion.path
        {...strokeProps}
        d="M 36 82 V 30 H 56 C 72 30 78 40 78 52 C 78 64 70 72 56 76 C 46 79 44 88 44 96"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.28, ease: EASE_OUT }}
      />
      <motion.path
        {...strokeProps}
        d="M 46 44 H 55 C 62 44 65 47 65 52 C 65 57 62 60 55 60 H 46"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.3, delay: 0.42, ease: EASE_OUT }}
      />
      <motion.path
        {...strokeProps}
        d="M 86 68 C 78 58 64 58 56 68 C 46 80 46 98 56 108 C 66 117 82 114 88 102"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.48, delay: 0.46, ease: EASE_OUT }}
      />
    </svg>
  );
}
