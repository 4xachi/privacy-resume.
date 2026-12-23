import { EducationItem, ExperienceItem, ProjectItem, ResumeData, TemplateId } from "../types";
import { DEFAULT_SECTION_ORDER, generateId } from "./utils";

export type ExperienceLevel = "student" | "early" | "mid" | "senior" | "switcher";

export interface StarterExperienceInput {
  title: string;
  organization: string;
  summary: string;
  isProject?: boolean;
}

export interface StarterEducationInput {
  school: string;
  degree: string;
  year: string;
}

export interface StarterPackAnswers {
  fullName: string;
  targetRole: string;
  level: ExperienceLevel;
  experiences: StarterExperienceInput[];
  education?: StarterEducationInput;
  skills: string[];
  email?: string;
  location?: string;
  website?: string;
  template: TemplateId;
}

export interface StarterPackResult {
  resumeData: ResumeData;
  source: "ai" | "local";
  fallbackReason?: string;
}

export interface StarterRolePreset {
  role: string;
  skills: string[];
}

export const EXPERIENCE_LEVEL_OPTIONS: { id: ExperienceLevel; label: string; hint: string }[] = [
  { id: "student", label: "Student / Fresh Grad", hint: "Internships, coursework & projects" },
  { id: "early", label: "1–3 Years", hint: "Early-career roles" },
  { id: "mid", label: "3–7 Years", hint: "Growing impact & ownership" },
  { id: "senior", label: "Senior / Lead", hint: "Leadership & strategy" },
  { id: "switcher", label: "Career Switcher", hint: "Transferable strengths" },
];

export const STARTER_ROLE_PRESETS: StarterRolePreset[] = [
  {
    role: "Software Engineer",
    skills: ["TypeScript", "React", "Node.js", "Python", "SQL", "Git", "REST APIs", "Testing"],
  },
  {
    role: "Product Designer",
    skills: ["Figma", "User Research", "Wireframing", "Prototyping", "Design Systems", "Accessibility"],
  },
  {
    role: "Data Analyst",
    skills: ["SQL", "Excel", "Python", "Tableau", "Power BI", "Data Cleaning", "Statistics"],
  },
  {
    role: "Marketing Specialist",
    skills: ["SEO", "Content Strategy", "Google Analytics", "Social Media", "Email Marketing", "Copywriting"],
  },
  {
    role: "Customer Support Specialist",
    skills: ["Zendesk", "Live Chat", "Troubleshooting", "Technical Writing", "CRM", "Empathy"],
  },
  {
    role: "Operations & Admin Coordinator",
    skills: ["Scheduling", "Spreadsheets", "Process Improvement", "Vendor Management", "Documentation"],
  },
  {
    role: "Student / Intern",
    skills: ["Communication", "Teamwork", "Research", "Microsoft Office", "Time Management", "Problem Solving"],
  },
  {
    role: "Sales Associate",
    skills: ["Prospecting", "CRM", "Negotiation", "Client Relations", "Presentations", "Lead Qualification"],
  },
];

export const STARTER_AI_DAILY_LIMIT = 3;
export const STARTER_AI_QUOTA_KEY = "devj_resume_starter_ai_quota";
const DAY_MS = 24 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 9000;

const ACTION_VERBS = [
  "Managed",
  "Built",
  "Developed",
  "Led",
  "Created",
  "Designed",
  "Improved",
  "Streamlined",
  "Organized",
  "Supported",
  "Delivered",
  "Automated",
  "Analyzed",
  "Resolved",
  "Coordinated",
  "Trained",
  "Assisted",
  "Launched",
  "Maintained",
  "Prepared",
  "Reduced",
  "Increased",
  "Operated",
  "Handled",
  "Answered",
  "Helped",
  "Collaborated",
  "Implemented",
];

function readQuotaTimestamps(now: number): number[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(STARTER_AI_QUOTA_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((n): n is number => typeof n === "number" && Number.isFinite(n))
      .filter((ts) => now - ts < DAY_MS && ts <= now + 60_000);
  } catch {
    return [];
  }
}

export function getStarterAiQuota(now = Date.now()): {
  used: number;
  limit: number;
  remaining: number;
  resetAt: number;
} {
  const recent = readQuotaTimestamps(now).sort((a, b) => a - b);
  const used = recent.length;
  const remaining = Math.max(0, STARTER_AI_DAILY_LIMIT - used);
  const resetAt = recent.length > 0 ? recent[0] + DAY_MS : now + DAY_MS;
  return { used, limit: STARTER_AI_DAILY_LIMIT, remaining, resetAt };
}

