import {
  AwardItem,
  CertificationItem,
  EducationItem,
  ExperienceItem,
  LanguageItem,
  ProjectItem,
  ResumeData,
  SkillGroup,
  VolunteerItem,
} from "../types";
import { DEFAULT_SECTION_ORDER, generateId } from "./utils";

type SectionKey =
  | "summary"
  | "experience"
  | "education"
  | "skills"
  | "projects"
  | "certifications"
  | "awards"
  | "languages"
  | "volunteer";

const SECTION_ALIASES: Array<[SectionKey, RegExp]> = [
  ["summary", /^(professional summary|executive summary|career summary|summary|profile|career objective|objective|about me)$/i],
  ["experience", /^(work experience|professional experience|experience|employment history|employment|work history|career history)$/i],
  ["education", /^(education|academic background|education & training|academic qualifications)$/i],
  ["skills", /^(skills|technical skills|core competencies|competencies|skills & tools|key skills|.*skills)$/i],
  ["projects", /^(projects|key projects|personal projects|selected projects|notable projects)$/i],
  ["certifications", /^(certifications|certificates|licenses & certifications|licenses|certifications & licenses)$/i],
  ["awards", /^(awards|honors|honors & awards|achievements|awards & honors)$/i],
  ["languages", /^(languages|language proficiency)$/i],
  ["volunteer", /^(volunteer|volunteer experience|volunteering|community involvement)$/i],
];

const MONTHS: Record<string, string> = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
};

const DATE_TOKEN =
  "(?:(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?\\s+\\d{4}|\\d{1,2}\\/\\d{4}|\\d{4}-\\d{2}|\\d{4})";
const END_TOKEN = `(?:${DATE_TOKEN}|Present|Current|Now)`;
const DATE_RANGE_RE = new RegExp(`\\s+(${DATE_TOKEN})\\s*[–—-]\\s*(${END_TOKEN})\\s*$`, "i");
const SINGLE_DATE_RE = new RegExp(`\\s+(${DATE_TOKEN})\\s*$`, "i");

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const URL_RE = /(?:https?:\/\/|www\.|(?:linkedin|github)\.com\/)\S+/i;
const PHONE_RE = /(?:\+?\d[\d\s().-]{6,}\d)/;
const BULLET_PREFIX_RE = /^(?:[•●▪▸◦·*-]|\d+[.)])\s+/;
const ROLE_HINT_RE =
  /\b(engineer|developer|intern|manager|director|designer|analyst|specialist|technician|architect|lead|consultant|administrator|coordinator|officer|scientist|researcher|support|mentor|author|lineman|electrician|operator|assistant)\b/i;
const COLUMN_MARKER_RE = /^---\s+.*\s+---$/;

function detectSection(line: string): SectionKey | null {
  const cleaned = line.replace(/:$/, "").trim();
  if (!cleaned || cleaned.length >= 60) return null;
  // Avoid mistaking sentences or contact lines for headings.
  if (/[.@|,]/.test(cleaned)) return null;
  for (const [key, pattern] of SECTION_ALIASES) {
    if (pattern.test(cleaned)) return key;
  }
  return null;
}

