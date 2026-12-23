import React, { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  History,
  Palette,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { DensityMode, FontPairing, PaperSize, Resume, TemplateId } from "../../types";
import { useAppStore } from "../../lib/store";
import {
  cropImageToSquareDataUrl,
  DEFAULT_DESIGN_CONFIG,
  DEFAULT_SECTION_ORDER,
  TEMPLATE_DEFAULT_FONTS,
  templateSupportsPhoto,
} from "../../lib/utils";

const TEMPLATES: { id: TemplateId; name: string; tag: string }[] = [
  { id: "modern", name: "Modern Split", tag: "2-Col" },
  { id: "portrait-pro", name: "Portrait 1:1", tag: "Photo" },
  { id: "ats-pro", name: "ATS Pro", tag: "Strict 1-Col" },
  { id: "minimalist", name: "Swiss Grid", tag: "Timeline" },
  { id: "executive", name: "Executive", tag: "Serif" },
  { id: "creative", name: "Creative Rail", tag: "Sidebar" },
  { id: "academic", name: "Academic CV", tag: "Edu-First" },
  { id: "compact-tech", name: "Compact Tech", tag: "Mono" },
  { id: "editorial", name: "Editorial", tag: "Magazine" },
  { id: "jakes-resume", name: "Jake's Resume", tag: "Tech 1-Col" },
  { id: "harvard", name: "Harvard Classic", tag: "Finance" },
  { id: "banner-pro", name: "Bold Banner", tag: "Visual" },
  { id: "dark-sidebar", name: "Dark Sidebar", tag: "Design" },
];

const ACCENT_COLORS = [
  { name: "Deep Pine", hex: "#1F4E46" },
  { name: "Espresso Ink", hex: "#1A1917" },
  { name: "Terracotta", hex: "#9A5B3C" },
  { name: "Midnight Navy", hex: "#1E3A5F" },
  { name: "Oxblood", hex: "#7F1D1D" },
  { name: "Graphite", hex: "#3F3F46" },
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
  const photoInputRef = useRef<HTMLInputElement>(null);

  const handleSelectTemplate = (tplId: TemplateId) => {
    updateResumeMeta(resume.name, tplId);
    updateDesign({ fontPairing: TEMPLATE_DEFAULT_FONTS[tplId] });
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const squareDataUrl = await cropImageToSquareDataUrl(file, 400);
      updateResumeData((prev) => ({
        ...prev,
        personalInfo: { ...prev.personalInfo, photo: squareDataUrl },
      }));
      addToast("1:1 portrait photo updated.", "success");
    } catch (err: any) {
      addToast(err?.message || "Could not process image.", "error");
    }
  };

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
          <Palette className="w-4 h-4 text-[#1F4E46] dark:text-[#4D9A89]" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            Typst Templates ({TEMPLATES.length})
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {TEMPLATES.map((tpl) => {
            const active = resume.template === tpl.id;
            return (
              <button
                key={tpl.id}
                onClick={() => handleSelectTemplate(tpl.id)}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  active
                    ? "border-[#1F4E46] bg-[#1F4E46]/8 dark:bg-[#4D9A89]/15 dark:border-[#4D9A89]"
                    : "border-stone-200 dark:border-white/10 hover:border-stone-300 dark:hover:border-white/20 bg-white dark:bg-stone-900/50"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-semibold text-xs text-stone-900 dark:text-stone-100 truncate">
                    {tpl.name}
                  </span>
                  {active && (
                    <Check className="w-3.5 h-3.5 text-[#1F4E46] dark:text-[#4D9A89] shrink-0" />
                  )}
                </div>
                <span className="text-[10px] font-medium text-stone-500 dark:text-stone-400">
                  {tpl.tag}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1:1 Portrait Photo */}
      {templateSupportsPhoto(resume.template) && (
      <div className="p-3 rounded-2xl border border-stone-200 dark:border-white/10 bg-stone-50/70 dark:bg-stone-900/50 flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl overflow-hidden bg-stone-200 dark:bg-stone-800 shrink-0 flex items-center justify-center border border-stone-300/70 dark:border-white/10">
          {resume.resumeData.personalInfo.photo ? (
            <img
              src={resume.resumeData.personalInfo.photo}
              alt="1:1 Portrait"
              className="w-full h-full object-cover"
            />
          ) : (
            <Camera className="w-5 h-5 text-stone-400" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs font-bold text-stone-900 dark:text-stone-100">
            1:1 Portrait Photo
          </div>
          <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
            Used in photo-enabled templates
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            className="px-2.5 py-1.5 rounded-lg bg-[#1F4E46] dark:bg-[#4D9A89] dark:text-[#111110] text-white text-xs font-bold cursor-pointer"
          >
            {resume.resumeData.personalInfo.photo ? "Change" : "Upload"}
          </button>
          {resume.resumeData.personalInfo.photo && (
            <button
              type="button"
              aria-label="Remove portrait photo"
              onClick={() =>
                updateResumeData((prev) => ({
                  ...prev,
                  personalInfo: { ...prev.personalInfo, photo: undefined },
                }))
              }
              className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handlePhotoSelect}
        />
      </div>
      )}

      {/* Paper Size & Density */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">
            Paper
          </label>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-stone-800">
            {(["letter", "a4"] as PaperSize[]).map((size) => (
              <button
                key={size}
                onClick={() => updateDesign({ paperSize: size })}
                className={`py-1.5 rounded-lg text-xs font-semibold uppercase cursor-pointer ${
                  design.paperSize === size
                    ? "bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-2xs"
                    : "text-stone-600 dark:text-stone-300"
                }`}
              >
                {size}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">
            Density
          </label>
          <select
            value={design.density}
            onChange={(e) => updateDesign({ density: e.target.value as DensityMode })}
            className="w-full h-[34px] px-2.5 rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-800 dark:text-stone-100"
          >
            <option value="compact">Compact</option>
            <option value="balanced">Balanced</option>
            <option value="spacious">Spacious</option>
          </select>
        </div>
      </div>

      {/* Typography Pairing */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">
          Typography Pairing
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { id: "modern", label: "Inter Clean" },
              { id: "jakarta", label: "Plus Jakarta" },
              { id: "editorial", label: "Lora + Inter" },
              { id: "classic", label: "Lora Serif" },
              { id: "mono", label: "JetBrains Mono" },
            ] as { id: FontPairing; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              onClick={() => updateDesign({ fontPairing: f.id })}
              className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                design.fontPairing === f.id
                  ? "border-[#1F4E46] bg-[#1F4E46]/10 text-[#1F4E46] dark:border-[#4D9A89] dark:bg-[#4D9A89]/15 dark:text-[#4D9A89]"
                  : "border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Accent Color */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-2">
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
                  ? "ring-2 ring-offset-2 ring-[#1F4E46] dark:ring-[#4D9A89] scale-110"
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
        <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-2">
          Section Order
        </label>
        <div className="space-y-1.5">
          {order.map((secId, idx) => (
            <div
              key={secId}
              className="flex items-center justify-between px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200/80 dark:border-white/10"
            >
              <span className="text-xs font-semibold text-stone-800 dark:text-stone-200">
                {SECTION_LABELS[secId] || secId}
              </span>
              <div className="flex items-center gap-1">
                <button
                  disabled={idx === 0}
                  onClick={() => moveSection(idx, -1)}
                  aria-label={`Move ${secId} up`}
                  className="p-1 rounded-lg hover:bg-stone-200 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  disabled={idx === order.length - 1}
                  onClick={() => moveSection(idx, 1)}
                  aria-label={`Move ${secId} down`}
                  className="p-1 rounded-lg hover:bg-stone-200 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Optional Declaration Footer */}
      <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200/80 dark:border-white/10 space-y-2">
        <label className="flex items-center justify-between cursor-pointer">
          <span className="text-xs font-semibold text-stone-800 dark:text-stone-200">
            Include Declaration Footer
          </span>
          <input
            type="checkbox"
            checked={design.showDeclaration}
            onChange={(e) => updateDesign({ showDeclaration: e.target.checked })}
            className="w-4 h-4 accent-[#1F4E46] rounded"
          />
        </label>
        {design.showDeclaration && (
          <textarea
            rows={2}
            value={design.declarationText}
            onChange={(e) => updateDesign({ declarationText: e.target.value })}
            className="w-full p-2 rounded-lg border border-stone-200 dark:border-white/10 bg-white dark:bg-stone-950 text-xs"
          />
        )}
      </div>

      {/* Version Snapshots */}
      <div className="pt-2 border-t border-stone-200 dark:border-white/10 space-y-2.5">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-stone-500" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            Version Snapshots
          </h3>
        </div>
        <div className="flex gap-1.5">
          <input
            type="text"
            placeholder="e.g. Before Stripe edit"
            value={snapshotLabel}
            onChange={(e) => setSnapshotLabel(e.target.value)}
            className="flex-1 px-2.5 py-1.5 rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-stone-900 text-xs"
          />
          <button
            onClick={handleSaveSnapshot}
            className="px-3 py-1.5 rounded-xl bg-[#1F4E46] dark:bg-[#4D9A89] dark:text-[#111110] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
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
                className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-stone-50 dark:bg-stone-900/50 text-xs"
              >
                <div className="truncate">
                  <div className="font-semibold text-stone-800 dark:text-stone-200 truncate">
                    {snap.label}
                  </div>
                  <div className="text-[10px] text-stone-500">
                    {new Date(snap.createdAt).toLocaleString()}
                  </div>
                </div>
                <button
                  onClick={() => {
                    restoreSnapshot(snap.id);
                    addToast(`Restored "${snap.label}".`, "info");
                  }}
                  className="px-2 py-1 rounded-lg bg-[#1F4E46]/10 dark:bg-[#4D9A89]/15 text-[#1F4E46] dark:text-[#4D9A89] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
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