export function recordStarterAiUsage(now = Date.now()): void {
  if (typeof localStorage === "undefined") return;
  try {
    const recent = readQuotaTimestamps(now);
    recent.push(now);
    localStorage.setItem(STARTER_AI_QUOTA_KEY, JSON.stringify(recent));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts.
  }
}

function capitalize(text: string): string {
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function startsWithActionVerb(line: string): boolean {
  const firstWord = line.split(/\s+/)[0]?.replace(/[^a-zA-Z]/g, "").toLowerCase();
  if (!firstWord) return false;
  return ACTION_VERBS.some((v) => v.toLowerCase() === firstWord);
}

export function formatCasualTextAsBullets(raw: string): string {
  const parts = raw
    .split(/[\n;.]+/)
    .map((p) => p.replace(/^[\s•\-*]+/, "").trim())
    .filter((p) => p.length > 2);

  if (parts.length === 0) return "";

  return parts
    .map((part, idx) => {
      const clean = capitalize(part).replace(/\.+$/, "");
      if (startsWithActionVerb(clean)) {
        return `• ${clean}.`;
      }
      const fallbackVerb = idx % 2 === 0 ? "Delivered" : "Supported";
      const lowerStart = clean.charAt(0).toLowerCase() + clean.slice(1);
      return `• ${fallbackVerb} ${lowerStart}.`;
    })
    .join("\n");
}

function buildSummary(answers: StarterPackAnswers): string {
  const role = answers.targetRole.trim() || "Professional";
  const topSkills = answers.skills.map((s) => s.trim()).filter(Boolean).slice(0, 4);
  const skillsPhrase =
    topSkills.length > 0 ? ` with hands-on strengths in ${topSkills.join(", ")}` : "";

  switch (answers.level) {
    case "student":
      return `Motivated ${role} candidate${skillsPhrase}. Eager to contribute strong fundamentals, fast learning, and reliable execution in a collaborative team environment.`;
    case "early":
      return `Detail-oriented ${role}${skillsPhrase}. Brings practical experience turning everyday team priorities into clear, dependable outcomes.`;
    case "mid":
      return `Results-focused ${role}${skillsPhrase}. Known for owning projects end-to-end, improving workflows, and collaborating across teams to deliver consistent quality.`;
    case "senior":
      return `Experienced ${role}${skillsPhrase}. Proven ability to guide complex initiatives, mentor teammates, and align execution with clear business goals.`;
    case "switcher":
      return `Adaptable aspiring ${role}${skillsPhrase}. Combines transferable problem-solving and communication strengths from prior experience to ramp up quickly.`;
  }
}

export function buildStarterPackLocally(answers: StarterPackAnswers): ResumeData {
  const experience: ExperienceItem[] = [];
  const projects: ProjectItem[] = [];

  for (const item of answers.experiences) {
    const title = item.title.trim();
    const org = item.organization.trim();
    const summary = item.summary.trim();
    if (!title && !org && !summary) continue;

    const description = formatCasualTextAsBullets(summary);
    if (item.isProject) {
      projects.push({
        id: generateId(),
        name: title || org || "Featured Project",
        role: org || "Contributor",
        link: "",
        startDate: "",
        endDate: "",
        description,
      });
    } else {
      experience.push({
        id: generateId(),
        company: org || "Organization",
        position: title || answers.targetRole.trim() || "Team Member",
        location: "",
        startDate: "",
        endDate: "",
        current: false,
        description,
      });
    }
  }

  const education: EducationItem[] = [];
  if (answers.education && (answers.education.school.trim() || answers.education.degree.trim())) {
    education.push({
      id: generateId(),
      school: answers.education.school.trim() || "School",
      degree: answers.education.degree.trim(),
      fieldOfStudy: "",
      location: "",
      startDate: "",
      endDate: answers.education.year.trim(),
      current: false,
      gpa: "",
    });
  }

  const cleanedSkills = Array.from(
    new Set(answers.skills.map((s) => s.trim()).filter(Boolean))
  );

  return {
    personalInfo: {
      fullName: answers.fullName.trim(),
      title: answers.targetRole.trim(),
      email: (answers.email || "").trim(),
      phone: "",
      location: (answers.location || "").trim(),
      website: (answers.website || "").trim(),
      summary: buildSummary(answers),
    },
    experience,
    education,
    skills:
      cleanedSkills.length > 0
        ? [{ id: generateId(), category: "Core Skills", skills: cleanedSkills }]
        : [],
    projects,
    certifications: [],
    awards: [],
    languages: [],
    volunteer: [],
    sectionOrder: [...DEFAULT_SECTION_ORDER],
  };
}

function mergeAiResumeWithAnswers(
  aiData: Partial<ResumeData>,
  answers: StarterPackAnswers
): ResumeData {
  const baseline = buildStarterPackLocally(answers);
  const aiInfo = aiData.personalInfo;

  return {
    ...baseline,
    personalInfo: {
      ...baseline.personalInfo,
      summary:
        aiInfo?.summary && aiInfo.summary.trim().length > 15
          ? aiInfo.summary.trim()
          : baseline.personalInfo.summary,
      fullName: answers.fullName.trim() || aiInfo?.fullName?.trim() || "",
      title: answers.targetRole.trim() || aiInfo?.title?.trim() || "",
      email: (answers.email || "").trim() || aiInfo?.email?.trim() || "",
      location: (answers.location || "").trim() || aiInfo?.location?.trim() || "",
      website: (answers.website || "").trim() || aiInfo?.website?.trim() || "",
    },
    experience:
      Array.isArray(aiData.experience) && aiData.experience.length > 0
        ? aiData.experience.map((item, idx) => ({
            ...(baseline.experience[idx] || {
              id: generateId(),
              company: "",
              position: "",
              location: "",
              startDate: "",
              endDate: "",
              current: false,
              description: "",
            }),
            ...item,
            id: item.id || generateId(),
          }))
        : baseline.experience,
    projects:
      Array.isArray(aiData.projects) && aiData.projects.length > 0
        ? aiData.projects.map((item, idx) => ({
            ...(baseline.projects[idx] || {
              id: generateId(),
              name: "",
              role: "",
              link: "",
              startDate: "",
              endDate: "",
              description: "",
            }),
            ...item,
            id: item.id || generateId(),
          }))
        : baseline.projects,
    skills:
      Array.isArray(aiData.skills) && aiData.skills.length > 0
        ? aiData.skills.map((group) => ({
            id: group.id || generateId(),
            category: group.category?.trim() || "Core Skills",
            skills: Array.isArray(group.skills) && group.skills.length > 0
              ? group.skills
              : baseline.skills[0]?.skills || [],
          }))
        : baseline.skills,
  };
}

export async function generateStarterPack(
  answers: StarterPackAnswers,
  fetchImpl: typeof fetch = fetch
): Promise<StarterPackResult> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return {
      resumeData: buildStarterPackLocally(answers),
      source: "local",
      fallbackReason: "Offline mode — drafted instantly on your device.",
    };
  }

  const quota = getStarterAiQuota();
  if (quota.remaining <= 0) {
    return {
      resumeData: buildStarterPackLocally(answers),
      source: "local",
      fallbackReason: "Daily free AI device limit reached (3/day) — drafted locally.",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetchImpl("/api/starter-pack", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: answers.fullName,
        targetRole: answers.targetRole,
        level: answers.level,
        experiences: answers.experiences,
        education: answers.education,
        skills: answers.skills,
        email: answers.email,
        location: answers.location,
        website: answers.website,
      }),
      signal: controller.signal,
    });

    if (response.status === 429) {
      return {
        resumeData: buildStarterPackLocally(answers),
        source: "local",
        fallbackReason: "Rate limit reached — drafted instantly on your device.",
      };
    }

    if (!response.ok) {
      return {
        resumeData: buildStarterPackLocally(answers),
        source: "local",
        fallbackReason: "Free AI helper busy — drafted instantly on your device.",
      };
    }

    const json = (await response.json()) as { resumeData?: Partial<ResumeData> };
    if (!json || !json.resumeData || typeof json.resumeData !== "object") {
      return {
        resumeData: buildStarterPackLocally(answers),
        source: "local",
        fallbackReason: "Invalid AI draft format — drafted instantly on your device.",
      };
    }

    recordStarterAiUsage();
    return {
      resumeData: mergeAiResumeWithAnswers(json.resumeData, answers),
      source: "ai",
    };
  } catch {
    return {
      resumeData: buildStarterPackLocally(answers),
      source: "local",
      fallbackReason: "AI helper unavailable — drafted instantly on your device.",
    };
  } finally {
    clearTimeout(timer);
  }
}