function normalizeDateToken(token: string): string {
  const t = token.trim().replace(/\.$/, "");
  const wordMatch = /^([a-z]+)\s+(\d{4})$/i.exec(t);
  if (wordMatch) {
    const mm = MONTHS[wordMatch[1].toLowerCase()];
    if (mm) return `${wordMatch[2]}-${mm}`;
  }
  const slashMatch = /^(\d{1,2})\/(\d{4})$/.exec(t);
  if (slashMatch) {
    return `${slashMatch[2]}-${slashMatch[1].padStart(2, "0")}`;
  }
  const isoMatch = /^(\d{4})-(\d{1,2})$/.exec(t);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}`;
  }
  return t;
}

interface ExtractedDateSpan {
  text: string;
  startDate: string;
  endDate: string;
  current: boolean;
  matched: boolean;
}

function extractDateSpan(line: string, allowSingleAsStart = false): ExtractedDateSpan {
  const rangeMatch = DATE_RANGE_RE.exec(line);
  if (rangeMatch) {
    const startDate = normalizeDateToken(rangeMatch[1]);
    const rawEnd = rangeMatch[2].trim();
    const current = /^(present|current|now)$/i.test(rawEnd);
    return {
      text: line.slice(0, rangeMatch.index).trim().replace(/[|—–-]+$/, "").trim(),
      startDate,
      endDate: current ? "" : normalizeDateToken(rawEnd),
      current,
      matched: true,
    };
  }

  const singleMatch = SINGLE_DATE_RE.exec(line);
  if (singleMatch) {
    const date = normalizeDateToken(singleMatch[1]);
    return {
      text: line.slice(0, singleMatch.index).trim().replace(/[|—–-]+$/, "").trim(),
      startDate: allowSingleAsStart ? date : "",
      endDate: date,
      current: false,
      matched: true,
    };
  }

  return { text: line.trim(), startDate: "", endDate: "", current: false, matched: false };
}

function splitOutsideParens(input: string): string[] {
  const parts: string[] = [];
  let buf = "";
  let depth = 0;

  for (const ch of input) {
    if (ch === "(") depth++;
    else if (ch === ")" && depth > 0) depth--;

    if (ch === "," && depth === 0) {
      const cleaned = buf.trim().replace(/^and\s+/i, "").trim();
      if (cleaned) parts.push(cleaned);
      buf = "";
    } else {
      buf += ch;
    }
  }

  const tail = buf.trim().replace(/^and\s+/i, "").trim();
  if (tail) parts.push(tail);
  return parts;
}

function splitPair(line: string): [string, string] | null {
  const sep = /\s+(?:[—–|]|-)\s+/.exec(line);
  if (sep) {
    return [line.slice(0, sep.index).trim(), line.slice(sep.index + sep[0].length).trim()];
  }
  const at = /\s+at\s+/i.exec(line);
  if (at) {
    return [line.slice(0, at.index).trim(), line.slice(at.index + at[0].length).trim()];
  }
  return null;
}

function formatBullets(lines: string[]): string {
  const bullets: string[] = [];
  const hasExplicitBullets = lines.some((l) => BULLET_PREFIX_RE.test(l));

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    if (BULLET_PREFIX_RE.test(line)) {
      bullets.push(line.replace(BULLET_PREFIX_RE, "").trim());
      continue;
    }

    if (bullets.length === 0) {
      bullets.push(line);
      continue;
    }

    const prev = bullets[bullets.length - 1];
    const startsNewImplicitBullet =
      !hasExplicitBullets && /[.!?]$/.test(prev) && /^[A-Z]/.test(line);

    if (startsNewImplicitBullet) {
      bullets.push(line);
    } else {
      bullets[bullets.length - 1] = `${prev} ${line}`;
    }
  }

  return bullets.map((b) => `• ${b}`).join("\n");
}

function parseHeader(lines: string[], hasSections: boolean): ResumeData["personalInfo"] {
  const personalInfo: ResumeData["personalInfo"] = {
    fullName: "",
    title: "",
    email: "",
    phone: "",
    location: "",
    website: "",
    summary: "",
  };

  if (lines.length === 0) return personalInfo;

  // Unstructured single-block fallback when no headings or contact tokens exist.
  const hasContactToken = lines.some(
    (l) => EMAIL_RE.test(l) || URL_RE.test(l) || PHONE_RE.test(l)
  );
  if (!hasSections && !hasContactToken) {
    personalInfo.summary = lines.join(" ").trim();
    return personalInfo;
  }

  const nonContactLines: string[] = [];
  for (const line of lines) {
    const isContactLine =
      EMAIL_RE.test(line) || URL_RE.test(line) || PHONE_RE.test(line) || /\s[|•·]\s/.test(line);

    if (!isContactLine) {
      nonContactLines.push(line);
      continue;
    }

    const segments = line
      .split(/\s*[|•·]\s*|\s{2,}/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const seg of segments) {
      const email = EMAIL_RE.exec(seg)?.[0];
      if (email && !personalInfo.email) {
        personalInfo.email = email;
        continue;
      }
      const url = URL_RE.exec(seg)?.[0];
      if (url && !personalInfo.website) {
        personalInfo.website = url;
        continue;
      }
      const phone = PHONE_RE.exec(seg)?.[0]?.trim();
      if (phone && !personalInfo.phone && seg.replace(/[\d\s+().-]/g, "").length === 0) {
        personalInfo.phone = phone;
        continue;
      }
      if (!personalInfo.location) {
        personalInfo.location = seg;
      }
    }
  }

  if (nonContactLines[0]) personalInfo.fullName = nonContactLines[0];
  if (nonContactLines[1]) personalInfo.title = nonContactLines[1];
  return personalInfo;
}

function parseExperience(lines: string[]): ExperienceItem[] {
  const items: ExperienceItem[] = [];
  let current: { item: ExperienceItem; body: string[]; checkedSubtitle: boolean } | null = null;

  const flush = () => {
    if (!current) return;
    current.item.description = formatBullets(current.body);
    items.push(current.item);
    current = null;
  };

  for (const line of lines) {
    const span = extractDateSpan(line);
    const isRangeHeader = span.matched && Boolean(span.startDate || span.current);

    if (isRangeHeader) {
      flush();
      const pair = splitPair(span.text);
      let position = span.text;
      let company = "";

      if (pair) {
        const [a, b] = pair;
        if (ROLE_HINT_RE.test(b) && !ROLE_HINT_RE.test(a)) {
          company = a;
          position = b;
        } else {
          position = a;
          company = b;
        }
      }

      current = {
        item: {
          id: generateId(),
          company,
          position,
          location: "",
          startDate: span.startDate,
          endDate: span.endDate,
          current: span.current,
          description: "",
        },
        body: [],
        checkedSubtitle: false,
      };
      continue;
    }

    if (!current) continue;

    if (
      !current.checkedSubtitle &&
      !BULLET_PREFIX_RE.test(line) &&
      !current.item.company &&
      !/[.!?]$/.test(line)
    ) {
      current.checkedSubtitle = true;
      const pair = splitPair(line);
      if (pair) {
        current.item.company = pair[0];
        current.item.location = pair[1];
      } else {
        current.item.company = line;
      }
      continue;
    }

    current.checkedSubtitle = true;
    current.body.push(line);
  }

  flush();
  return items;
}

function parseSkills(lines: string[]): SkillGroup[] {
  const merged: string[] = [];
  for (const line of lines) {
    const clean = line.replace(BULLET_PREFIX_RE, "").trim();
    if (!clean) continue;
    if (!clean.includes(":") && merged.length > 0 && merged[merged.length - 1].includes(":")) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${clean}`;
    } else {
      merged.push(clean);
    }
  }

  const groups: SkillGroup[] = [];
  const uncategorized: string[] = [];

  for (const entry of merged) {
    const colonIdx = entry.indexOf(":");
    if (colonIdx > 0 && colonIdx < 48) {
      const category = entry.slice(0, colonIdx).trim();
      const skills = splitOutsideParens(entry.slice(colonIdx + 1));
      if (category && skills.length > 0) {
        groups.push({ id: generateId(), category, skills });
      }
    } else {
      uncategorized.push(...splitOutsideParens(entry));
    }
  }

  if (uncategorized.length > 0) {
    groups.push({ id: generateId(), category: "Core Skills", skills: uncategorized });
  }
  return groups;
}

