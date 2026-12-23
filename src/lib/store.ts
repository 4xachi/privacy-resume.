import { create } from "zustand";
import {
  AISettings,
  CoverLetterData,
  DesignConfig,
  JobApplication,
  Resume,
  ResumeData,
  ResumeSnapshot,
  TemplateId,
  ThemeMode,
  Toast,
} from "../types";
import {
  clearAllLocalData,
  deleteApplication as dbDeleteApplication,
  deleteResume as dbDeleteResume,
  getAllApplications,
  getAllResumes,
  getSettings,
  saveApplication as dbSaveApplication,
  saveResume,
  saveSettings as dbSaveSettings,
} from "./db";
import {
  createDefaultCoverLetter,
  DEFAULT_DESIGN_CONFIG,
  DEFAULT_SECTION_ORDER,
  generateId,
  normalizeResume,
  TEMPLATE_DEFAULT_FONTS,
} from "./utils";
import { analyzeResumeOffline } from "./atsEngine";

export const createEmptyResumeData = (): ResumeData => ({
  personalInfo: {
    fullName: "",
    title: "",
    email: "",
    phone: "",
    location: "",
    website: "",
    summary: "",
  },
  experience: [],
  education: [],
  skills: [
    { id: generateId(), category: "Technical Skills", skills: [] },
    { id: generateId(), category: "Soft Skills", skills: [] },
  ],
  projects: [],
  certifications: [],
  awards: [],
  languages: [],
  volunteer: [],
  sectionOrder: [...DEFAULT_SECTION_ORDER],
});

export const createSampleResumeData = (): ResumeData => ({
  personalInfo: {
    fullName: "Alex Rivera",
    title: "Senior Full Stack Engineer",
    email: "alex.rivera@email.com",
    phone: "+1 (555) 019-2834",
    location: "San Francisco, CA",
    website: "https://alexrivera.dev",
    summary:
      "Results-driven Software Engineer with 6+ years of experience designing, building, and scaling privacy-first cloud and web applications. Proven track record of leading cross-functional teams, reducing latency by 40%+, and shipping accessible, high-craft user interfaces.",
  },
  experience: [
    {
      id: generateId(),
      company: "InnovateTech Solutions",
      position: "Lead Full Stack Engineer",
      location: "San Francisco, CA",
      startDate: "2023-01",
      endDate: "",
      current: true,
      description:
        "• Engineered a modular real-time analytics dashboard using React, TypeScript, and Node.js, reducing load times by 42%.\n• Directed a team of 5 engineers to deliver a client portal handling 100k+ daily active users with 99.98% uptime.\n• Automated containerized CI/CD pipelines via Docker, cutting deployment cycles from 4 hours to 12 minutes.",
    },
    {
      id: generateId(),
      company: "CloudScale Systems",
      position: "Software Engineer II",
      location: "Austin, TX (Remote)",
      startDate: "2020-08",
      endDate: "2022-12",
      current: false,
      description:
        "• Redesigned microservice architectures in Go and Python, boosting database query efficiency by 35%.\n• Implemented zero-trust JWT authentication and audit logging for SOC2 financial compliance.\n• Authored automated integration suites that caught edge-case regressions and saved 40+ hours per sprint.",
    },
  ],
  education: [
    {
      id: generateId(),
      school: "University of California, Berkeley",
      degree: "Bachelor of Science",
      fieldOfStudy: "Computer Science",
      location: "Berkeley, CA",
      startDate: "2016",
      endDate: "2020",
      current: false,
      gpa: "3.85",
    },
  ],
  skills: [
    {
      id: generateId(),
      category: "Languages & Frameworks",
      skills: ["TypeScript", "React", "Node.js", "Go", "Python", "PostgreSQL", "GraphQL"],
    },
    {
      id: generateId(),
      category: "Cloud & Tooling",
      skills: ["Docker", "Kubernetes", "AWS", "Redis", "CI/CD", "WebAssembly", "Git"],
    },
  ],
  projects: [
    {
      id: generateId(),
      name: "PrivateSync Browser Database",
      role: "Creator & Maintainer",
      link: "https://github.com/alexrivera/privatesync",
      startDate: "2023",
      endDate: "2024",
      description:
        "Open-source client-side relational store over IndexedDB with offline-first sync and local WebCrypto encryption (1,200+ GitHub stars).",
    },
  ],
  certifications: [
    {
      id: generateId(),
      name: "AWS Certified Solutions Architect – Associate",
      issuer: "Amazon Web Services",
      date: "2024-03",
      link: "",
    },
  ],
  awards: [
    {
      id: generateId(),
      title: "Engineering Innovation Award",
      issuer: "InnovateTech Solutions",
      date: "2023-11",
      description: "Recognized for migrating core telemetry to low-overhead streaming pipelines.",
    },
  ],
  languages: [
    { id: generateId(), language: "English", proficiency: "Native" },
    { id: generateId(), language: "Spanish", proficiency: "Conversational" },
  ],
  volunteer: [
    {
      id: generateId(),
      organization: "Code for San Francisco",
      role: "Volunteer Full Stack Developer",
      startDate: "2021",
      endDate: "",
      current: true,
      description:
        "Built mobile-first food bank distribution tracking tools serving 15,000+ local residents monthly.",
    },
  ],
  sectionOrder: [...DEFAULT_SECTION_ORDER],
});

