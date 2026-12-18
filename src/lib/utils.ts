import { CoverLetterData, DesignConfig, Resume, ResumeData, TemplateId } from "../types";

export const DEFAULT_SECTION_ORDER: string[] = [
  "experience",
  "projects",
  "skills",
  "education",
  "certifications",
  "awards",
  "languages",
  "volunteer",
];

export const DEFAULT_DESIGN_CONFIG: DesignConfig = {
  paperSize: "letter",
  fontPairing: "modern",
  accentColor: "#1E3A5F",
  density: "balanced",
  showDeclaration: false,
  declarationText:
    "I hereby declare that all the information provided above is true and correct to the best of my knowledge.",
};

export const createDefaultCoverLetter = (fullName = ""): CoverLetterData => ({
  recipientName: "Hiring Manager",
  recipientTitle: "",
  company: "",
  companyAddress: "",
  date: new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }),
  salutation: "Dear Hiring Manager,",
  body: "",
  signOff: fullName ? `Sincerely,\n${fullName}` : "Sincerely,",
});

export function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 11)}`;
}

/**
 * Allows only safe URL schemes (https, http, mailto, tel).
 * Bare domains (e.g. "github.com/user") are normalized to https://.
 * Dangerous schemes (javascript:, data:, vbscript:) return null.
 */
export function sanitizeUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Reject control characters or whitespace-obfuscated schemes
  const cleaned = trimmed.replace(/[\u0000-\u001F\u007F]/g, "");
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(cleaned);

  if (hasScheme) {
    try {
      const parsed = new URL(cleaned);
      if (["https:", "http:", "mailto:", "tel:"].includes(parsed.protocol)) {
        return parsed.toString();
      }
      return null;
    } catch {
      return null;
    }
  }

  // Bare email
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
    return `mailto:${cleaned}`;
  }

  // Bare domain / path
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(cleaned)) {
    try {
      return new URL(`https://${cleaned}`).toString();
    } catch {
      return null;
    }
  }

  return null;
}

const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/**
 * Formats YYYY-MM, YYYY, MM/YYYY, or free-form dates like "Jun 2021" / "Jan-2023"
 * without ever returning "Invalid Date".
 */
export function formatDate(dateStr: string | undefined | null): string {
  if (!dateStr) return "";
  const trimmed = dateStr.trim();
  if (!trimmed) return "";

  // Strict YYYY-MM
  const ymMatch = /^(\d{4})-(\d{1,2})$/.exec(trimmed);
  if (ymMatch) {
    const year = ymMatch[1];
    const monthIdx = parseInt(ymMatch[2], 10) - 1;
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${MONTHS_SHORT[monthIdx]} ${year}`;
    }
    return year;
  }

  // MM/YYYY
  const mSlashY = /^(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (mSlashY) {
    const monthIdx = parseInt(mSlashY[1], 10) - 1;
    const year = mSlashY[2];
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${MONTHS_SHORT[monthIdx]} ${year}`;
    }
  }

  // Month-Year like "Jan-2023"
  const mDashY = /^([A-Za-z]{3,9})-(\d{4})$/.exec(trimmed);
  if (mDashY) {
    return `${mDashY[1].slice(0, 3)} ${mDashY[2]}`;
  }

  return trimmed;
}

export function normalizeResumeData(data: Partial<ResumeData> | undefined): ResumeData {
  return {
    personalInfo: {
      fullName: data?.personalInfo?.fullName ?? "",
      title: data?.personalInfo?.title ?? "",
      email: data?.personalInfo?.email ?? "",
      phone: data?.personalInfo?.phone ?? "",
      location: data?.personalInfo?.location ?? "",
      website: data?.personalInfo?.website ?? "",
      summary: data?.personalInfo?.summary ?? "",
    },
    experience: Array.isArray(data?.experience) ? data.experience : [],
    education: Array.isArray(data?.education) ? data.education : [],
    skills: Array.isArray(data?.skills) ? data.skills : [],
    projects: Array.isArray(data?.projects) ? data.projects : [],
    certifications: Array.isArray(data?.certifications) ? data.certifications : [],
    awards: Array.isArray(data?.awards) ? data.awards : [],
    languages: Array.isArray(data?.languages) ? data.languages : [],
    volunteer: Array.isArray(data?.volunteer) ? data.volunteer : [],
    sectionOrder:
      Array.isArray(data?.sectionOrder) && data.sectionOrder.length > 0
        ? data.sectionOrder
        : [...DEFAULT_SECTION_ORDER],
  };
}

const VALID_TEMPLATES: TemplateId[] = [
  "modern",
  "minimalist",
  "executive",
  "creative",
  "ats-pro",
  "academic",
  "compact-tech",
  "editorial",
];

export function normalizeResume(raw: Resume): Resume {
  const resumeData = normalizeResumeData(raw.resumeData);
  const template: TemplateId = VALID_TEMPLATES.includes(raw.template as TemplateId)
    ? (raw.template as TemplateId)
    : "modern";

  return {
    ...raw,
    template,
    resumeData,
    design: {
      ...DEFAULT_DESIGN_CONFIG,
      ...(raw.design || {}),
    },
    coverLetter: {
      ...createDefaultCoverLetter(resumeData.personalInfo.fullName),
      ...(raw.coverLetter || {}),
    },
    snapshots: Array.isArray(raw.snapshots) ? raw.snapshots : [],
  };
}

export function slugifyFilename(name: string, fallback = "resume"): string {
  const clean = (name || "")
    .trim()
    .replace(/[^a-zA-Z0-9_\-\s]/g, "")
    .replace(/\s+/g, "_");
  return clean || fallback;
}