function parseEducation(lines: string[]): EducationItem[] {
  const items: EducationItem[] = [];
  let current: EducationItem | null = null;

  for (const line of lines) {
    const span = extractDateSpan(line);
    if (span.matched) {
      if (current) items.push(current);
      current = {
        id: generateId(),
        school: span.text,
        degree: "",
        fieldOfStudy: "",
        location: "",
        startDate: span.startDate,
        endDate: span.endDate,
        current: span.current,
        gpa: "",
      };
      continue;
    }

    if (!current) continue;

    const gpaMatch = /\bGPA[:\s]*([\d.]+(?:\s*\/\s*[\d.]+)?)/i.exec(line);
    if (gpaMatch) {
      current.gpa = gpaMatch[1].replace(/\s+/g, "");
    }

    if (!current.degree) {
      const inMatch = /\s+in\s+/i.exec(line);
      if (inMatch) {
        current.degree = line.slice(0, inMatch.index).trim();
        current.fieldOfStudy = line.slice(inMatch.index + inMatch[0].length).trim();
      } else {
        current.degree = line;
      }
    } else if (!current.location && !gpaMatch) {
      current.location = line;
    }
  }

  if (current) items.push(current);
  return items;
}

function parseCertifications(lines: string[]): CertificationItem[] {
  const items: CertificationItem[] = [];
  for (const line of lines) {
    const clean = line.replace(BULLET_PREFIX_RE, "").trim();
    if (!clean) continue;
    const span = extractDateSpan(clean);
    const pair = splitPair(span.text);
    const [name, issuer] = pair
      ? pair
      : span.text.includes(",")
        ? [
            span.text.slice(0, span.text.indexOf(",")).trim(),
            span.text.slice(span.text.indexOf(",") + 1).trim(),
          ]
        : [span.text, ""];

    items.push({
      id: generateId(),
      name,
      issuer,
      date: span.endDate || span.startDate,
      link: "",
    });
  }
  return items;
}

