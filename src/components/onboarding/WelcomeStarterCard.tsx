import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { ArrowRight } from "lucide-react";
import PrivacyCvLogo from "../brand/PrivacyCvLogo";

interface WelcomeStarterCardProps {
  onStartStarterPack: () => void;
  onImportResume: () => void;
  onStartTour: () => void;
  onDismiss: () => void;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface CurvePoint {
  x: number;
  y: number;
  stage: string;
  score: number;
  detail: string;
}

const CURVE_POINTS: CurvePoint[] = [
  { x: 40, y: 126, stage: "Blank page", score: 18, detail: "Starting from scratch" },
  { x: 220, y: 84, stage: "5-step Q&A", score: 56, detail: "Plain-English answers" },
  { x: 420, y: 48, stage: "Draft polish", score: 79, detail: "Action-verb bullets" },
  { x: 640, y: 24, stage: "Tailored master", score: 94, detail: "Ready for ATS vector PDF" },
];

const SPLINE_PATH = "M 40 126 C 120 126, 150 96, 220 84 C 300 70, 340 58, 420 48 C 510 36, 560 24, 640 24";
const CONFIDENCE_BAND_PATH =
  "M 40 116 C 120 116, 150 86, 220 74 C 300 60, 340 46, 420 35 C 510 24, 560 12, 640 12 L 640 38 C 560 38, 510 50, 420 62 C 340 72, 300 84, 220 98 C 150 110, 120 138, 40 138 Z";
const AREA_FILL_PATH = `${SPLINE_PATH} L 640 156 L 40 156 Z`;

function AnimatedCounter({
  to,
  delay,
  suffix = "",
  reduced,
  jitter = 0,
}: {
  to: number;
  delay: number;
  suffix?: string;
  reduced: boolean;
  jitter?: number;
}) {
  const [display, setDisplay] = useState(reduced ? to : 0);

  useEffect(() => {
    if (reduced) {
      setDisplay(to);
      return;
    }

    const controls = animate(0, to, {
      duration: 1.05,
      delay,
      ease: EASE_OUT_EXPO,
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });

    let intervalId: ReturnType<typeof setInterval> | undefined;
    if (jitter > 0) {
      const startJitter = setTimeout(() => {
        intervalId = setInterval(() => {
          const offset = Math.round((Math.random() * 2 - 1) * jitter);
          setDisplay(to + offset);
        }, 4200);
      }, (delay + 1.4) * 1000);
      return () => {
        controls.stop();
        clearTimeout(startJitter);
        if (intervalId) clearInterval(intervalId);
      };
    }

    return () => controls.stop();
  }, [to, delay, reduced, jitter]);

  return (
    <span className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
}

export default function WelcomeStarterCard({
  onStartStarterPack,
  onImportResume,
  onStartTour,
  onDismiss,
}: WelcomeStarterCardProps) {
  const stageRef = useRef<HTMLElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const noiseId = useId();
  const areaGradId = useId();
  const curveGlowId = useId();

  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const activePoint = hoveredIdx !== null ? CURVE_POINTS[hoveredIdx] : CURVE_POINTS[3];

  // Normalized cursor coordinates (-1 to +1) with damped spring physics
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const springX = useSpring(pointerX, { stiffness: 120, damping: 24 });
  const springY = useSpring(pointerY, { stiffness: 120, damping: 24 });

  // Layer 1: Background atmospheric counter-shift (±6px)
  const bgX = useTransform(springX, [-1, 1], [6, -6]);
  const bgY = useTransform(springY, [-1, 1], [6, -6]);

  // Layer 2: Hero typography & CTA gentle tilt (±2deg / ±2.5deg, ±8px)
  const textRotateX = useTransform(springY, [-1, 1], [2, -2]);
  const textRotateY = useTransform(springX, [-1, 1], [-2.5, 2.5]);
  const textX = useTransform(springX, [-1, 1], [-8, 8]);
  const textY = useTransform(springY, [-1, 1], [-8, 8]);

  // Layer 3: Foreground dashboard card pronounced depth tilt (±3.5deg / ±4.5deg, ±14px)
  const cardRotateX = useTransform(springY, [-1, 1], [3.5, -3.5]);
  const cardRotateY = useTransform(springX, [-1, 1], [-4.5, 4.5]);
  const cardX = useTransform(springX, [-1, 1], [-14, 14]);
  const cardY = useTransform(springY, [-1, 1], [-14, 14]);

  // Dynamic specular reflection gliding across the card's top edge
  const specularPos = useTransform(springX, [-1, 1], [15, 85]);
  const specularBg = useMotionTemplate`linear-gradient(90deg, transparent 0%, rgba(248, 250, 252, 0.34) ${specularPos}%, transparent 100%)`;

  const handleStagePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (prefersReducedMotion || e.pointerType !== "mouse" || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerX.set(Math.max(-1, Math.min(1, nx)));
    pointerY.set(Math.max(-1, Math.min(1, ny)));
  };

  const handleStagePointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  const handleCurveScrub = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * 680;
    let nearestIdx = 0;
    let minDist = Infinity;
    CURVE_POINTS.forEach((pt, idx) => {
      const dist = Math.abs(pt.x - relX);
      if (dist < minDist) {
        minDist = dist;
        nearestIdx = idx;
      }
    });
    setHoveredIdx(nearestIdx);
  };

  const delays = useMemo(
    () =>
      prefersReducedMotion
        ? { h1: 0, sub: 0.05, cta: 0.08, nav: 0.1, card: 0.12, curve: 0.14 }
        : { h1: 0, sub: 0.65, cta: 0.75, nav: 0.85, card: 0.95, curve: 1.05 },
    [prefersReducedMotion]
  );

  return (
    <section
      ref={stageRef}
      onPointerMove={handleStagePointerMove}
      onPointerLeave={handleStagePointerLeave}
      aria-label="Privacy CV welcome studio"
      style={{ perspective: "1200px", transformStyle: "preserve-3d" }}
      className="relative overflow-hidden rounded-[32px] px-6 sm:px-10 lg:px-14 pt-6 sm:pt-8 pb-10 sm:pb-12 shadow-[0_32px_90px_-28px_rgba(15,23,42,0.55)]"
    >
      {/* Layer 1: Multi-stop atmospheric horizon backdrop with counter-shift parallax */}
      <motion.div
        aria-hidden="true"
        style={prefersReducedMotion ? undefined : { x: bgX, y: bgY, scale: 1.04 }}
        initial={prefersReducedMotion ? false : { opacity: 0.85 }}
        animate={{ opacity: 1 }}
        transition={{ duration: prefersReducedMotion ? 0.15 : 0.6, ease: EASE_OUT_EXPO }}
        className="editorial-horizon-bg absolute inset-[-12px] pointer-events-none"
      />

      {/* Analog SVG film grain texture */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.042] mix-blend-overlay"
      >
        <filter id={noiseId}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.75"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${noiseId})`} />
      </svg>

      {/* Top Navigation Bar (staggered at 850ms — borderless) */}
      <motion.header
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: prefersReducedMotion ? 0.15 : 0.45,
          delay: delays.nav,
          ease: EASE_OUT_EXPO,
        }}
        className="relative z-10 flex items-center justify-between gap-4"
      >
        <div className="flex items-center gap-2 text-[#F8FAFC] shrink-0 whitespace-nowrap">
          <PrivacyCvLogo className="w-6 h-6 opacity-95 shrink-0" />
          <span className="text-sm font-semibold tracking-tight">Privacy CV</span>
        </div>

