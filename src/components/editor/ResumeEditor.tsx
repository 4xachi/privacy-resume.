import React, { useEffect, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  Award,
  BadgeCheck,
  Briefcase,
  Camera,
  Check,
  ChevronDown,
  Code,
  FolderGit,
  Globe2,
  GraduationCap,
  Heart,
  Plus,
  Redo2,
  Trash2,
  Undo2,
  User,
} from "lucide-react";
import { useAppStore } from "../../lib/store";
import { cropImageToSquareDataUrl, generateId, templateSupportsPhoto } from "../../lib/utils";
import { auditBullets } from "../../lib/atsEngine";
import { rewriteBullets } from "../../lib/gemini";

const SECTIONS = [
  { id: "personal", label: "Header", icon: User },
  { id: "experience", label: "Experience", icon: Briefcase },
  { id: "education", label: "Education", icon: GraduationCap },
  { id: "skills", label: "Skills", icon: Code },
  { id: "projects", label: "Projects", icon: FolderGit },
  { id: "certifications", label: "Certs", icon: BadgeCheck },
  { id: "awards", label: "Awards", icon: Award },
  { id: "languages", label: "Languages", icon: Globe2 },
  { id: "volunteer", label: "Volunteer", icon: Heart },
];

const inputClass =
  "w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/70 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none transition-colors";

const labelClass =
  "block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1";