function parseProjects(lines: string[]): ProjectItem[] {
  const items: ProjectItem[] = [];
  let current: { item: ProjectItem; body: string[] } | null = null;

  const flush = () => {
    if (!current) return;
    current.item.description = formatBullets(current.body);
    items.push(current.item);
    current = null;
  };

  for (const line of lines) {
    const span = extractDateSpan(line);
    if (span.matched) {
      flush();
      const pair = splitPair(span.text);
      current = {
        item: {
          id: generateId(),
          name: pair ? pair[0] : span.text,
          role: pair ? pair[1] : "",
          link: "",
          startDate: span.startDate,
          endDate: span.endDate,
          description: "",
        },
        body: [],
      };
      continue;
    }

    if (!current) continue;
    const url = URL_RE.exec(line)?.[0];
    if (url && !current.item.link && line.trim() === url) {
      current.item.link = url;
      continue;
    }
    current.body.push(line);
  }

  flush();
  return items;
}

function parseAwards(lines: string[]): AwardItem[] {
  const items: AwardItem[] = [];
  let current: AwardItem | null = null;

  for (const line of lines) {
    const span = extractDateSpan(line);
    if (span.matched || !current) {
      if (current) items.push(current);
      const pair = splitPair(span.text);
      current = {
        id: generateId(),
        title: pair ? pair[0] : span.text,
        issuer: pair ? pair[1] : "",
        date: span.endDate || span.startDate,
        description: "",
      };
      continue;
    }
    current.description = current.description ? `${current.description} ${line}` : line;
  }

  if (current) items.push(current);
  return items;
}

function parseLanguages(lines: string[]): LanguageItem[] {
  const items: LanguageItem[] = [];
  for (const line of lines) {
    const clean = line.replace(BULLET_PREFIX_RE, "").trim();
    if (!clean) continue;
    const pair = splitPair(clean);
    if (pair) {
      items.push({ id: generateId(), language: pair[0], proficiency: pair[1] });
    } else if (clean.includes(":")) {
      const idx = clean.indexOf(":");
      items.push({
        id: generateId(),
        language: clean.slice(0, idx).trim(),
        proficiency: clean.slice(idx + 1).trim(),
      });
    } else {
      items.push({ id: generateId(), language: clean, proficiency: "" });
    }
  }
  return items;
}

function parseVolunteer(lines: string[]): VolunteerItem[] {
  const items: VolunteerItem[] = [];
  let current: { item: VolunteerItem; body: string[] } | null = null;

  const flush = () => {
    if (!current) return;
    current.item.description = formatBullets(current.body);
    items.push(current.item);
    current = null;
  };

  for (const line of lines) {
    const span = extractDateSpan(line);
    if (span.matched) {
      flush();
      const pair = splitPair(span.text);
      current = {
        item: {
          id: generateId(),
          role: pair ? pair[0] : span.text,
          organization: pair ? pair[1] : "",
          startDate: span.startDate,
          endDate: span.endDate,
          current: span.current,
          description: "",
        },
        body: [],
      };
      continue;
    }
    if (current) current.body.push(line);
  }

  flush();
  return items;
}

export function parseResumeTextLocally(rawText: string): ResumeData {
  const lines = rawText
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !COLUMN_MARKER_RE.test(l));

  const headerLines: string[] = [];
  const buckets = new Map<SectionKey, string[]>();
  let activeSection: SectionKey | null = null;

  for (const line of lines) {
    const heading = detectSection(line);
    if (heading) {
      activeSection = heading;
      if (!buckets.has(heading)) buckets.set(heading, []);
      continue;
    }
    if (activeSection) {
      buckets.get(activeSection)!.push(line);
    } else {
      headerLines.push(line);
    }
  }

  const personalInfo = parseHeader(headerLines, buckets.size > 0);
  const summaryLines = buckets.get("summary") || [];
  if (summaryLines.length > 0) {
    personalInfo.summary = summaryLines.join(" ").replace(/\s+/g, " ").trim();
  }

  return {
    personalInfo,
    experience: parseExperience(buckets.get("experience") || []),
    education: parseEducation(buckets.get("education") || []),
    skills: parseSkills(buckets.get("skills") || []),
    projects: parseProjects(buckets.get("projects") || []),
    certifications: parseCertifications(buckets.get("certifications") || []),
    awards: parseAwards(buckets.get("awards") || []),
    languages: parseLanguages(buckets.get("languages") || []),
    volunteer: parseVolunteer(buckets.get("volunteer") || []),
    sectionOrder: [...DEFAULT_SECTION_ORDER],
  };
}