const MAX_HISTORY = 40;
let autosaveTimeoutId: ReturnType<typeof setTimeout> | null = null;
let pendingSaveResume: Resume | null = null;
let initialLoadPromise: Promise<void> | null = null;

function applyThemeToDom(mode: ThemeMode) {
  if (typeof document === "undefined") return;
  const prefersDark =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  const isDark = mode === "dark" || (mode === "system" && prefersDark);
  document.documentElement.classList.toggle("dark", isDark);
}

interface AppState {
  resumes: Resume[];
  currentResume: Resume | null;
  applications: JobApplication[];
  settings: AISettings;
  theme: ThemeMode;
  isOffline: boolean;
  isAutosaving: boolean;
  lastAutosavedAt: number | null;
  isLoading: boolean;
  activeEditorTab: string;
  toasts: Toast[];
  isFocusMode: boolean;
  starterPackReviewId: string | null;

  // Undo / Redo history for currentResume.resumeData
  past: ResumeData[];
  future: ResumeData[];

  // Actions
  setTheme: (theme: ThemeMode) => void;
  setOffline: (offline: boolean) => void;
  loadInitialData: () => Promise<void>;
  createResume: (name: string, isSample?: boolean) => Promise<Resume>;
  createFromStarterPack: (name: string, data: ResumeData, template: TemplateId) => Promise<Resume>;
  dismissStarterPackReview: () => void;
  duplicateAsVariant: (sourceId: string, name: string, targetRole?: string) => Promise<Resume | null>;
  setMasterResume: (id: string) => Promise<void>;
  selectResume: (id: string) => Promise<void>;
  renameResume: (id: string, name: string) => Promise<void>;
  updateResumeData: (updater: (prev: ResumeData) => ResumeData, recordHistory?: boolean) => void;
  updateResumeMeta: (name: string, template: TemplateId | string) => void;
  updateDesign: (partial: Partial<DesignConfig>) => void;
  updateCoverLetter: (partial: Partial<CoverLetterData>) => void;
  saveSnapshot: (label: string) => Promise<void>;
  restoreSnapshot: (snapshotId: string) => void;
  undo: () => void;
  redo: () => void;
  deleteResume: (id: string) => Promise<void>;
  flushAutosave: () => Promise<void>;
  triggerAutosave: () => Promise<void>;
  updateAISettings: (
    apiKey: string,
    model?: string,
    backupKeys?: string[],
    autoSuggestions?: boolean
  ) => Promise<void>;
  clearAllData: () => Promise<void>;
  setActiveEditorTab: (tabId: string) => void;
  addToast: (
    message: string,
    type?: "success" | "error" | "info" | "warning",
    duration?: number
  ) => void;
  removeToast: (id: string) => void;
  setFocusMode: (focus: boolean) => void;