export default function ResumeEditor() {
  const {
    currentResume,
    activeEditorTab,
    setActiveEditorTab,
    updateResumeData,
    undo,
    redo,
    canUndo,
    canRedo,
    settings,
    addToast,
  } = useAppStore(
    useShallow((s) => ({
      currentResume: s.currentResume,
      activeEditorTab: s.activeEditorTab,
      setActiveEditorTab: s.setActiveEditorTab,
      updateResumeData: s.updateResumeData,
      undo: s.undo,
      redo: s.redo,
      canUndo: s.past.length > 0,
      canRedo: s.future.length > 0,
      settings: s.settings,
      addToast: s.addToast,
    }))
  );

  const [rewritingId, setRewritingId] = useState<string | null>(null);
  const [skillDrafts, setSkillDrafts] = useState<Record<string, string>>({});
  const [sectionMenuOpen, setSectionMenuOpen] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const sectionMenuRef = useRef<HTMLDivElement>(null);
  const sectionTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!sectionMenuOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (sectionMenuRef.current && !sectionMenuRef.current.contains(e.target as Node)) {
        setSectionMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSectionMenuOpen(false);
        sectionTriggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [sectionMenuOpen]);

  const bulletAudit = useMemo(
    () => (currentResume ? auditBullets(currentResume.resumeData) : { quantifiedRatio: 0 }),
    [currentResume?.resumeData]
  );

  // Hook-safe early return AFTER all hooks
  if (!currentResume) return null;

  const activeSectionIndex = Math.max(
    0,
    SECTIONS.findIndex((s) => s.id === activeEditorTab)
  );
  const activeSection = SECTIONS[activeSectionIndex];
  const ActiveSectionIcon = activeSection.icon;

  const getSectionCount = (id: string): number => {
    const rd = currentResume.resumeData;
    switch (id) {
      case "experience":
        return rd.experience.length;
      case "education":
        return rd.education.length;
      case "skills":
        return rd.skills.reduce((sum, g) => sum + g.skills.length, 0);
      case "projects":
        return rd.projects.length;
      case "certifications":
        return rd.certifications.length;
      case "awards":
        return rd.awards.length;
      case "languages":
        return rd.languages.length;
      case "volunteer":
        return rd.volunteer.length;
      default:
        return 0;
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const squareDataUrl = await cropImageToSquareDataUrl(file, 400);
      updateResumeData((prev) => ({
        ...prev,
        personalInfo: { ...prev.personalInfo, photo: squareDataUrl },
      }));
      addToast("1:1 portrait photo uploaded.", "success");
    } catch (err: any) {
      addToast(err?.message || "Failed to load image.", "error");
    }
  };

  const data = currentResume.resumeData;
  const hasGeminiKey = Boolean(
    settings.geminiApiKey?.trim() || settings.geminiApiKeys?.some((k) => k.trim())
  );

  const handleAiRewriteExp = async (expId: string, bullets: string, role: string) => {
    if (!bullets.trim()) return;
    setRewritingId(expId);
    try {
      const improved = await rewriteBullets(bullets, role);
      updateResumeData((prev) => ({
        ...prev,
        experience: prev.experience.map((e) =>
          e.id === expId ? { ...e, description: improved } : e
        ),
      }));
      addToast("Bullets polished with XYZ impact phrasing.", "success");
    } catch (err: any) {
      addToast(err?.message || "AI rewrite failed.", "error");
    } finally {
      setRewritingId(null);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white/70 dark:bg-slate-950/60">
      {/* Top Toolbar: Undo/Redo + Impact Meter */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200/80 dark:border-white/10">
        <div className="flex items-center gap-1.5">
          <button
            onClick={undo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="w-9 h-9 rounded-xl flex items-center justify-center border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={redo}
            disabled={!canRedo}
            title="Redo (Ctrl+Shift+Z)"
            aria-label="Redo"
            className="w-9 h-9 rounded-xl flex items-center justify-center border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/8 text-slate-700 dark:text-slate-200 font-semibold">
            Metrics: {bulletAudit.quantifiedRatio}%
          </span>
          <span
            className={`px-2.5 py-1 rounded-full font-bold ${
              currentResume.atsScore >= 80
                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
            }`}
          >
            ATS {currentResume.atsScore}
          </span>
        </div>
      </div>

      {/* Unmistakable Section Select Dropdown */}
      <div
        ref={sectionMenuRef}
        className="relative px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--surface)] shrink-0"
      >
        <div className="flex items-center justify-between mb-1.5 px-0.5">
          <span
            id="editing-section-label"
            className="text-[11px] font-medium text-[var(--ink-muted)]"
          >
            Editing section
          </span>
          <span className="text-[11px] font-medium text-[var(--ink-muted)] tabular-nums">
            {activeSectionIndex + 1} of {SECTIONS.length}
          </span>
        </div>

        <button
          ref={sectionTriggerRef}
          type="button"
          onClick={() => setSectionMenuOpen((open) => !open)}
          aria-haspopup="listbox"
          aria-expanded={sectionMenuOpen}
          aria-labelledby="editing-section-label editing-section-value"
          className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--surface)] border border-stone-300 dark:border-white/20 hover:border-[#1F4E46]/65 dark:hover:border-[#4D9A89]/70 text-left shadow-xs min-h-[44px] transition-colors cursor-pointer"
        >
          <span
            id="editing-section-value"
            className="flex items-center gap-2.5 min-w-0 text-sm font-semibold text-[var(--ink)]"
          >
            <ActiveSectionIcon className="w-4 h-4 shrink-0 text-[#1F4E46] dark:text-[#4D9A89]" />
            <span className="truncate">{activeSection.label}</span>
          </span>
          <span className="flex items-center gap-2 pl-3 border-l border-[var(--border-subtle)] shrink-0 text-[var(--ink)]">
            <span className="hidden sm:inline text-xs font-medium text-[var(--ink-muted)]">
              Switch
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-150 ${sectionMenuOpen ? "rotate-180" : ""}`}
            />
          </span>
        </button>

        {sectionMenuOpen && (
          <div
            role="listbox"
            aria-label="Resume sections"
            className="absolute left-4 right-4 top-[calc(100%-6px)] z-40 rounded-xl bg-[var(--surface)] border border-stone-200 dark:border-white/15 shadow-xl p-1.5 space-y-0.5 max-h-[60vh] overflow-y-auto"
          >
            {SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const active = activeEditorTab === sec.id;
              const count = getSectionCount(sec.id);
              return (
                <button
                  key={sec.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    setActiveEditorTab(sec.id);
                    setSectionMenuOpen(false);
                    sectionTriggerRef.current?.focus();
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer min-h-[40px] ${
                    active
                      ? "bg-[#1F4E46] text-white dark:bg-[#4D9A89] dark:text-[#111110]"
                      : "text-[var(--ink)] hover:bg-stone-100 dark:hover:bg-white/10"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0 opacity-85" />
                    <span className="truncate">{sec.label}</span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0">
                    {count > 0 && (
                      <span
                        className={`text-[11px] font-medium tabular-nums ${
                          active
                            ? "text-white/80 dark:text-[#111110]/75"
                            : "text-[var(--ink-muted)]"
                        }`}
                      >
                        {count}
                      </span>
                    )}
                    {active && <Check className="w-3.5 h-3.5" />}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Form Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 pb-28 lg:pb-8 space-y-5">
        {activeEditorTab === "personal" && (
          <div className="space-y-4">
            {/* Image-Only 1:1 Portrait Uploader */}
            {templateSupportsPhoto(currentResume.template) && (
            <div className="p-3.5 rounded-2xl border border-stone-200 dark:border-white/10 bg-stone-50/70 dark:bg-stone-900/50 flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl overflow-hidden bg-stone-200 dark:bg-stone-800 shrink-0 flex items-center justify-center border border-stone-300/70 dark:border-white/10">
                {data.personalInfo.photo ? (
                  <img
                    src={data.personalInfo.photo}
                    alt="Portrait preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Camera className="w-6 h-6 text-stone-400" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold text-stone-900 dark:text-stone-100">
                  Profile Photo (1:1 Square)
                </div>
                <div className="text-[11px] text-stone-500 dark:text-stone-400">
                  Auto-cropped 1:1 for Portrait 1:1 & Creative Rail templates.
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-[#1F4E46] dark:bg-[#4D9A89] dark:text-[#111110] text-white text-xs font-bold cursor-pointer"
                >
                  {data.personalInfo.photo ? "Change" : "Upload Photo"}
                </button>
                {data.personalInfo.photo && (
                  <button
                    type="button"
                    aria-label="Remove photo"
                    onClick={() =>
                      updateResumeData((p) => ({
                        ...p,
                        personalInfo: { ...p.personalInfo, photo: undefined },
                      }))
                    }
                    className="p-2 rounded-xl text-stone-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePhotoUpload}
              />
            </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={labelClass}>Full Name</label>
                <input
                  className={inputClass}
                  value={data.personalInfo.fullName}
                  placeholder="Alex Rivera"
                  onChange={(e) =>
                    updateResumeData((p) => ({
                      ...p,
                      personalInfo: { ...p.personalInfo, fullName: e.target.value },
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Target Role / Headline</label>
                <input
                  className={inputClass}
                  value={data.personalInfo.title}
                  placeholder="Senior Full Stack Engineer"
                  onChange={(e) =>
                    updateResumeData((p) => ({
                      ...p,
                      personalInfo: { ...p.personalInfo, title: e.target.value },
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Email</label>
                <input
                  type="email"
                  className={inputClass}
                  value={data.personalInfo.email}
                  placeholder="alex@domain.com"
                  onChange={(e) =>
                    updateResumeData((p) => ({
                      ...p,
                      personalInfo: { ...p.personalInfo, email: e.target.value },
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Phone</label>
                <input
                  className={inputClass}
                  value={data.personalInfo.phone}
                  placeholder="+1 (555) 019-2834"
                  onChange={(e) =>
                    updateResumeData((p) => ({
                      ...p,
                      personalInfo: { ...p.personalInfo, phone: e.target.value },
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Location</label>
                <input
                  className={inputClass}
                  value={data.personalInfo.location}
                  placeholder="San Francisco, CA"
                  onChange={(e) =>
                    updateResumeData((p) => ({
                      ...p,
                      personalInfo: { ...p.personalInfo, location: e.target.value },
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Website / LinkedIn / GitHub</label>
                <input
                  className={inputClass}
                  value={data.personalInfo.website}
                  placeholder="https://alexrivera.dev"
                  onChange={(e) =>
                    updateResumeData((p) => ({
                      ...p,
                      personalInfo: { ...p.personalInfo, website: e.target.value },
                    }))
                  }
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>Professional Summary</label>
              <textarea
                rows={4}
                className={inputClass}
                value={data.personalInfo.summary}
                placeholder="2-3 concise sentences highlighting years of experience, core stack, and measurable impact..."
                onChange={(e) =>
                  updateResumeData((p) => ({
                    ...p,
                    personalInfo: { ...p.personalInfo, summary: e.target.value },
                  }))
                }
              />
            </div>
          </div>
        )}

        {activeEditorTab === "experience" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Work Experience ({data.experience.length})
              </h2>
              <button
                onClick={() =>
                  updateResumeData((p) => ({
                    ...p,
                    experience: [
                      {
                        id: generateId(),
                        company: "",
                        position: "",
                        location: "",
                        startDate: "",
                        endDate: "",
                        current: false,
                        description: "• ",
                      },
                      ...p.experience,
                    ],
                  }))
                }
                className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Role
              </button>
            </div>

            {data.experience.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/40 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                    <div>
                      <label className={labelClass}>Job Title</label>
                      <input
                        className={inputClass}
                        value={item.position}
                        placeholder="Senior Engineer"
                        onChange={(e) =>
                          updateResumeData((p) => ({
                            ...p,
                            experience: p.experience.map((x) =>
                              x.id === item.id ? { ...x, position: e.target.value } : x
                            ),
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Company</label>
                      <input
                        className={inputClass}
                        value={item.company}
                        placeholder="Acme Corp"
                        onChange={(e) =>
                          updateResumeData((p) => ({
                            ...p,
                            experience: p.experience.map((x) =>
                              x.id === item.id ? { ...x, company: e.target.value } : x
                            ),
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Start Date (YYYY-MM or text)</label>
                      <input
                        className={inputClass}
                        value={item.startDate}
                        placeholder="2023-01 or Jan 2023"
                        onChange={(e) =>
                          updateResumeData((p) => ({
                            ...p,
                            experience: p.experience.map((x) =>
                              x.id === item.id ? { ...x, startDate: e.target.value } : x
                            ),
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>End Date</label>
                      <div className="flex items-center gap-2">
                        <input
                          disabled={item.current}
                          className={`${inputClass} disabled:opacity-45`}
                          value={item.current ? "Present" : item.endDate}
                          placeholder="2025-06"
                          onChange={(e) =>
                            updateResumeData((p) => ({
                              ...p,
                              experience: p.experience.map((x) =>
                                x.id === item.id ? { ...x, endDate: e.target.value } : x
                              ),
                            }))
                          }
                        />
                        <label className="flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer">
                          <input
                            type="checkbox"
                            checked={item.current}
                            onChange={(e) =>
                              updateResumeData((p) => ({
                                ...p,
                                experience: p.experience.map((x) =>
                                  x.id === item.id ? { ...x, current: e.target.checked } : x
                                ),
                              }))
                            }
                          />
                          Current
                        </label>
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelClass}>Location</label>
                      <input
                        className={inputClass}
                        value={item.location}
                        placeholder="Remote / San Francisco, CA"
                        onChange={(e) =>
                          updateResumeData((p) => ({
                            ...p,
                            experience: p.experience.map((x) =>
                              x.id === item.id ? { ...x, location: e.target.value } : x
                            ),
                          }))
                        }
                      />
                    </div>
                  </div>

                  <button
                    onClick={() =>
                      updateResumeData((p) => ({
                        ...p,
                        experience: p.experience.filter((x) => x.id !== item.id),
                      }))
                    }
                    aria-label="Delete experience"
                    className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className={labelClass}>Achievements (one bullet per line)</label>
                    {hasGeminiKey && (
                      <button
                        disabled={rewritingId === item.id}
                        onClick={() =>
                          handleAiRewriteExp(item.id, item.description, item.position)
                        }
                        className="text-[11px] font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1 hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {rewritingId === item.id ? "Polishing..." : "Polish Bullets"}
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={4}
                    className={inputClass}
                    value={item.description}
                    placeholder="• Engineered X using Y, reducing latency by 35%..."
                    onChange={(e) =>
                      updateResumeData((p) => ({
                        ...p,
                        experience: p.experience.map((x) =>
                          x.id === item.id ? { ...x, description: e.target.value } : x
                        ),
                      }))
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {activeEditorTab === "education" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Education ({data.education.length})
              </h2>
              <button
                onClick={() =>
                  updateResumeData((p) => ({
                    ...p,
                    education: [
                      ...p.education,
                      {
                        id: generateId(),
                        school: "",
                        degree: "",
                        fieldOfStudy: "",
                        location: "",
                        startDate: "",
                        endDate: "",
                        current: false,
                        gpa: "",
                      },
                    ],
                  }))
                }
                className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Education
              </button>
            </div>

            {data.education.map((edu) => (
              <div
                key={edu.id}
                className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/40 space-y-3"
              >
                <div className="flex justify-between gap-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                    <div className="sm:col-span-2">
                      <label className={labelClass}>School / University</label>
                      <input
                        className={inputClass}
                        value={edu.school}
                        onChange={(e) =>
                          updateResumeData((p) => ({
                            ...p,
                            education: p.education.map((x) =>
                              x.id === edu.id ? { ...x, school: e.target.value } : x
                            ),
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Degree</label>
                      <input
                        className={inputClass}
                        value={edu.degree}
                        placeholder="Bachelor of Science"
                        onChange={(e) =>
                          updateResumeData((p) => ({
                            ...p,
                            education: p.education.map((x) =>
                              x.id === edu.id ? { ...x, degree: e.target.value } : x
                            ),
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Field of Study</label>
                      <input
                        className={inputClass}
                        value={edu.fieldOfStudy}
                        placeholder="Computer Science"
                        onChange={(e) =>
                          updateResumeData((p) => ({
                            ...p,
                            education: p.education.map((x) =>
                              x.id === edu.id ? { ...x, fieldOfStudy: e.target.value } : x
                            ),
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Start Year / Date</label>
                      <input
                        className={inputClass}
                        value={edu.startDate}
                        onChange={(e) =>
                          updateResumeData((p) => ({
                            ...p,
                            education: p.education.map((x) =>
                              x.id === edu.id ? { ...x, startDate: e.target.value } : x
                            ),
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>End Year / Date</label>
                      <input
                        className={inputClass}
                        value={edu.endDate}
                        onChange={(e) =>
                          updateResumeData((p) => ({
                            ...p,
                            education: p.education.map((x) =>
                              x.id === edu.id ? { ...x, endDate: e.target.value } : x
                            ),
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Location</label>
                      <input
                        className={inputClass}
                        value={edu.location}
                        onChange={(e) =>
                          updateResumeData((p) => ({
                            ...p,
                            education: p.education.map((x) =>
                              x.id === edu.id ? { ...x, location: e.target.value } : x
                            ),
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>GPA (Optional)</label>
                      <input
                        className={inputClass}
                        value={edu.gpa}
                        onChange={(e) =>
                          updateResumeData((p) => ({
                            ...p,
                            education: p.education.map((x) =>
                              x.id === edu.id ? { ...x, gpa: e.target.value } : x
                            ),
                          }))
                        }
                      />
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      updateResumeData((p) => ({
                        ...p,
                        education: p.education.filter((x) => x.id !== edu.id),
                      }))
                    }
                    aria-label="Delete education"
                    className="p-2 h-fit rounded-xl text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeEditorTab === "skills" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Skill Categories ({data.skills.length})
              </h2>
              <button
                onClick={() =>
                  updateResumeData((p) => ({
                    ...p,
                    skills: [
                      ...p.skills,
                      { id: generateId(), category: "New Category", skills: [] },
                    ],
                  }))
                }
                className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Category
              </button>
            </div>

            {data.skills.map((grp) => {
              const draft = skillDrafts[grp.id] ?? grp.skills.join(", ");
              return (
                <div
                  key={grp.id}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/40 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <input
                      className={inputClass}
                      value={grp.category}
                      placeholder="Category (e.g. Languages & Frameworks)"
                      onChange={(e) =>
                        updateResumeData((p) => ({
                          ...p,
                          skills: p.skills.map((s) =>
                            s.id === grp.id ? { ...s, category: e.target.value } : s
                          ),
                        }))
                      }
                    />
                    <button
                      onClick={() =>
                        updateResumeData((p) => ({
                          ...p,
                          skills: p.skills.filter((s) => s.id !== grp.id),
                        }))
                      }
                      aria-label="Delete skill category"
                      className="p-2 rounded-xl text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div>
                    <label className={labelClass}>Skills (comma-separated)</label>
                    <input
                      className={inputClass}
                      value={draft}
                      placeholder="TypeScript, React, Node.js, PostgreSQL"
                      onChange={(e) => {
                        const val = e.target.value;
                        setSkillDrafts((d) => ({ ...d, [grp.id]: val }));
                        const parsed = val
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean);
                        updateResumeData((p) => ({
                          ...p,
                          skills: p.skills.map((s) =>
                            s.id === grp.id ? { ...s, skills: parsed } : s
                          ),
                        }));
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeEditorTab === "projects" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Projects ({data.projects.length})
              </h2>
              <button
                onClick={() =>
                  updateResumeData((p) => ({
                    ...p,
                    projects: [
                      ...p.projects,
                      {
                        id: generateId(),
                        name: "",
                        role: "",
                        link: "",
                        startDate: "",
                        endDate: "",
                        description: "",
                      },
                    ],
                  }))
                }
                className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Project
              </button>
            </div>

            {data.projects.map((proj) => (
              <div
                key={proj.id}
                className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/40 space-y-3"
              >
                <div className="flex justify-between gap-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                    <div>
                      <label className={labelClass}>Project Name</label>
                      <input
                        className={inputClass}
                        value={proj.name}
                        onChange={(e) =>
                          updateResumeData((p) => ({
                            ...p,
                            projects: p.projects.map((x) =>
                              x.id === proj.id ? { ...x, name: e.target.value } : x
                            ),
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Role</label>
                      <input
                        className={inputClass}
                        value={proj.role}
                        onChange={(e) =>
                          updateResumeData((p) => ({
                            ...p,
                            projects: p.projects.map((x) =>
                              x.id === proj.id ? { ...x, role: e.target.value } : x
                            ),
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Link</label>
                      <input
                        className={inputClass}
                        value={proj.link}
                        placeholder="https://github.com/..."
                        onChange={(e) =>
                          updateResumeData((p) => ({
                            ...p,
                            projects: p.projects.map((x) =>
                              x.id === proj.id ? { ...x, link: e.target.value } : x
                            ),
                          }))
                        }
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className={labelClass}>Start</label>
                        <input
                          className={inputClass}
                          value={proj.startDate}
                          onChange={(e) =>
                            updateResumeData((p) => ({
                              ...p,
                              projects: p.projects.map((x) =>
                                x.id === proj.id ? { ...x, startDate: e.target.value } : x
                              ),
                            }))
                          }
                        />
                      </div>
                      <div>
                        <label className={labelClass}>End</label>
                        <input
                          className={inputClass}
                          value={proj.endDate}
                          onChange={(e) =>
                            updateResumeData((p) => ({
                              ...p,
                              projects: p.projects.map((x) =>
                                x.id === proj.id ? { ...x, endDate: e.target.value } : x
                              ),
                            }))
                          }
                        />
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      updateResumeData((p) => ({
                        ...p,
                        projects: p.projects.filter((x) => x.id !== proj.id),
                      }))
                    }
                    aria-label="Delete project"
                    className="p-2 h-fit rounded-xl text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div>
                  <label className={labelClass}>Description</label>
                  <textarea
                    rows={3}
                    className={inputClass}
                    value={proj.description}
                    onChange={(e) =>
                      updateResumeData((p) => ({
                        ...p,
                        projects: p.projects.map((x) =>
                          x.id === proj.id ? { ...x, description: e.target.value } : x
                        ),
                      }))
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {activeEditorTab === "certifications" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Certifications ({data.certifications.length})
              </h2>
              <button
                onClick={() =>
                  updateResumeData((p) => ({
                    ...p,
                    certifications: [
                      ...p.certifications,
                      { id: generateId(), name: "", issuer: "", date: "", link: "" },
                    ],
                  }))
                }
                className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Cert
              </button>
            </div>
            {data.certifications.map((c) => (
              <div
                key={c.id}
                className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/40 flex gap-2"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                  <input
                    className={inputClass}
                    placeholder="Certification Name"
                    value={c.name}
                    onChange={(e) =>
                      updateResumeData((p) => ({
                        ...p,
                        certifications: p.certifications.map((x) =>
                          x.id === c.id ? { ...x, name: e.target.value } : x
                        ),
                      }))
                    }
                  />
                  <input
                    className={inputClass}
                    placeholder="Issuer"
                    value={c.issuer}
                    onChange={(e) =>
                      updateResumeData((p) => ({
                        ...p,
                        certifications: p.certifications.map((x) =>
                          x.id === c.id ? { ...x, issuer: e.target.value } : x
                        ),
                      }))
                    }
                  />
                  <input
                    className={inputClass}
                    placeholder="Date (e.g. 2024-03)"
                    value={c.date}
                    onChange={(e) =>
                      updateResumeData((p) => ({
                        ...p,
                        certifications: p.certifications.map((x) =>
                          x.id === c.id ? { ...x, date: e.target.value } : x
                        ),
                      }))
                    }
                  />
                </div>
                <button
                  onClick={() =>
                    updateResumeData((p) => ({
                      ...p,
                      certifications: p.certifications.filter((x) => x.id !== c.id),
                    }))
                  }
                  aria-label="Delete certification"
                  className="p-2 rounded-xl text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {activeEditorTab === "awards" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Awards & Honors ({data.awards.length})
              </h2>
              <button
                onClick={() =>
                  updateResumeData((p) => ({
                    ...p,
                    awards: [
                      ...p.awards,
                      { id: generateId(), title: "", issuer: "", date: "", description: "" },
                    ],
                  }))
                }
                className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Award
              </button>
            </div>
            {data.awards.map((a) => (
              <div
                key={a.id}
                className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/40 space-y-3"
              >
                <div className="flex gap-2">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                    <input
                      className={inputClass}
                      placeholder="Award Title"
                      value={a.title}
                      onChange={(e) =>
                        updateResumeData((p) => ({
                          ...p,
                          awards: p.awards.map((x) =>
                            x.id === a.id ? { ...x, title: e.target.value } : x
                          ),
                        }))
                      }
                    />
                    <input
                      className={inputClass}
                      placeholder="Issuer"
                      value={a.issuer}
                      onChange={(e) =>
                        updateResumeData((p) => ({
                          ...p,
                          awards: p.awards.map((x) =>
                            x.id === a.id ? { ...x, issuer: e.target.value } : x
                          ),
                        }))
                      }
                    />
                    <input
                      className={inputClass}
                      placeholder="Date"
                      value={a.date}
                      onChange={(e) =>
                        updateResumeData((p) => ({
                          ...p,
                          awards: p.awards.map((x) =>
                            x.id === a.id ? { ...x, date: e.target.value } : x
                          ),
                        }))
                      }
                    />
                  </div>
                  <button
                    onClick={() =>
                      updateResumeData((p) => ({
                        ...p,
                        awards: p.awards.filter((x) => x.id !== a.id),
                      }))
                    }
                    aria-label="Delete award"
                    className="p-2 rounded-xl text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <input
                  className={inputClass}
                  placeholder="Short description"
                  value={a.description}
                  onChange={(e) =>
                    updateResumeData((p) => ({
                      ...p,
                      awards: p.awards.map((x) =>
                        x.id === a.id ? { ...x, description: e.target.value } : x
                      ),
                    }))
                  }
                />
              </div>
            ))}
          </div>
        )}

        {activeEditorTab === "languages" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Languages ({data.languages.length})
              </h2>
              <button
                onClick={() =>
                  updateResumeData((p) => ({
                    ...p,
                    languages: [
                      ...p.languages,
                      { id: generateId(), language: "", proficiency: "Fluent" },
                    ],
                  }))
                }
                className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Language
              </button>
            </div>
            {data.languages.map((l) => (
              <div
                key={l.id}
                className="p-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/40 flex gap-2"
              >
                <input
                  className={inputClass}
                  placeholder="Language"
                  value={l.language}
                  onChange={(e) =>
                    updateResumeData((p) => ({
                      ...p,
                      languages: p.languages.map((x) =>
                        x.id === l.id ? { ...x, language: e.target.value } : x
                      ),
                    }))
                  }
                />
                <input
                  className={inputClass}
                  placeholder="Proficiency (Native, Fluent...)"
                  value={l.proficiency}
                  onChange={(e) =>
                    updateResumeData((p) => ({
                      ...p,
                      languages: p.languages.map((x) =>
                        x.id === l.id ? { ...x, proficiency: e.target.value } : x
                      ),
                    }))
                  }
                />
                <button
                  onClick={() =>
                    updateResumeData((p) => ({
                      ...p,
                      languages: p.languages.filter((x) => x.id !== l.id),
                    }))
                  }
                  aria-label="Delete language"
                  className="p-2 rounded-xl text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {activeEditorTab === "volunteer" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Volunteer Experience ({data.volunteer.length})
              </h2>
              <button
                onClick={() =>
                  updateResumeData((p) => ({
                    ...p,
                    volunteer: [
                      ...p.volunteer,
                      {
                        id: generateId(),
                        organization: "",
                        role: "",
                        startDate: "",
                        endDate: "",
                        current: false,
                        description: "",
                      },
                    ],
                  }))
                }
                className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Volunteer
              </button>
            </div>
            {data.volunteer.map((v) => (
              <div
                key={v.id}
                className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/40 space-y-3"
              >
                <div className="flex gap-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                    <input
                      className={inputClass}
                      placeholder="Organization"
                      value={v.organization}
                      onChange={(e) =>
                        updateResumeData((p) => ({
                          ...p,
                          volunteer: p.volunteer.map((x) =>
                            x.id === v.id ? { ...x, organization: e.target.value } : x
                          ),
                        }))
                      }
                    />
                    <input
                      className={inputClass}
                      placeholder="Role"
                      value={v.role}
                      onChange={(e) =>
                        updateResumeData((p) => ({
                          ...p,
                          volunteer: p.volunteer.map((x) =>
                            x.id === v.id ? { ...x, role: e.target.value } : x
                          ),
                        }))
                      }
                    />
                    <input
                      className={inputClass}
                      placeholder="Start Date"
                      value={v.startDate}
                      onChange={(e) =>
                        updateResumeData((p) => ({
                          ...p,
                          volunteer: p.volunteer.map((x) =>
                            x.id === v.id ? { ...x, startDate: e.target.value } : x
                          ),
                        }))
                      }
                    />
                    <input
                      className={inputClass}
                      placeholder="End Date (or Present)"
                      value={v.current ? "Present" : v.endDate}
                      onChange={(e) =>
                        updateResumeData((p) => ({
                          ...p,
                          volunteer: p.volunteer.map((x) =>
                            x.id === v.id ? { ...x, endDate: e.target.value, current: false } : x
                          ),
                        }))
                      }
                    />
                  </div>
                  <button
                    onClick={() =>
                      updateResumeData((p) => ({
                        ...p,
                        volunteer: p.volunteer.filter((x) => x.id !== v.id),
                      }))
                    }
                    aria-label="Delete volunteer entry"
                    className="p-2 h-fit rounded-xl text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  className={inputClass}
                  placeholder="Impact & activities..."
                  value={v.description}
                  onChange={(e) =>
                    updateResumeData((p) => ({
                      ...p,
                      volunteer: p.volunteer.map((x) =>
                        x.id === v.id ? { ...x, description: e.target.value } : x
                      ),
                    }))
                  }
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
