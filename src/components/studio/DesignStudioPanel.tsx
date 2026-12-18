import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  History,
  Palette,
  RotateCcw,
  Save,
} from "lucide-react";
import { DensityMode, FontPairing, PaperSize, Resume, TemplateId } from "../../types";
import { useAppStore } from "../../lib/store";
import { DEFAULT_DESIGN_CONFIG, DEFAULT_SECTION_ORDER } from "../../lib/utils";

const TEMPLATES: { id: TemplateId; name: string; tag: string }[] = [
  { id: "modern", name: "Modern Split", tag: "2-Col" },
  { id: "minimalist", name: "Swiss Minimal", tag: "Clean" },
  { id: "executive", name: "Executive", tag: "Serif" },
  { id: "creative", name: "Creative Rail", tag: "Sidebar" },
  { id: "ats-pro", name: "ATS Pro", tag: "1-Col" },
  { id: "academic", name: "Academic CV", tag: "Edu-First" },
  { id: "compact-tech", name: "Compact Tech", tag: "Dense" },
  { id: "editorial", name: "Editorial", tag: "Asymmetric" },
];

const ACCENT_COLORS = [
  { name: "Navy", hex: "#1E3A5F" },
  { name: "Royal", hex: "#2563EB" },
  { name: "Emerald", hex: "#0F766E" },
  { name: "Slate", hex: "#334155" },
  { name: "Burgundy", hex: "#881337" },
  { name: "Indigo", hex: "#4338CA" },
];

const SECTION_LABELS: Record<string, string> = {
  experience: "Experience",
  projects: "Projects",
  skills: "Skills",
  education: "Education",
  certifications: "Certifications",
  awards: "Awards & Honors",
  languages: "Languages",
  volunteer: "Volunteer Work",
};

interface DesignStudioPanelProps {
  resume: Resume;
}

