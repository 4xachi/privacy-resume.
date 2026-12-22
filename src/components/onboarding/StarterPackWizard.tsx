import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { TemplateId } from "../../types";
import {
  EXPERIENCE_LEVEL_OPTIONS,
  ExperienceLevel,
  generateStarterPack,
  getStarterAiQuota,
  STARTER_ROLE_PRESETS,
  StarterExperienceInput,
} from "../../lib/starterPack";
import { useAppStore } from "../../lib/store";

interface StarterPackWizardProps {
  open: boolean;
  onClose: () => void;
  onComplete: () => void;
}

const TOTAL_STEPS = 5;
const STEP_LABELS = ["Role", "Work", "Study", "Skills", "Style"];

const DRAFTING_STAGES = [
  "Reading your role & background...",
  "Turning notes into action-verb bullets...",
  "Structuring your ATS-ready draft...",
];

const TEMPLATE_CHOICES: { id: TemplateId; label: string; hint: string }[] = [
  { id: "modern", label: "Modern", hint: "Clean balanced layout" },
  { id: "ats-pro", label: "ATS Pro", hint: "Maximum parser clarity" },
  { id: "minimalist", label: "Minimalist", hint: "Calm editorial whitespace" },
  { id: "creative", label: "Creative", hint: "Expressive accent header" },
];

const EMPTY_EXP: StarterExperienceInput = {
  title: "",
  organization: "",
  summary: "",
  isProject: false,
};