        <nav aria-label="Onboarding shortcuts" className="flex items-center gap-4 sm:gap-7 whitespace-nowrap">
          <button
            type="button"
            onClick={onImportResume}
            className="text-xs sm:text-sm font-medium text-[#F8FAFC]/78 hover:text-[#F8FAFC] transition-colors cursor-pointer"
          >
            Import<span className="hidden sm:inline"> PDF / DOCX</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="text-xs sm:text-sm font-medium text-[#F8FAFC]/72 hover:text-[#F8FAFC] transition-colors cursor-pointer"
          >
            Skip<span className="hidden sm:inline"> to library</span>
          </button>
        </nav>
      </motion.header>

      {/* Layer 2: Hero Typography & Commanding CTA (Beat 1 headline stall 150ms–650ms) */}
      <motion.div
        style={
          prefersReducedMotion
            ? undefined
            : {
                rotateX: textRotateX,
                rotateY: textRotateY,
                x: textX,
                y: textY,
                transformStyle: "preserve-3d",
              }
        }
        className="relative z-10 mt-16 sm:mt-20 flex flex-col items-center text-center"
      >
        <motion.h1
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0.15 : 0.5,
            delay: delays.h1,
            ease: EASE_OUT_EXPO,
          }}
          className="text-[clamp(2.75rem,5vw,4.5rem)] leading-[1.12] tracking-[-0.025em] font-bold text-[#F8FAFC] max-w-[16ch]"
        >
          Craft a resume that{" "}
          <em className="font-serif italic font-normal">reads like your best work.</em>
        </motion.h1>

        <motion.p
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0.15 : 0.48,
            delay: delays.sub,
            ease: EASE_OUT_EXPO,
          }}
          className="mt-6 sm:mt-7 text-[1.125rem] sm:text-[1.25rem] leading-[1.65] max-w-[58ch] text-[#F8FAFC]/78"
        >
          Answer five plain-English questions to shape an editable, ATS-ready draft — powered by
          free open-source AI or instant local drafting, saved privately in your browser.
        </motion.p>

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0.15 : 0.45,
            delay: delays.cta,
            ease: EASE_OUT_EXPO,
          }}
          className="mt-9 sm:mt-10 flex flex-wrap items-center justify-center gap-6 sm:gap-8"
        >
          <button
            type="button"
            onClick={onStartStarterPack}
            className="tactile-btn h-[54px] px-8 rounded-full bg-[#F8FAFC] hover:bg-white text-[#0F172A] text-[1.05rem] font-semibold shadow-[0_18px_42px_-12px_rgba(15,23,42,0.58)] cursor-pointer"
          >
            Build Your Starter Pack
          </button>

          <button
            type="button"
            onClick={onStartTour}
            className="group/link inline-flex items-center gap-2 text-[0.98rem] font-medium text-[#F8FAFC]/86 hover:text-[#F8FAFC] transition-colors cursor-pointer"
          >
            <span>Take a 30-sec tour</span>
            <ArrowRight
              aria-hidden="true"
              className="w-4 h-4 transition-transform duration-200 group-hover/link:translate-x-1"
            />
          </button>
        </motion.div>
      </motion.div>

      {/* Layer 3: Live Animated Product Preview Card (borderless translucent dark glass) */}
      <motion.div
        style={
          prefersReducedMotion
            ? undefined
            : {
                rotateX: cardRotateX,
                rotateY: cardRotateY,
                x: cardX,
                y: cardY,
                transformStyle: "preserve-3d",
              }
        }
        initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: prefersReducedMotion ? 0.15 : 0.6,
          delay: delays.card,
          ease: EASE_OUT_EXPO,
        }}
        className="relative z-10 mt-14 sm:mt-16 max-w-4xl mx-auto rounded-[28px] bg-[rgba(15,20,28,0.82)] backdrop-blur-md p-7 sm:p-9 shadow-[0_32px_80px_-18px_rgba(15,23,42,0.68)] overflow-hidden"
      >
        {/* Dynamic specular light reflection along the top edge */}
        <motion.div
          aria-hidden="true"
          style={prefersReducedMotion ? undefined : { background: specularBg }}
          className="pointer-events-none absolute top-0 left-0 right-0 h-[1px] opacity-80"
        />

        {/* Borderless KPI row separated by generous whitespace */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-10">
          <div>
            <p className="text-xs font-medium tracking-wide text-[#F8FAFC]/56">ATS Match Score</p>
            <p className="mt-1.5 text-3xl sm:text-4xl font-semibold tracking-tight text-[#F8FAFC]">
              <AnimatedCounter
                to={94}
                delay={delays.card}
                reduced={prefersReducedMotion}
                jitter={1}
              />
              <span className="text-base font-normal text-[#F8FAFC]/45 ml-1">/100</span>
            </p>
          </div>

          <div>
            <p className="text-xs font-medium tracking-wide text-[#F8FAFC]/56">Keyword Coverage</p>
            <p className="mt-1.5 text-3xl sm:text-4xl font-semibold tracking-tight text-[#F8FAFC]">
              <AnimatedCounter
                to={91}
                delay={delays.card + 0.08}
                suffix="%"
                reduced={prefersReducedMotion}
              />
            </p>
          </div>

          <div>
            <p className="text-xs font-medium tracking-wide text-[#F8FAFC]/56">Local Vector Render</p>
            <p className="mt-1.5 text-3xl sm:text-4xl font-semibold tracking-tight text-[#F8FAFC]">
              <AnimatedCounter
                to={180}
                delay={delays.card + 0.16}
                suffix="ms"
                reduced={prefersReducedMotion}
                jitter={4}
              />
            </p>
          </div>
        </div>

        {/* Interactive Scrubbable SVG Spline & Confidence Band */}
        <div className="mt-8 pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
            <span className="text-xs font-medium text-[#F8FAFC]/62">
              ATS readiness progression — hover or tap to scrub
            </span>
            <span className="text-xs font-medium text-[#F8FAFC] tabular-nums">
              {activePoint.stage} · {activePoint.score} pts{" "}
              <span className="text-[#F8FAFC]/50 font-normal">({activePoint.detail})</span>
            </span>
          </div>

          <svg
            ref={svgRef}
            viewBox="0 0 680 164"
            role="img"
            aria-label="Smooth ATS readiness progression curve from blank page to tailored master resume"
            onPointerMove={handleCurveScrub}
            onPointerLeave={() => setHoveredIdx(null)}
            className="w-full h-36 sm:h-40 overflow-visible cursor-crosshair select-none touch-none"
          >
            <defs>
              <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#DDA17A" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#DDA17A" stopOpacity="0" />
              </linearGradient>
              <filter id={curveGlowId} x="-15%" y="-30%" width="130%" height="160%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Translucent area wash & confidence band */}
            <motion.path
              d={AREA_FILL_PATH}
              fill={`url(#${areaGradId})`}
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.7, delay: delays.curve + 0.15 }}
            />
            <motion.path
              d={CONFIDENCE_BAND_PATH}
              fill="rgba(248, 250, 252, 0.06)"
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.7, delay: delays.curve + 0.2 }}
            />

            {/* Primary smooth spline animated via stroke pathLength */}
            <motion.path
              d={SPLINE_PATH}
              fill="none"
              stroke="#DDA17A"
              strokeWidth="2.75"
              strokeLinecap="round"
              filter={`url(#${curveGlowId})`}
              initial={prefersReducedMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{
                duration: prefersReducedMotion ? 0.1 : 1.15,
                delay: delays.curve,
                ease: EASE_OUT_EXPO,
              }}
            />

            {/* Active scrub vertical beam */}
            <line
              x1={activePoint.x}
              y1={activePoint.y}
              x2={activePoint.x}
              y2={156}
              stroke="rgba(248, 250, 252, 0.22)"
              strokeDasharray="3 4"
            />

            {/* Subtle stage labels */}
            {CURVE_POINTS.map((pt, idx) => (
              <g key={pt.stage}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={idx === CURVE_POINTS.indexOf(activePoint) ? 6 : 3.5}
                  fill={idx === CURVE_POINTS.indexOf(activePoint) ? "#F8FAFC" : "#DDA17A"}
                  opacity={idx === CURVE_POINTS.indexOf(activePoint) ? 1 : 0.72}
                  className="transition-all duration-150"
                />
                <text
                  x={pt.x}
                  y={162}
                  textAnchor={idx === 0 ? "start" : idx === CURVE_POINTS.length - 1 ? "end" : "middle"}
                  fill="rgba(248, 250, 252, 0.5)"
                  fontSize="11"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {pt.stage}
                </text>
              </g>
            ))}
          </svg>
        </div>
      </motion.div>
    </section>
  );
}