export default function DesignStudioPanel({ resume }: DesignStudioPanelProps) {
  const {
    updateResumeMeta,
    updateDesign,
    updateResumeData,
    saveSnapshot,
    restoreSnapshot,
    addToast,
  } = useAppStore();
  const design = resume.design || DEFAULT_DESIGN_CONFIG;
  const order = resume.resumeData.sectionOrder?.length
    ? resume.resumeData.sectionOrder
    : DEFAULT_SECTION_ORDER;

  const [snapshotLabel, setSnapshotLabel] = useState("");

  const moveSection = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= order.length) return;
    const next = [...order];
    [next[idx], next[nextIdx]] = [next[nextIdx], next[idx]];
    updateResumeData((prev) => ({ ...prev, sectionOrder: next }));
  };

  const handleSaveSnapshot = async () => {
    const label = snapshotLabel.trim() || `v${(resume.snapshots?.length || 0) + 1} Snapshot`;
    await saveSnapshot(label);
    setSnapshotLabel("");
    addToast(`Saved snapshot "${label}".`, "success");
  };

  return (
    <div className="space-y-6 text-sm">
      {/* Templates */}
      <div>
        <div className="flex items-center gap-2 mb-2.5">
          <Palette className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Typst Templates (8)
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {TEMPLATES.map((tpl) => {
            const active = resume.template === tpl.id;
            return (
              <button
                key={tpl.id}
                onClick={() => updateResumeMeta(resume.name, tpl.id)}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  active
                    ? "border-blue-600 bg-blue-50/70 dark:bg-blue-500/15 dark:border-blue-400"
                    : "border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 bg-white dark:bg-slate-900/50"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                    {tpl.name}
                  </span>
                  {active && <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />}
                </div>
                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  {tpl.tag}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Paper Size & Density */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
            Paper
          </label>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            {(["letter", "a4"] as PaperSize[]).map((size) => (
              <button
                key={size}
                onClick={() => updateDesign({ paperSize: size })}
                className={`py-1.5 rounded-lg text-xs font-semibold uppercase cursor-pointer ${
                  design.paperSize === size
                    ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                {size}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
            Density
          </label>
          <select
            value={design.density}
            onChange={(e) => updateDesign({ density: e.target.value as DensityMode })}
            className="w-full h-[34px] px-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100"
          >
            <option value="compact">Compact</option>
            <option value="balanced">Balanced</option>
            <option value="spacious">Spacious</option>
          </select>
        </div>
      </div>

      {/* Typography Pairing */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
          Typography Pairing
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { id: "modern", label: "Modern Sans" },
              { id: "editorial", label: "Editorial Mix" },
              { id: "classic", label: "Classic Serif" },
              { id: "mono", label: "Tech Mono" },
            ] as { id: FontPairing; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              onClick={() => updateDesign({ fontPairing: f.id })}
              className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                design.fontPairing === f.id
                  ? "border-blue-600 bg-blue-50/70 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300"
                  : "border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Accent Color */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
          Accent Color
        </label>
        <div className="flex items-center gap-2 flex-wrap">
          {ACCENT_COLORS.map((c) => (
            <button
              key={c.hex}
              title={c.name}
              aria-label={`Accent color ${c.name}`}
              onClick={() => updateDesign({ accentColor: c.hex })}
              style={{ backgroundColor: c.hex }}
              className={`w-7 h-7 rounded-full cursor-pointer flex items-center justify-center transition-transform ${
                design.accentColor.toLowerCase() === c.hex.toLowerCase()
                  ? "ring-2 ring-offset-2 ring-blue-500 scale-110"
                  : "hover:scale-105"
              }`}
            >
              {design.accentColor.toLowerCase() === c.hex.toLowerCase() && (
                <Check className="w-3.5 h-3.5 text-white" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Section Order */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
          Section Order
        </label>
        <div className="space-y-1.5">
          {order.map((secId, idx) => (
            <div
              key={secId}
              className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10"
            >
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {SECTION_LABELS[secId] || secId}
              </span>
              <div className="flex items-center gap-1">
                <button
                  disabled={idx === 0}
                  onClick={() => moveSection(idx, -1)}
                  aria-label={`Move ${secId} up`}
                  className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  disabled={idx === order.length - 1}
                  onClick={() => moveSection(idx, 1)}
                  aria-label={`Move ${secId} down`}
                  className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Optional Declaration Footer */}
      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 space-y-2">
        <label className="flex items-center justify-between cursor-pointer">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Include Declaration Footer
          </span>
          <input
            type="checkbox"
            checked={design.showDeclaration}
            onChange={(e) => updateDesign({ showDeclaration: e.target.checked })}
            className="w-4 h-4 accent-blue-600 rounded"
          />
        </label>
        {design.showDeclaration && (
          <textarea
            rows={2}
            value={design.declarationText}
            onChange={(e) => updateDesign({ declarationText: e.target.value })}
            className="w-full p-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950 text-xs"
          />
        )}
      </div>

      {/* Version Snapshots */}
      <div className="pt-2 border-t border-slate-200 dark:border-white/10 space-y-2.5">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-slate-500" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Version Snapshots
          </h3>
        </div>
        <div className="flex gap-1.5">
          <input
            type="text"
            placeholder="e.g. Before Stripe edit"
            value={snapshotLabel}
            onChange={(e) => setSnapshotLabel(e.target.value)}
            className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 text-xs"
          />
          <button
            onClick={handleSaveSnapshot}
            className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save
          </button>
        </div>
        {(resume.snapshots || []).length > 0 && (
          <div className="space-y-1.5 max-h-40 overflow-auto">
            {resume.snapshots!.map((snap) => (
              <div
                key={snap.id}
                className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/50 text-xs"
              >
                <div className="truncate">
                  <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {snap.label}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {new Date(snap.createdAt).toLocaleString()}
                  </div>
                </div>
                <button
                  onClick={() => {
                    restoreSnapshot(snap.id);
                    addToast(`Restored "${snap.label}".`, "info");
                  }}
                  className="px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  Restore
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