export default function StarterPackWizard({
  open,
  onClose,
  onComplete,
}: StarterPackWizardProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { createFromStarterPack, addToast } = useAppStore();
  const prefersReducedMotion = useReducedMotion();

  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [fullName, setFullName] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [level, setLevel] = useState<ExperienceLevel>("early");
  const [experiences, setExperiences] = useState<StarterExperienceInput[]>([{ ...EMPTY_EXP }]);
  const [school, setSchool] = useState("");
  const [degree, setDegree] = useState("");
  const [year, setYear] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [customSkill, setCustomSkill] = useState("");
  const [email, setEmail] = useState("");
  const [location, setLocation] = useState("");
  const [website, setWebsite] = useState("");
  const [template, setTemplate] = useState<TemplateId>("ats-pro");
  const [isGenerating, setIsGenerating] = useState(false);
  const [draftStage, setDraftStage] = useState(0);

  const quota = useMemo(() => getStarterAiQuota(), [open, isGenerating]);

  const suggestedSkills = useMemo(() => {
    const normalized = targetRole.trim().toLowerCase();
    const match =
      STARTER_ROLE_PRESETS.find((p) => normalized && p.role.toLowerCase().includes(normalized)) ||
      STARTER_ROLE_PRESETS.find((p) => normalized && normalized.includes(p.role.toLowerCase().split(" ")[0]));
    return match ? match.skills : STARTER_ROLE_PRESETS[0].skills;
  }, [targetRole]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setStep(1);
      setDirection(1);
      setDraftStage(0);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!isGenerating) {
      setDraftStage(0);
      return;
    }
    const id = setInterval(() => {
      setDraftStage((s) => (s + 1) % DRAFTING_STAGES.length);
    }, 1200);
    return () => clearInterval(id);
  }, [isGenerating]);

  const goToStep = (next: number) => {
    const clamped = Math.max(1, Math.min(TOTAL_STEPS, next));
    setDirection(clamped >= step ? 1 : -1);
    setStep(clamped);
  };

  const toggleSkill = (skill: string) => {
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const addCustomSkill = () => {
    const trimmed = customSkill.trim();
    if (!trimmed) return;
    if (!skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setSkills((prev) => [...prev, trimmed]);
    }
    setCustomSkill("");
  };

  const updateExperience = (index: number, partial: Partial<StarterExperienceInput>) => {
    setExperiences((prev) => prev.map((item, i) => (i === index ? { ...item, ...partial } : item)));
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const result = await generateStarterPack({
        fullName,
        targetRole: targetRole.trim() || "Professional",
        level,
        experiences: experiences.filter(
          (e) => e.title.trim() || e.organization.trim() || e.summary.trim()
        ),
        education:
          school.trim() || degree.trim()
            ? { school, degree, year }
            : undefined,
        skills,
        email,
        location,
        website,
        template,
      });

      const resumeName = fullName.trim()
        ? `${fullName.trim()} — Starter CV`
        : `${targetRole.trim() || "Starter"} CV`;

      await createFromStarterPack(resumeName, result.resumeData, template);
      if (typeof localStorage !== "undefined") {
        localStorage.setItem("privacy_cv_onboarding_dismissed", "true");
      }

      if (result.source === "ai") {
        addToast("Starter Pack built with free open-source AI. Ready to edit!", "success");
      } else {
        addToast(
          result.fallbackReason || "Starter Pack built locally on your device. Ready to edit!",
          "info",
          4500
        );
      }

      onComplete();
    } catch {
      addToast("Could not build starter pack. Please try again.", "error");
    } finally {
      setIsGenerating(false);
    }
  };

  const canAdvanceStep1 = targetRole.trim().length > 0;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="starter-pack-title"
      onCancel={(e) => {
        if (isGenerating) {
          e.preventDefault();
          return;
        }
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !isGenerating) {
          onClose();
        }
      }}
      className="starter-dialog m-auto w-[min(94vw,648px)] max-h-[90dvh] rounded-3xl border border-stone-200/90 dark:border-white/15 bg-[var(--surface)] text-stone-900 dark:text-stone-100 shadow-2xl p-0 overflow-hidden"
    >
      <div className="flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-stone-200/80 dark:border-white/10 space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#1F4E46] dark:text-[#4D9A89]" />
                <h2 id="starter-pack-title" className="text-base font-extrabold tracking-tight">
                  Build Your Starter Pack
                </h2>
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                {isGenerating
                  ? "Crafting your editable draft..."
                  : `Step ${step} of ${TOTAL_STEPS} — plain English is totally fine`}
              </p>
            </div>
            <button
              type="button"
              disabled={isGenerating}
              onClick={onClose}
              aria-label="Close starter pack wizard"
              className="tactile-btn w-9 h-9 rounded-full flex items-center justify-center text-stone-500 hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer disabled:opacity-40"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 5-node segmented step rail (Transitions.dev morphing pill) */}
          <div className="flex items-center gap-1.5" role="list" aria-label="Wizard progress">
            {STEP_LABELS.map((label, idx) => {
              const stepNum = idx + 1;
              const isCompleted = stepNum < step || isGenerating;
              const isActive = stepNum === step && !isGenerating;
              return (
                <div
                  key={label}
                  role="listitem"
                  className="relative flex-1 flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-xl bg-stone-100/90 dark:bg-white/5 text-[10px] font-bold overflow-hidden"
                >
                  {isActive && (
                    <motion.span
                      layoutId="wizard-active-step"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-xl bg-[#1F4E46] dark:bg-[#4D9A89]"
                    />
                  )}
                  <span
                    className={`relative z-10 flex items-center gap-1 transition-colors ${
                      isActive
                        ? "text-white dark:text-[#111110]"
                        : isCompleted
                          ? "text-[#1F4E46] dark:text-[#7CC5B4]"
                          : "text-stone-400 dark:text-stone-500"
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="w-3 h-3 stroke-[3]" />
                    ) : (
                      <span className="font-mono">{stepNum}</span>
                    )}
                    <span className="hidden sm:inline">{label}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Step Body (or Libraries.dev-style AI Drafting Reveal) */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-5">
          <AnimatePresence mode="wait" initial={false}>
            {isGenerating ? (
              <motion.div
                key="drafting"
                role="status"
                aria-live="polite"
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="py-12 flex flex-col items-center justify-center text-center space-y-6"
              >
                <div className="relative w-24 h-24 flex items-center justify-center">
                  <span
                    aria-hidden="true"
                    className="drafting-orb-ring absolute inset-0 rounded-full border border-[#1F4E46]/35 dark:border-[#4D9A89]/40"
                  />
                  <span
                    aria-hidden="true"
                    className="drafting-orb-ring-delayed absolute inset-0 rounded-full border border-[#9A5B3C]/30 dark:border-[#D4956A]/35"
                  />
                  <div
                    aria-hidden="true"
                    className="drafting-orb-core relative w-16 h-16 rounded-full bg-gradient-to-br from-[#1F4E46] via-[#2F7366] to-[#9A5B3C] dark:from-[#4D9A89] dark:via-[#2C6B5E] dark:to-[#D4956A] shadow-lg flex items-center justify-center text-white"
                  >
                    <Sparkles className="w-6 h-6" />
                  </div>
                </div>

                <div className="space-y-1.5 min-h-[52px]">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.p
                      key={draftStage}
                      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.22 }}
                      className="text-sm font-bold text-stone-900 dark:text-white"
                    >
                      {DRAFTING_STAGES[draftStage]}
                    </motion.p>
                  </AnimatePresence>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Trying free open-source AI first, with instant local fallback if busy.
                  </p>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key={step}
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, x: direction * 24 }
                }
                animate={{ opacity: 1, x: 0 }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, x: direction * -16 }
                }
                transition={{
                  duration: prefersReducedMotion ? 0.1 : 0.22,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="space-y-5"
              >
                {step === 1 && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-sm font-bold">
                        Who are you and what role are you aiming for?
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        Pick a quick preset or type any job title.
                      </p>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                        Your name
                      </span>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Alex Rivera"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-stone-950 text-sm focus:outline-none focus:ring-2 focus:ring-[#1F4E46]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                        Target job title *
                      </span>
                      <input
                        type="text"
                        value={targetRole}
                        onChange={(e) => setTargetRole(e.target.value)}
                        placeholder="e.g. Customer Support Specialist"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-stone-950 text-sm focus:outline-none focus:ring-2 focus:ring-[#1F4E46]"
                      />
                    </label>

                    <div className="flex flex-wrap gap-1.5">
                      {STARTER_ROLE_PRESETS.map((preset) => {
                        const selected = targetRole === preset.role;
                        return (
                          <motion.button
                            whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                            type="button"
                            key={preset.role}
                            onClick={() => setTargetRole(preset.role)}
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                              selected
                                ? "bg-[#1F4E46] border-[#1F4E46] text-white dark:bg-[#4D9A89] dark:border-[#4D9A89] dark:text-[#111110]"
                                : "border-stone-200 dark:border-white/15 hover:bg-stone-100 dark:hover:bg-white/10"
                            }`}
                          >
                            {preset.role}
                          </motion.button>
                        );
                      })}
                    </div>

                    <div className="space-y-2">
                      <span className="text-xs font-semibold text-stone-700 dark:text-stone-300 block">
                        Experience level
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {EXPERIENCE_LEVEL_OPTIONS.map((opt) => {
                          const active = level === opt.id;
                          return (
                            <motion.button
                              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                              type="button"
                              key={opt.id}
                              onClick={() => setLevel(opt.id)}
                              className="relative p-3 rounded-2xl border border-stone-200/80 dark:border-white/10 text-left cursor-pointer hover:bg-stone-50 dark:hover:bg-white/5 transition-colors"
                            >
                              {active && (
                                <motion.span
                                  layoutId="wizard-level-ring"
                                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                                  className="absolute inset-0 rounded-2xl border-2 border-[#1F4E46] dark:border-[#4D9A89] bg-[#F1F6F4] dark:bg-[#162320] pointer-events-none"
                                />
                              )}
                              <div className="relative z-10 text-xs font-bold">{opt.label}</div>
                              <div className="relative z-10 text-[11px] text-stone-500 dark:text-stone-400">
                                {opt.hint}
                              </div>
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-sm font-bold">Share 1–2 jobs, internships, or projects</h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        Tell us casually what you did — we&apos;ll turn it into resume bullets.
                      </p>
                    </div>

                    {experiences.map((exp, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-2xl border border-stone-200 dark:border-white/10 bg-stone-50/70 dark:bg-stone-950/60 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="inline-flex p-0.5 rounded-xl bg-stone-200/70 dark:bg-white/10 text-[11px] font-bold">
                            <button
                              type="button"
                              onClick={() => updateExperience(idx, { isProject: false })}
                              className={`tactile-btn px-2.5 py-1 rounded-lg cursor-pointer ${
                                !exp.isProject
                                  ? "bg-white dark:bg-stone-800 shadow-2xs"
                                  : "text-stone-500"
                              }`}
                            >
                              Work / Intern
                            </button>
                            <button
                              type="button"
                              onClick={() => updateExperience(idx, { isProject: true })}
                              className={`tactile-btn px-2.5 py-1 rounded-lg cursor-pointer ${
                                exp.isProject
                                  ? "bg-white dark:bg-stone-800 shadow-2xs"
                                  : "text-stone-500"
                              }`}
                            >
                              Project
                            </button>
                          </div>
                          {experiences.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setExperiences((prev) => prev.filter((_, i) => i !== idx))
                              }
                              aria-label="Remove entry"
                              className="tactile-btn p-1.5 rounded-lg text-stone-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input
                            type="text"
                            value={exp.title}
                            onChange={(e) => updateExperience(idx, { title: e.target.value })}
                            placeholder={exp.isProject ? "Project name" : "Role / title"}
                            className="px-3 py-2 rounded-xl border border-stone-200 dark:border-white/15 bg-white dark:bg-stone-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#1F4E46]"
                          />
                          <input
                            type="text"
                            value={exp.organization}
                            onChange={(e) =>
                              updateExperience(idx, { organization: e.target.value })
                            }
                            placeholder={
                              exp.isProject ? "Your role (optional)" : "Company / org"
                            }
                            className="px-3 py-2 rounded-xl border border-stone-200 dark:border-white/15 bg-white dark:bg-stone-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#1F4E46]"
                          />
                        </div>

                        <textarea
                          rows={3}
                          value={exp.summary}
                          onChange={(e) => updateExperience(idx, { summary: e.target.value })}
                          placeholder="e.g. answered customer emails and solved billing questions. helped organize weekly reports"
                          className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-white/15 bg-white dark:bg-stone-900 text-xs resize-none focus:outline-none focus:ring-2 focus:ring-[#1F4E46]"
                        />
                      </div>
                    ))}

                    {experiences.length < 2 && (
                      <button
                        type="button"
                        onClick={() => setExperiences((prev) => [...prev, { ...EMPTY_EXP }])}
                        className="tactile-btn w-full py-2.5 rounded-2xl border border-dashed border-stone-300 dark:border-white/20 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-white/5 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" /> Add a second experience or project
                      </button>
                    )}
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-sm font-bold">Education (optional)</h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        Add your latest school, degree, or bootcamp — or skip this step for now.
                      </p>
                    </div>
                    <div className="space-y-3">
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                          School or program
                        </span>
                        <input
                          type="text"
                          value={school}
                          onChange={(e) => setSchool(e.target.value)}
                          placeholder="e.g. State University"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-stone-950 text-sm focus:outline-none focus:ring-2 focus:ring-[#1F4E46]"
                        />
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <label className="block sm:col-span-2 space-y-1">
                          <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                            Degree / major
                          </span>
                          <input
                            type="text"
                            value={degree}
                            onChange={(e) => setDegree(e.target.value)}
                            placeholder="e.g. B.S. Computer Science"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-stone-950 text-sm focus:outline-none focus:ring-2 focus:ring-[#1F4E46]"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                            Grad year
                          </span>
                          <input
                            type="text"
                            value={year}
                            onChange={(e) => setYear(e.target.value)}
                            placeholder="e.g. 2025"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-stone-950 text-sm focus:outline-none focus:ring-2 focus:ring-[#1F4E46]"
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                )}

                {step === 4 && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-sm font-bold">Pick a few skills or tools you know</h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        Tap suggestions for {targetRole || "your role"} or add your own below.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {Array.from(new Set([...suggestedSkills, ...skills])).map((skill) => {
                        const selected = skills.includes(skill);
                        return (
                          <motion.button
                            whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                            type="button"
                            key={skill}
                            onClick={() => toggleSkill(skill)}
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold border flex items-center gap-1 cursor-pointer transition-colors ${
                              selected
                                ? "bg-[#1F4E46] border-[#1F4E46] text-white dark:bg-[#4D9A89] dark:border-[#4D9A89] dark:text-[#111110]"
                                : "border-stone-200 dark:border-white/15 hover:bg-stone-100 dark:hover:bg-white/10"
                            }`}
                          >
                            {selected && <Check className="w-3 h-3" />}
                            {skill}
                          </motion.button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={customSkill}
                        onChange={(e) => setCustomSkill(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addCustomSkill();
                          }
                        }}
                        placeholder="Add another skill (press Enter)"
                        className="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-stone-950 text-xs focus:outline-none focus:ring-2 focus:ring-[#1F4E46]"
                      />
                      <button
                        type="button"
                        onClick={addCustomSkill}
                        className="tactile-btn px-4 py-2.5 rounded-xl bg-stone-900 dark:bg-white text-white dark:text-stone-900 text-xs font-bold cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                )}

                {step === 5 && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-sm font-bold">Contact details &amp; starter style</h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        Everything here is optional — you can edit it anytime in Studio.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Email (optional)"
                        className="px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-stone-950 text-xs focus:outline-none focus:ring-2 focus:ring-[#1F4E46]"
                      />
                      <input
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="City, Country (optional)"
                        className="px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-stone-950 text-xs focus:outline-none focus:ring-2 focus:ring-[#1F4E46]"
                      />
                    </div>

                    <input
                      type="url"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="Portfolio or LinkedIn URL (optional)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-stone-950 text-xs focus:outline-none focus:ring-2 focus:ring-[#1F4E46]"
                    />

                    <div className="space-y-2">
                      <span className="text-xs font-semibold text-stone-700 dark:text-stone-300 block">
                        Starter template
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {TEMPLATE_CHOICES.map((tpl) => {
                          const active = template === tpl.id;
                          return (
                            <motion.button
                              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                              type="button"
                              key={tpl.id}
                              onClick={() => setTemplate(tpl.id)}
                              className="relative p-3 rounded-2xl border border-stone-200/80 dark:border-white/10 text-left cursor-pointer hover:bg-stone-50 dark:hover:bg-white/5 transition-colors"
                            >
                              {active && (
                                <motion.span
                                  layoutId="wizard-template-ring"
                                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                                  className="absolute inset-0 rounded-2xl border-2 border-[#1F4E46] dark:border-[#4D9A89] bg-[#F1F6F4] dark:bg-[#162320] pointer-events-none"
                                />
                              )}
                              <div className="relative z-10 text-xs font-bold">{tpl.label}</div>
                              <div className="relative z-10 text-[11px] text-stone-500 dark:text-stone-400">
                                {tpl.hint}
                              </div>
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded-2xl p-3 bg-stone-50 dark:bg-white/5 border border-stone-200/70 dark:border-white/10 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#1F4E46] dark:text-[#7CC5B4]">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {quota.remaining}/{quota.limit} free AI drafts left today — instant local
                          fallback always available
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        Answers are sent once to a free open-source model to polish wording and are
                        never stored. No API key needed.
                      </p>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer Controls */}
        <div className="px-5 py-3.5 border-t border-stone-200/80 dark:border-white/10 flex items-center justify-between gap-2 shrink-0 bg-stone-50/70 dark:bg-stone-950/60">
          <button
            type="button"
            disabled={step === 1 || isGenerating}
            onClick={() => goToStep(step - 1)}
            className="tactile-btn px-3.5 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-white/10 flex items-center gap-1.5 cursor-pointer disabled:opacity-35"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>

          <div className="flex items-center gap-2">
            {step >= 2 && step <= 4 && !isGenerating && (
              <button
                type="button"
                onClick={() => goToStep(step + 1)}
                className="tactile-btn px-3 py-2 rounded-xl text-xs font-semibold text-stone-500 hover:text-stone-800 dark:hover:text-white cursor-pointer"
              >
                Skip
              </button>
            )}

            {step < TOTAL_STEPS ? (
              <button
                type="button"
                disabled={(step === 1 && !canAdvanceStep1) || isGenerating}
                onClick={() => goToStep(step + 1)}
                className="tactile-btn px-4 py-2 rounded-xl bg-[#1F4E46] hover:bg-[#183F38] dark:bg-[#4D9A89] dark:text-[#111110] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                Next <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isGenerating}
                onClick={handleGenerate}
                className="tactile-btn px-4 py-2 rounded-xl bg-[#1F4E46] hover:bg-[#183F38] dark:bg-[#4D9A89] dark:text-[#111110] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {isGenerating ? "Drafting..." : "Build Starter Pack"}
              </button>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
