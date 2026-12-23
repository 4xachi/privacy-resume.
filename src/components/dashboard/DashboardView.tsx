import React, { useRef, useState } from "react";
import {
  Check,
  Copy,
  Edit3,
  Star,
  Trash2,
} from "lucide-react";
import PrivacyCvLogo from "../brand/PrivacyCvLogo";
import WelcomeStarterCard from "../onboarding/WelcomeStarterCard";
import { useAppStore } from "../../lib/store";
import { parseResumeFile } from "../../lib/parser";
import { parseResumeText } from "../../lib/gemini";
import { parseResumeTextLocally } from "../../lib/resumeTextParser";
import { saveResume } from "../../lib/db";
import { generateId, normalizeResume } from "../../lib/utils";
import { Resume } from "../../types";

interface DashboardViewProps {
  onOpenStudio: () => void;
  onOpenTailor: () => void;
  onOpenStarterPack: () => void;
  onStartTour: () => void;
}

const ONBOARDING_DISMISSED_KEY = "devj_resume_onboarding_dismissed";

export default function DashboardView({
  onOpenStudio,
  onOpenTailor,
  onOpenStarterPack,
  onStartTour,
}: DashboardViewProps) {
  const {
    resumes,
    currentResume,
    createResume,
    selectResume,
    renameResume,
    deleteResume,
    duplicateAsVariant,
    setMasterResume,
    loadInitialData,
    settings,
    addToast,
  } = useAppStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [parseProgress, setParseProgress] = useState("");
  const [onboardingDismissed, setOnboardingDismissed] = useState(() =>
    typeof localStorage !== "undefined"
      ? localStorage.getItem(ONBOARDING_DISMISSED_KEY) === "true" ||
        localStorage.getItem("privacy_cv_onboarding_dismissed") === "true"
      : false
  );

  const handleDismissOnboarding = () => {
    setOnboardingDismissed(true);
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(ONBOARDING_DISMISSED_KEY, "true");
    }
  };

  const handleImportResumeFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext === "json") {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (parsed.resumeData) {
          const imported: Resume = normalizeResume({
            ...parsed,
            id: generateId(),
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });
          await saveResume(imported);
          await loadInitialData();
          await selectResume(imported.id);
          addToast(`Imported "${imported.name}".`, "success");
          onOpenStudio();
          return;
        }
      } catch {
        addToast("Invalid JSON resume file.", "error");
        return;
      }
    }

    setIsParsing(true);
    setParseProgress("Extracting text locally...");
    try {
      const rawText = await parseResumeFile(file, (msg) => setParseProgress(msg));
      const baseName = file.name.replace(/\.[^/.]+$/, "") || "Imported Resume";
      const created = await createResume(baseName, false);
      const hasGeminiKey = Boolean(
        settings.geminiApiKey?.trim() || settings.geminiApiKeys?.some((k) => k.trim())
      );
      if (hasGeminiKey) {
        try {
          setParseProgress("Structuring sections with Gemini...");
          const structured = await parseResumeText(rawText);
          useAppStore.getState().updateResumeData(() => structured, false);
          addToast(`Imported & structured "${baseName}".`, "success");
        } catch {
          const structured = parseResumeTextLocally(rawText);
          useAppStore.getState().updateResumeData(() => structured, false);
          addToast(
            `Imported & structured "${baseName}" locally (AI unavailable).`,
            "info"
          );
        }
      } else {
        const structured = parseResumeTextLocally(rawText);
        useAppStore.getState().updateResumeData(() => structured, false);
        addToast(`Imported "${baseName}" locally.`, "success");
      }
      await selectResume(created.id);
      onOpenStudio();
    } catch (err: any) {
      addToast(err?.message || "Failed to import resume.", "error");
    } finally {
      setIsParsing(false);
      setParseProgress("");
    }
  };

  const handleExportFullBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      version: 2,
      resumes,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `devj-resume-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    addToast("Full local backup exported.", "success");
  };

  const handleImportFullBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const list: Resume[] = Array.isArray(parsed) ? parsed : parsed.resumes;
      if (!Array.isArray(list) || list.length === 0) {
        throw new Error("No resumes found in backup.");
      }
      for (const item of list) {
        await saveResume(normalizeResume({ ...item, id: item.id || generateId() }));
      }
      await loadInitialData();
      addToast(`Restored ${list.length} resume(s) from backup.`, "success");
    } catch (err: any) {
      addToast(err?.message || "Invalid backup file.", "error");
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden">
      <div className="w-full p-4 sm:p-6 lg:px-10 lg:py-8 pb-28 lg:pb-10 space-y-6">
      {/* Mobile Brand Header */}
      <div className="flex lg:hidden items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-white/10 flex items-center justify-center text-[#1F4E46] dark:text-[#F2F0EB] shadow-2xs">
          <PrivacyCvLogo className="w-6 h-6" />
        </div>
        <span className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
          DevJ-Resume
        </span>
      </div>

      {/* Welcome Editorial Atmospheric Hero for newcomers */}
      {!onboardingDismissed && (
        <WelcomeStarterCard
          onStartStarterPack={onOpenStarterPack}
          onImportResume={() => fileInputRef.current?.click()}
          onStartTour={onStartTour}
          onDismiss={handleDismissOnboarding}
        />
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          {onboardingDismissed ? (
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--ink)]">
              Resumes
            </h1>
          ) : (
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--ink)]">
              Resumes
            </h2>
          )}
          <p className="text-sm text-[var(--ink-muted)] mt-0.5 tabular-nums">
            {resumes.length} {resumes.length === 1 ? "resume" : "resumes"} stored locally · keep one master and tailor variants per job.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onOpenStarterPack}
            className="tactile-btn px-4 py-2.5 rounded-xl bg-[#1F4E46] hover:bg-[#183F38] dark:bg-[#4D9A89] dark:hover:bg-[#3E8475] dark:text-[#111110] text-white text-xs font-semibold shadow-sm hover:shadow-md cursor-pointer min-h-[40px]"
          >
            Starter Q&amp;A
          </button>

          <button
            onClick={async () => {
              await createResume("Untitled Resume", false);
              onOpenStudio();
            }}
            className="tactile-btn px-3.5 py-2.5 rounded-xl bg-[var(--surface)] shadow-xs hover:shadow-sm text-xs font-medium text-[var(--ink)] cursor-pointer min-h-[40px]"
          >
            New blank
          </button>

          <button
            onClick={async () => {
              await createResume("Sample Pro CV", true);
              onOpenStudio();
            }}
            className="tactile-btn px-3.5 py-2.5 rounded-xl bg-[var(--surface)] shadow-xs hover:shadow-sm text-xs font-medium text-[var(--ink)] cursor-pointer min-h-[40px]"
          >
            Try sample
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isParsing}
            className="tactile-btn px-3.5 py-2.5 rounded-xl bg-[var(--surface)] shadow-xs hover:shadow-sm text-xs font-medium text-[var(--ink)] cursor-pointer min-h-[40px]"
          >
            {isParsing ? parseProgress || "Importing..." : "Import file"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.doc,.json,.png,.jpg,.jpeg,.webp"
            className="hidden"
            onChange={handleImportResumeFile}
          />
        </div>
      </div>

      {/* Resumes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5">
        {resumes.map((res) => {
          const isActive = currentResume?.id === res.id;
          const isRenaming = renameId === res.id;
          const templateLabel = String(res.template)
            .split("-")
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(" ");
          const roleTag = res.isMaster ? "Master" : res.parentId ? "Variant" : "Draft";
          return (
            <div
              key={res.id}
              className={`rounded-2xl p-6 transition-all duration-200 hover:-translate-y-0.5 flex flex-col justify-between gap-5 bg-[var(--surface)] ${
                isActive
                  ? "ring-2 ring-[#1F4E46]/35 dark:ring-[#4D9A89]/40 shadow-md hover:shadow-lg"
                  : "shadow-xs hover:shadow-md"
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-medium">
                  <span className="text-[var(--ink-muted)] truncate">
                    <span className={res.isMaster ? "text-[#9A5B3C] dark:text-[#D4956A] font-semibold" : ""}>
                      {roleTag}
                    </span>
                    <span className="mx-1.5 opacity-45">·</span>
                    <span>{templateLabel}</span>
                  </span>

                  <span
                    className={`tabular-nums shrink-0 font-semibold ${
                      res.atsScore >= 80
                        ? "text-[#1F4E46] dark:text-[#7CC5B4]"
                        : "text-[var(--ink-muted)]"
                    }`}
                  >
                    ATS {res.atsScore}
                  </span>
                </div>

                {isRenaming ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      autoFocus
                      value={renameVal}
                      onChange={(e) => setRenameVal(e.target.value)}
                      onKeyDown={async (e) => {
                        if (e.key === "Enter") {
                          await renameResume(res.id, renameVal);
                          setRenameId(null);
                        }
                      }}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#1F4E46] dark:border-[#4D9A89] bg-transparent text-sm font-semibold text-[var(--ink)] focus:outline-none"
                    />
                    <button
                      onClick={async () => {
                        await renameResume(res.id, renameVal);
                        setRenameId(null);
                      }}
                      aria-label="Save name"
                      className="p-2 rounded-lg bg-[#1F4E46] dark:bg-[#4D9A89] dark:text-[#111110] text-white cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <h3 className="text-base font-bold text-[var(--ink)] truncate">
                    {res.name}
                  </h3>
                )}

                <p className="text-xs text-[var(--ink-muted)] truncate">
                  {res.resumeData.personalInfo.fullName || "No name yet"} ·{" "}
                  {res.resumeData.personalInfo.title || "No headline"}
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]/75 tabular-nums">
                  Updated {new Date(res.updatedAt).toLocaleDateString()}
                </p>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <button
                  onClick={async () => {
                    await selectResume(res.id);
                    onOpenStudio();
                  }}
                  className="tactile-btn flex-1 py-2 px-3 rounded-xl bg-[#1F4E46] hover:bg-[#183F38] dark:bg-[#4D9A89] dark:text-[#111110] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer min-h-[38px]"
                >
                  Open Studio
                </button>

                <button
                  title="Tailor a new job variant from this resume"
                  onClick={async () => {
                    const variant = await duplicateAsVariant(
                      res.id,
                      `${res.name} — Tailored`
                    );
                    if (variant) {
                      addToast("Created tailored variant.", "success");
                      onOpenTailor();
                    }
                  }}
                  className="tactile-btn p-2 rounded-xl bg-stone-100/90 dark:bg-white/6 text-slate-700 dark:text-slate-200 hover:bg-stone-200/80 dark:hover:bg-white/12 cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                </button>

                {!res.isMaster && (
                  <button
                    title="Set as Master Resume"
                    onClick={async () => {
                      await setMasterResume(res.id);
                      addToast(`"${res.name}" set as Master Resume.`, "info");
                    }}
                    className="tactile-btn p-2 rounded-xl bg-stone-100/90 dark:bg-white/6 text-slate-700 dark:text-slate-200 hover:bg-stone-200/80 dark:hover:bg-white/12 cursor-pointer"
                  >
                    <Star className="w-4 h-4" />
                  </button>
                )}

                <button
                  title="Rename resume"
                  onClick={() => {
                    setRenameId(res.id);
                    setRenameVal(res.name);
                  }}
                  className="tactile-btn p-2 rounded-xl bg-stone-100/90 dark:bg-white/6 text-slate-700 dark:text-slate-200 hover:bg-stone-200/80 dark:hover:bg-white/12 cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>

                {deleteId === res.id ? (
                  <button
                    onClick={async () => {
                      await deleteResume(res.id);
                      setDeleteId(null);
                      addToast("Resume deleted.", "info");
                    }}
                    className="tactile-btn px-2.5 py-2 rounded-xl bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                  >
                    Confirm
                  </button>
                ) : (
                  <button
                    title="Delete resume"
                    onClick={() => setDeleteId(res.id)}
                    className="tactile-btn p-2 rounded-xl bg-stone-100/90 dark:bg-white/6 text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Quiet Footer Backup Row */}
      <footer className="pt-6 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-[var(--ink)]">
            Local backup
          </div>
          <div className="text-xs text-[var(--ink-muted)]">
            Export or restore all resumes and snapshots as JSON.
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportFullBackup}
            className="tactile-btn px-3.5 py-2 rounded-xl bg-stone-200/60 dark:bg-white/8 text-xs font-medium text-[var(--ink)] hover:bg-stone-200 dark:hover:bg-white/14 cursor-pointer"
          >
            Export backup
          </button>
          <button
            onClick={() => backupInputRef.current?.click()}
            className="tactile-btn px-3.5 py-2 rounded-xl bg-stone-200/60 dark:bg-white/8 text-xs font-medium text-[var(--ink)] hover:bg-stone-200 dark:hover:bg-white/14 cursor-pointer"
          >
            Restore backup
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={handleImportFullBackup}
          />
        </div>
      </footer>
      </div>
    </div>
  );
}
