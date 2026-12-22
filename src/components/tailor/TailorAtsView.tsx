import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Loader2,
  Sparkles,
  Target,
} from "lucide-react";
import { useAppStore } from "../../lib/store";
import { analyzeJobMatchOffline, analyzeResumeOffline } from "../../lib/atsEngine";
import { tailorResumeData } from "../../lib/gemini";
import { ResumeData } from "../../types";

export default function TailorAtsView() {
  const {
    currentResume,
    settings,
    updateResumeData,
    duplicateAsVariant,
    addToast,
  } = useAppStore();

  const [jobDescription, setJobDescription] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [isTailoring, setIsTailoring] = useState(false);
  const [tailoredPreview, setTailoredPreview] = useState<ResumeData | null>(null);

  const offlineResumeAnalysis = useMemo(
    () => (currentResume ? analyzeResumeOffline(currentResume.resumeData) : null),
    [currentResume]
  );

  const heatmap = useMemo(() => {
    if (!currentResume || !jobDescription.trim()) return null;
    return analyzeJobMatchOffline(currentResume.resumeData, jobDescription);
  }, [currentResume, jobDescription]);

  if (!currentResume || !offlineResumeAnalysis) return null;

  const hasGeminiKey = Boolean(
    settings.geminiApiKey?.trim() || settings.geminiApiKeys?.some((k) => k.trim())
  );

  const handleAiTailor = async () => {
    if (!jobDescription.trim()) {
      addToast("Paste a job description first.", "warning");
      return;
    }
    setIsTailoring(true);
    try {
      const tailored = await tailorResumeData(currentResume.resumeData, jobDescription);
      setTailoredPreview(tailored);
      addToast("AI tailored draft ready — review changes below.", "success");
    } catch (err: any) {
      addToast(err?.message || "AI tailoring failed.", "error");
    } finally {
      setIsTailoring(false);
    }
  };

  const handleApplyAllTailored = () => {
    if (!tailoredPreview) return;
    updateResumeData(() => tailoredPreview);
    setTailoredPreview(null);
    addToast("Applied tailored changes to active resume.", "success");
  };

  const handleSaveAsNewVariant = async () => {
    const label = targetRole.trim() || "Tailored Variant";
    const variant = await duplicateAsVariant(
      currentResume.id,
      `${currentResume.name} — ${label}`,
      label
    );
    if (variant && tailoredPreview) {
      useAppStore.getState().updateResumeData(() => tailoredPreview, false);
      setTailoredPreview(null);
    }
    addToast(`Created variant "${label}".`, "success");
  };

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden">
      <div className="w-full max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 pb-28 lg:pb-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Target className="w-6 h-6 text-[#1F4E46] dark:text-[#4D9A89]" />
            Job Tailoring & ATS Keyword Heatmap
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Works 100% offline with instant keyword gap analysis — plus optional Gemini BYOK rewriting.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
            Base ATS Score: {offlineResumeAnalysis.atsScore}/100
          </span>
        </div>
      </div>

      {/* Input Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-3xl p-5 border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/80 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Target Job Description
            </label>
            <input
              type="text"
              placeholder="Role label (e.g. Stripe Staff SWE)"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950 text-xs"
            />
          </div>

          <textarea
            rows={10}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste the job description here to compute an instant offline keyword heatmap..."
            className="w-full p-3.5 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-slate-950/60 text-sm focus:border-blue-500 focus:outline-none"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleSaveAsNewVariant}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> Save as Variant
            </button>

            <button
              onClick={handleAiTailor}
              disabled={!hasGeminiKey || isTailoring || !jobDescription.trim()}
              className="px-4 py-2.5 rounded-xl bg-[#1F4E46] dark:bg-[#4D9A89] dark:text-[#111110] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
            >
              {isTailoring ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {hasGeminiKey
                ? isTailoring
                  ? "Tailoring..."
                  : "AI Auto-Tailor (Gemini)"
                : "Add Gemini Key for AI Tailor"}
            </button>
          </div>
        </div>

        {/* Offline Heatmap & ATS Checklist */}
        <div className="rounded-3xl p-5 border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/80 space-y-4">
          {heatmap ? (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Instant Keyword Match
                </h2>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                    heatmap.matchScore >= 70
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  {heatmap.matchScore}% Match
                </span>
              </div>

              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1.5">
                  Matched Keywords ({heatmap.matchedKeywords.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {heatmap.matchedKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="px-2.5 py-1 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
                    >
                      {kw}
                    </span>
                  ))}
                  {heatmap.matchedKeywords.length === 0 && (
                    <span className="text-xs text-slate-400">No keyword matches yet.</span>
                  )}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1.5">
                  Missing / Gap Keywords ({heatmap.missingKeywords.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {heatmap.missingKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-semibold"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-white/10 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  ATS Readiness Checklist
                </div>
                {heatmap.atsChecklist.map((item) => (
                  <div key={item.label} className="flex items-start gap-2 text-xs">
                    {item.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {item.label}:
                      </span>{" "}
                      <span className="text-slate-600 dark:text-slate-400">{item.tip}</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Offline ATS Breakdown
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                {offlineResumeAnalysis.sectionScores?.map((s) => (
                  <div
                    key={s.sectionName}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-white/10"
                  >
                    <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {s.sectionName}
                    </div>
                    <div className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {s.score}%
                    </div>
                  </div>
                ))}
              </div>
              {offlineResumeAnalysis.suggestions.length > 0 && (
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                  {offlineResumeAnalysis.suggestions.map((sug, i) => (
                    <li key={i}>{sug}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Tailored Side-by-Side Diff (ID-Preserving!) */}
      {tailoredPreview && (
        <div className="rounded-3xl p-5 border-2 border-blue-500/40 bg-white dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              AI Tailored Diff Preview
            </h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setTailoredPreview(null)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold cursor-pointer"
              >
                Discard
              </button>
              <button
                onClick={handleApplyAllTailored}
                className="px-4 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer"
              >
                Apply to Current Resume
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60">
              <div className="font-bold text-slate-500 mb-1">Current Summary</div>
              <p className="text-slate-700 dark:text-slate-300">
                {currentResume.resumeData.personalInfo.summary}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
              <div className="font-bold text-blue-700 dark:text-blue-300 mb-1">
                Tailored Summary
              </div>
              <p className="text-slate-900 dark:text-slate-100">
                {tailoredPreview.personalInfo.summary}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {tailoredPreview.experience.map((sugExp) => {
              const orig = currentResume.resumeData.experience.find(
                (e) => e.id === sugExp.id
              );
              if (!orig || orig.description === sugExp.description) return null;
              return (
                <div
                  key={sugExp.id}
                  className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs"
                >
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 whitespace-pre-line">
                    <div className="font-bold text-slate-500 mb-1">
                      {orig.position} @ {orig.company} (Current)
                    </div>
                    {orig.description}
                  </div>
                  <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800 whitespace-pre-line">
                    <div className="font-bold text-emerald-700 dark:text-emerald-300 mb-1">
                      {sugExp.position} @ {sugExp.company} (Tailored)
                    </div>
                    {sugExp.description}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