  // Application Tracker CRUD
  addApplication: (app: Omit<JobApplication, "id" | "createdAt" | "updatedAt">) => Promise<JobApplication>;
  updateApplication: (id: string, partial: Partial<JobApplication>) => Promise<void>;
  deleteApplication: (id: string) => Promise<void>;
}

const initialTheme: ThemeMode =
  (typeof localStorage !== "undefined" &&
    ((localStorage.getItem("devj_resume_theme") ||
      localStorage.getItem("devj_cv_theme") ||
      localStorage.getItem("privacy_cv_theme")) as ThemeMode)) ||
  "light";
applyThemeToDom(initialTheme);

export const useAppStore = create<AppState>((set, get) => ({
  resumes: [],
  currentResume: null,
  applications: [],
  settings: {
    geminiApiKey:
      typeof localStorage !== "undefined"
        ? localStorage.getItem("gemini_api_key") || ""
        : "",
    geminiApiKeys: (() => {
      try {
        return typeof localStorage !== "undefined"
          ? JSON.parse(localStorage.getItem("gemini_backup_api_keys") || "[]")
          : [];
      } catch {
        return [];
      }
    })(),
    preferredModel: "gemini-2.5-flash",
    autoSuggestionsEnabled:
      typeof localStorage !== "undefined"
        ? localStorage.getItem("gemini_auto_suggestions") === "true"
        : false,
  },
  theme: initialTheme,
  isOffline: typeof navigator !== "undefined" ? !navigator.onLine : false,
  isAutosaving: false,
  lastAutosavedAt: null,
  isLoading: true,
  activeEditorTab: "personal",
  toasts: [],
  isFocusMode: false,
  starterPackReviewId: null,
  past: [],
  future: [],

  setTheme: (theme) => {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem("devj_resume_theme", theme);
    }
    applyThemeToDom(theme);
    set({ theme });
  },

  addToast: (message, type = "success", duration = 3500) => {
    const id = generateId();
    set((state) => ({
      toasts: [...state.toasts, { id, message, type, duration }],
    }));
    if (duration > 0) {
      setTimeout(() => get().removeToast(id), duration);
    }
  },

  removeToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },

  setOffline: (offline) => set({ isOffline: offline }),

  flushAutosave: async () => {
    if (autosaveTimeoutId) {
      clearTimeout(autosaveTimeoutId);
      autosaveTimeoutId = null;
    }
    const target = pendingSaveResume || get().currentResume;
    if (!target) return;
    pendingSaveResume = null;
    set({ isAutosaving: true });
    try {
      await saveResume(target);
      set({ isAutosaving: false, lastAutosavedAt: Date.now() });
    } catch (e) {
      console.error("Flush autosave failed", e);
      set({ isAutosaving: false });
    }
  },

  loadInitialData: async () => {
    if (initialLoadPromise) return initialLoadPromise;
    initialLoadPromise = (async () => {
      set({ isLoading: true });
      try {
        const [rawResumes, dbSettings, rawApps] = await Promise.all([
          getAllResumes(),
          getSettings(),
          getAllApplications(),
        ]);

        const resumes = rawResumes.map(normalizeResume);

        let activeSettings = get().settings;
        if (dbSettings) {
          activeSettings = {
            ...activeSettings,
            ...dbSettings,
            preferredModel: dbSettings.preferredModel || "gemini-2.5-flash",
            geminiApiKey: dbSettings.geminiApiKey || activeSettings.geminiApiKey,
            geminiApiKeys:
              dbSettings.geminiApiKeys?.length
                ? dbSettings.geminiApiKeys
                : activeSettings.geminiApiKeys,
          };
        }

        let current: Resume | null = null;
        const lastId =
          typeof localStorage !== "undefined"
            ? localStorage.getItem("last_active_resume_id")
            : null;
        if (lastId) {
          current = resumes.find((r) => r.id === lastId) || null;
        }
        if (!current && resumes.length > 0) {
          current = resumes[0];
        }

        if (!current && resumes.length === 0) {
          const sampleData = createSampleResumeData();
          const analysis = analyzeResumeOffline(sampleData);
          const sample: Resume = normalizeResume({
            id: generateId(),
            name: "Master Resume (Sample)",
            createdAt: Date.now(),
            updatedAt: Date.now(),
            resumeData: sampleData,
            template: "modern",
            atsScore: analysis.atsScore,
            isSample: true,
            isMaster: true,
            design: { ...DEFAULT_DESIGN_CONFIG },
            coverLetter: createDefaultCoverLetter(sampleData.personalInfo.fullName),
            snapshots: [],
          });
          await saveResume(sample);
          resumes.push(sample);
          current = sample;
          if (typeof localStorage !== "undefined") {
            localStorage.setItem("last_active_resume_id", sample.id);
          }
        }

        set({
          resumes: resumes.sort((a, b) => b.updatedAt - a.updatedAt),
          currentResume: current,
          applications: rawApps.sort((a, b) => b.updatedAt - a.updatedAt),
          settings: activeSettings,
          isLoading: false,
          past: [],
          future: [],
        });
      } catch (e) {
        console.error("Failed to load local IndexedDB data", e);
        set({ isLoading: false });
      } finally {
        initialLoadPromise = null;
      }
    })();
    return initialLoadPromise;
  },

  createResume: async (name, isSample = false) => {
    await get().flushAutosave();
    const data = isSample ? createSampleResumeData() : createEmptyResumeData();
    const analysis = analyzeResumeOffline(data);
    const hasMaster = get().resumes.some((r) => r.isMaster);

    const newResume: Resume = normalizeResume({
      id: generateId(),
      name,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      resumeData: data,
      template: "modern",
      atsScore: isSample ? analysis.atsScore : 0,
      isSample,
      isMaster: !hasMaster,
      design: { ...DEFAULT_DESIGN_CONFIG },
      coverLetter: createDefaultCoverLetter(data.personalInfo.fullName),
      snapshots: [],
    });

    await saveResume(newResume);
    set((state) => ({
      resumes: [newResume, ...state.resumes],
      currentResume: newResume,
      past: [],
      future: [],
    }));
    if (typeof localStorage !== "undefined") {
      localStorage.setItem("last_active_resume_id", newResume.id);
    }
    return newResume;
  },

  createFromStarterPack: async (name, data, template) => {
    await get().flushAutosave();
    const existing = get().resumes;
    const isUntouchedOnlySample =
      existing.length === 1 &&
      Boolean(existing[0].isSample) &&
      existing[0].createdAt === existing[0].updatedAt;

    const now = Date.now();
    const analysis = analyzeResumeOffline(data);
    const newResume: Resume = normalizeResume({
      id: generateId(),
      name,
      createdAt: now,
      updatedAt: now,
      resumeData: data,
      template,
      atsScore: analysis.atsScore,
      isSample: false,
      isMaster: true,
      design: { ...DEFAULT_DESIGN_CONFIG, fontPairing: TEMPLATE_DEFAULT_FONTS[template] },
      coverLetter: createDefaultCoverLetter(data.personalInfo.fullName),
      snapshots: [],
    });

    if (isUntouchedOnlySample) {
      await dbDeleteResume(existing[0].id);
      await saveResume(newResume);
      set({
        resumes: [newResume],
        currentResume: newResume,
        starterPackReviewId: newResume.id,
        past: [],
        future: [],
      });
    } else {
      const demoted = existing.map((r) => (r.isMaster ? { ...r, isMaster: false } : r));
      const changedMasters = demoted.filter((r, idx) => r.isMaster !== existing[idx].isMaster);
      await Promise.all([...changedMasters.map((r) => saveResume(r)), saveResume(newResume)]);
      set({
        resumes: [newResume, ...demoted],
        currentResume: newResume,
        starterPackReviewId: newResume.id,
        past: [],
        future: [],
      });
    }

    if (typeof localStorage !== "undefined") {
      localStorage.setItem("last_active_resume_id", newResume.id);
    }
    return newResume;
  },

  dismissStarterPackReview: () => set({ starterPackReviewId: null }),

  duplicateAsVariant: async (sourceId, name, targetRole) => {
    await get().flushAutosave();
    const source = get().resumes.find((r) => r.id === sourceId);
    if (!source) return null;

    const clonedData: ResumeData = JSON.parse(JSON.stringify(source.resumeData));
    const variant: Resume = normalizeResume({
      ...source,
      id: generateId(),
      name,
      targetRole: targetRole || "",
      parentId: source.id,
      isMaster: false,
      isSample: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      resumeData: clonedData,
      design: source.design ? { ...source.design } : { ...DEFAULT_DESIGN_CONFIG },
      coverLetter: source.coverLetter
        ? { ...source.coverLetter }
        : createDefaultCoverLetter(clonedData.personalInfo.fullName),
      snapshots: [],
    });

    await saveResume(variant);
    set((state) => ({
      resumes: [variant, ...state.resumes],
      currentResume: variant,
      past: [],
      future: [],
    }));
    if (typeof localStorage !== "undefined") {
      localStorage.setItem("last_active_resume_id", variant.id);
    }
    return variant;
  },

  setMasterResume: async (id) => {
    const updated = get().resumes.map((r) => ({
      ...r,
      isMaster: r.id === id,
    }));
    await Promise.all(updated.map((r) => saveResume(r)));
    set((state) => ({
      resumes: updated,
      currentResume:
        state.currentResume
          ? { ...state.currentResume, isMaster: state.currentResume.id === id }
          : null,
    }));
  },

  selectResume: async (id) => {
    await get().flushAutosave();
    const found = get().resumes.find((r) => r.id === id);
    if (found) {
      set({ currentResume: found, past: [], future: [] });
      if (typeof localStorage !== "undefined") {
        localStorage.setItem("last_active_resume_id", found.id);
      }
    }
  },

  renameResume: async (id, name) => {
    const cleanName = name.trim();
    if (!cleanName) return;
    const target = get().resumes.find((r) => r.id === id);
    if (!target) return;

    const updated: Resume = {
      ...target,
      name: cleanName,
      updatedAt: Date.now(),
    };
    await saveResume(updated);
    set((state) => ({
      resumes: state.resumes.map((r) => (r.id === id ? updated : r)),
      currentResume: state.currentResume?.id === id ? updated : state.currentResume,
    }));
  },

  updateResumeData: (updater, recordHistory = true) => {
    const current = get().currentResume;
    if (!current) return;

    const nextData = updater(current.resumeData);
    const analysis = analyzeResumeOffline(nextData);

    const updated: Resume = {
      ...current,
      resumeData: nextData,
      atsScore: analysis.atsScore,
      updatedAt: Date.now(),
    };

    pendingSaveResume = updated;
    set((state) => ({
      currentResume: updated,
      resumes: state.resumes.map((r) => (r.id === updated.id ? updated : r)),
      past: recordHistory
        ? [...state.past.slice(-(MAX_HISTORY - 1)), current.resumeData]
        : state.past,
      future: recordHistory ? [] : state.future,
    }));

    if (autosaveTimeoutId) clearTimeout(autosaveTimeoutId);
    autosaveTimeoutId = setTimeout(() => {
      get().triggerAutosave();
    }, 1200);
  },

  undo: () => {
    const { past, currentResume, future } = get();
    if (!currentResume || past.length === 0) return;
    const previous = past[past.length - 1];
    const nextPast = past.slice(0, -1);
    const analysis = analyzeResumeOffline(previous);

    const updated: Resume = {
      ...currentResume,
      resumeData: previous,
      atsScore: analysis.atsScore,
      updatedAt: Date.now(),
    };

    pendingSaveResume = updated;
    set((state) => ({
      currentResume: updated,
      resumes: state.resumes.map((r) => (r.id === updated.id ? updated : r)),
      past: nextPast,
      future: [currentResume.resumeData, ...future].slice(0, MAX_HISTORY),
    }));

    if (autosaveTimeoutId) clearTimeout(autosaveTimeoutId);
    autosaveTimeoutId = setTimeout(() => get().triggerAutosave(), 800);
  },

  redo: () => {
    const { past, currentResume, future } = get();
    if (!currentResume || future.length === 0) return;
    const next = future[0];
    const nextFuture = future.slice(1);
    const analysis = analyzeResumeOffline(next);

    const updated: Resume = {
      ...currentResume,
      resumeData: next,
      atsScore: analysis.atsScore,
      updatedAt: Date.now(),
    };

    pendingSaveResume = updated;
    set((state) => ({
      currentResume: updated,
      resumes: state.resumes.map((r) => (r.id === updated.id ? updated : r)),
      past: [...past, currentResume.resumeData].slice(-MAX_HISTORY),
      future: nextFuture,
    }));

    if (autosaveTimeoutId) clearTimeout(autosaveTimeoutId);
    autosaveTimeoutId = setTimeout(() => get().triggerAutosave(), 800);
  },

  updateResumeMeta: (name, template) => {
    const current = get().currentResume;
    if (!current) return;

    const updated: Resume = {
      ...current,
      name,
      template,
      updatedAt: Date.now(),
    };

    pendingSaveResume = updated;
    set((state) => ({
      currentResume: updated,
      resumes: state.resumes.map((r) => (r.id === updated.id ? updated : r)),
    }));
    saveResume(updated).catch(console.error);
  },

  updateDesign: (partial) => {
    const current = get().currentResume;
    if (!current) return;

    const updated: Resume = {
      ...current,
      design: {
        ...DEFAULT_DESIGN_CONFIG,
        ...(current.design || {}),
        ...partial,
      },
      updatedAt: Date.now(),
    };

    pendingSaveResume = updated;
    set((state) => ({
      currentResume: updated,
      resumes: state.resumes.map((r) => (r.id === updated.id ? updated : r)),
    }));
    if (autosaveTimeoutId) clearTimeout(autosaveTimeoutId);
    autosaveTimeoutId = setTimeout(() => get().triggerAutosave(), 600);
  },

  updateCoverLetter: (partial) => {
    const current = get().currentResume;
    if (!current) return;

    const updated: Resume = {
      ...current,
      coverLetter: {
        ...createDefaultCoverLetter(current.resumeData.personalInfo.fullName),
        ...(current.coverLetter || {}),
        ...partial,
      },
      updatedAt: Date.now(),
    };

    pendingSaveResume = updated;
    set((state) => ({
      currentResume: updated,
      resumes: state.resumes.map((r) => (r.id === updated.id ? updated : r)),
    }));
    if (autosaveTimeoutId) clearTimeout(autosaveTimeoutId);
    autosaveTimeoutId = setTimeout(() => get().triggerAutosave(), 800);
  },

  saveSnapshot: async (label) => {
    const current = get().currentResume;
    if (!current) return;

    const snapshot: ResumeSnapshot = {
      id: generateId(),
      label: label.trim() || `Snapshot ${new Date().toLocaleTimeString()}`,
      createdAt: Date.now(),
      resumeData: JSON.parse(JSON.stringify(current.resumeData)),
      template: (current.template as TemplateId) || "modern",
      design: current.design ? { ...current.design } : { ...DEFAULT_DESIGN_CONFIG },
    };

    const updated: Resume = {
      ...current,
      snapshots: [snapshot, ...(current.snapshots || [])].slice(0, 20),
      updatedAt: Date.now(),
    };

    await saveResume(updated);
    set((state) => ({
      currentResume: updated,
      resumes: state.resumes.map((r) => (r.id === updated.id ? updated : r)),
    }));
  },

  restoreSnapshot: (snapshotId) => {
    const current = get().currentResume;
    if (!current) return;
    const snap = (current.snapshots || []).find((s) => s.id === snapshotId);
    if (!snap) return;

    const restoredData: ResumeData = JSON.parse(JSON.stringify(snap.resumeData));
    const analysis = analyzeResumeOffline(restoredData);

    const updated: Resume = {
      ...current,
      resumeData: restoredData,
      template: snap.template,
      design: { ...snap.design },
      atsScore: analysis.atsScore,
      updatedAt: Date.now(),
    };

    pendingSaveResume = updated;
    set((state) => ({
      currentResume: updated,
      resumes: state.resumes.map((r) => (r.id === updated.id ? updated : r)),
      past: [...state.past.slice(-(MAX_HISTORY - 1)), current.resumeData],
      future: [],
    }));
    saveResume(updated).catch(console.error);
  },

  deleteResume: async (id) => {
    if (pendingSaveResume?.id === id) {
      pendingSaveResume = null;
      if (autosaveTimeoutId) {
        clearTimeout(autosaveTimeoutId);
        autosaveTimeoutId = null;
      }
    }
    await dbDeleteResume(id);
    const remaining = get().resumes.filter((r) => r.id !== id);
    let nextCurrent = get().currentResume;
    if (nextCurrent?.id === id) {
      nextCurrent = remaining.length > 0 ? remaining[0] : null;
      if (typeof localStorage !== "undefined") {
        if (nextCurrent) {
          localStorage.setItem("last_active_resume_id", nextCurrent.id);
        } else {
          localStorage.removeItem("last_active_resume_id");
        }
      }
    }
    set({
      resumes: remaining,
      currentResume: nextCurrent,
      past: nextCurrent?.id === get().currentResume?.id ? get().past : [],
      future: [],
    });
  },

  triggerAutosave: async () => {
    const target = pendingSaveResume || get().currentResume;
    if (!target) return;
    pendingSaveResume = null;
    set({ isAutosaving: true });
    try {
      await saveResume(target);
      set({ isAutosaving: false, lastAutosavedAt: Date.now() });
    } catch (e) {
      console.error("Autosave failed", e);
      set({ isAutosaving: false });
    }
  },

  updateAISettings: async (apiKey, model = "gemini-2.5-flash", backupKeys, autoSuggestions) => {
    const currentSettings = get().settings;
    const newSettings: AISettings = {
      geminiApiKey: apiKey,
      geminiApiKeys: backupKeys !== undefined ? backupKeys : currentSettings.geminiApiKeys || [],
      preferredModel: model,
      autoSuggestionsEnabled:
        autoSuggestions !== undefined
          ? autoSuggestions
          : currentSettings.autoSuggestionsEnabled,
    };

    if (typeof localStorage !== "undefined") {
      localStorage.setItem("gemini_api_key", apiKey);
      localStorage.setItem(
        "gemini_backup_api_keys",
        JSON.stringify(newSettings.geminiApiKeys)
      );
      localStorage.setItem(
        "gemini_auto_suggestions",
        String(!!newSettings.autoSuggestionsEnabled)
      );
    }

    await dbSaveSettings(newSettings);
    set({ settings: newSettings });
  },

  clearAllData: async () => {
    if (autosaveTimeoutId) {
      clearTimeout(autosaveTimeoutId);
      autosaveTimeoutId = null;
    }
    pendingSaveResume = null;
    await clearAllLocalData();
    set({
      resumes: [],
      currentResume: null,
      applications: [],
      past: [],
      future: [],
      settings: {
        geminiApiKey: "",
        geminiApiKeys: [],
        preferredModel: "gemini-2.5-flash",
        autoSuggestionsEnabled: false,
      },
      lastAutosavedAt: null,
    });
  },

  setActiveEditorTab: (tabId) => set({ activeEditorTab: tabId }),
  setFocusMode: (focus) => set({ isFocusMode: focus }),

  addApplication: async (app) => {
    const now = Date.now();
    const record: JobApplication = {
      ...app,
      id: generateId(),
      createdAt: now,
      updatedAt: now,
    };
    await dbSaveApplication(record);
    set((state) => ({ applications: [record, ...state.applications] }));
    return record;
  },

  updateApplication: async (id, partial) => {
    const existing = get().applications.find((a) => a.id === id);
    if (!existing) return;
    const updated: JobApplication = {
      ...existing,
      ...partial,
      updatedAt: Date.now(),
    };
    await dbSaveApplication(updated);
    set((state) => ({
      applications: state.applications.map((a) => (a.id === id ? updated : a)),
    }));
  },

  deleteApplication: async (id) => {
    await dbDeleteApplication(id);
    set((state) => ({
      applications: state.applications.filter((a) => a.id !== id),
    }));
  },
}));
