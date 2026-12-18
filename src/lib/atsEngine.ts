import { ResumeAnalysis, ResumeData, SectionScore } from "../types";

const STOPWORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "has", "have",
  "he", "in", "is", "it", "its", "of", "on", "or", "that", "the", "to", "was",
  "were", "will", "with", "you", "your", "we", "our", "they", "their", "this",
  "these", "those", "but", "not", "all", "any", "can", "may", "must", "should",
  "would", "could", "about", "into", "over", "after", "before", "between", "such",
  "than", "then", "them", "what", "when", "where", "which", "who", "why", "how",
  "work", "working", "experience", "years", "year", "role", "team", "company",
  "ability", "skills", "skill", "strong", "excellent", "good", "great", "including",
  "required", "preferred", "responsibilities", "qualifications", "requirements",
  "join", "looking", "seeking", "position", "job", "candidate", "ideal", "help",
  "build", "building", "using", "used", "across", "within", "well", "etc",
]);

const WEAK_VERBS = [
  "responsible for",
  "helped",
  "worked on",
  "assisted with",
  "duties included",
  "handled",
  "tasked with",
  "participated in",
];

const STRONG_VERBS = [
  "Architected", "Engineered", "Spearheaded", "Accelerated", "Reduced",
  "Increased", "Delivered", "Launched", "Automated", "Optimized",
  "Designed", "Mentored", "Scaled", "Directed", "Pioneered",
];

export interface BulletAudit {
  totalBullets: number;
  quantifiedBullets: number;
  quantifiedRatio: number;
  weakPhrasesFound: string[];
  suggestedVerbs: string[];
}

export interface OfflineMatchHeatmap {
  matchScore: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  keywordDensity: number;
  bulletAudit: BulletAudit;
  atsChecklist: { label: string; passed: boolean; tip: string }[];
}

function flattenResumeText(data: ResumeData): string {
  const parts: string[] = [
    data.personalInfo.fullName,
    data.personalInfo.title,
    data.personalInfo.summary,
    ...data.experience.flatMap((e) => [e.position, e.company, e.description]),
    ...data.education.flatMap((e) => [e.degree, e.fieldOfStudy, e.school]),
    ...data.skills.flatMap((s) => [s.category, ...s.skills]),
    ...data.projects.flatMap((p) => [p.name, p.role, p.description]),
    ...data.certifications.flatMap((c) => [c.name, c.issuer]),
    ...data.awards.flatMap((a) => [a.title, a.description]),
    ...data.volunteer.flatMap((v) => [v.role, v.organization, v.description]),
  ];
  return parts.filter(Boolean).join(" ").toLowerCase();
}

export function extractJobKeywords(jobDescription: string, limit = 28): string[] {
  if (!jobDescription.trim()) return [];
  const rawTokens = jobDescription
    .replace(/[/(),;:!?[\]{}"]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^\.+|\.+$/g, "").trim())
    .filter((t) => t.length >= 2);

  const counts = new Map<string, { display: string; score: number }>();

  for (const token of rawTokens) {
    const lower = token.toLowerCase();
    if (STOPWORDS.has(lower) || /^\d+$/.test(lower)) continue;

    // Boost technical/acronym/camelCase/symbol tokens (e.g. TypeScript, AWS, C#, CI/CD, React)
    const isTechLike =
      /[A-Z]/.test(token.slice(1)) ||
      /^[A-Z]{2,}$/.test(token) ||
      /[+#.]/.test(token);

    const existing = counts.get(lower);
    const weight = isTechLike ? 2.2 : 1;
    if (existing) {
      existing.score += weight;
    } else {
      counts.set(lower, { display: token, score: weight });
    }
  }

  return Array.from(counts.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.display);
}

export function auditBullets(data: ResumeData): BulletAudit {
  const allLines = [
    ...data.experience.map((e) => e.description),
    ...data.projects.map((p) => p.description),
    ...data.volunteer.map((v) => v.description),
  ]
    .flatMap((block) => (block || "").split("\n"))
    .map((l) => l.trim())
    .filter((l) => l.length > 8);

  let quantifiedBullets = 0;
  const weakFoundSet = new Set<string>();

  for (const line of allLines) {
    if (/\d+%|\$[\d,]+|\d+\+|\d+x|\d+\s*(users|ms|sec|hours|days|months|k|m)/i.test(line)) {
      quantifiedBullets++;
    }
    const lower = line.toLowerCase();
    for (const weak of WEAK_VERBS) {
      if (lower.includes(weak)) {
        weakFoundSet.add(weak);
      }
    }
  }

  const totalBullets = allLines.length;
  const quantifiedRatio = totalBullets > 0 ? Math.round((quantifiedBullets / totalBullets) * 100) : 0;

  return {
    totalBullets,
    quantifiedBullets,
    quantifiedRatio,
    weakPhrasesFound: Array.from(weakFoundSet),
    suggestedVerbs: STRONG_VERBS.slice(0, 6),
  };
}

export function analyzeJobMatchOffline(
  data: ResumeData,
  jobDescription: string
): OfflineMatchHeatmap {
  const resumeText = flattenResumeText(data);
  const keywords = extractJobKeywords(jobDescription);
  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];

  for (const kw of keywords) {
    const escaped = kw.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
    if (regex.test(resumeText) || resumeText.includes(kw.toLowerCase())) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  const matchScore =
    keywords.length > 0
      ? Math.round((matchedKeywords.length / keywords.length) * 100)
      : 0;

  const bulletAudit = auditBullets(data);

  const atsChecklist = [
    {
      label: "Contact Info Complete",
      passed: Boolean(data.personalInfo.fullName && data.personalInfo.email && data.personalInfo.phone),
      tip: "Include full name, email, and phone number.",
    },
    {
      label: "Professional Summary Present",
      passed: data.personalInfo.summary.trim().length >= 60,
      tip: "Add a 2-3 sentence targeted summary (60+ chars).",
    },
    {
      label: "Quantified Impact Metrics",
      passed: bulletAudit.quantifiedRatio >= 35,
      tip: `Aim for >=35% of bullets with numbers/metrics (currently ${bulletAudit.quantifiedRatio}%).`,
    },
    {
      label: "No Weak Passive Phrasing",
      passed: bulletAudit.weakPhrasesFound.length === 0,
      tip:
        bulletAudit.weakPhrasesFound.length > 0
          ? `Replace: ${bulletAudit.weakPhrasesFound.join(", ")}`
          : "Strong action verbs detected.",
    },
    {
      label: "Core Sections Populated",
      passed: data.experience.length > 0 && data.skills.some((s) => s.skills.length > 0),
      tip: "Include both Experience and categorized Skills.",
    },
  ];

  return {
    matchScore,
    matchedKeywords,
    missingKeywords,
    keywordDensity: matchScore,
    bulletAudit,
    atsChecklist,
  };
}

export function analyzeResumeOffline(data: ResumeData): ResumeAnalysis {
  const bulletAudit = auditBullets(data);
  const hasContact = Boolean(
    data.personalInfo.fullName && data.personalInfo.email && data.personalInfo.phone
  );
  const summaryLen = data.personalInfo.summary.trim().length;
  const totalSkills = data.skills.reduce((acc, g) => acc + g.skills.length, 0);

  const headerScore = hasContact && summaryLen >= 60 ? 95 : hasContact ? 70 : 40;
  const expScore =
    data.experience.length >= 2
      ? Math.min(100, 65 + Math.round(bulletAudit.quantifiedRatio * 0.35))
      : data.experience.length === 1
      ? 65
      : 20;
  const eduScore = data.education.length > 0 ? 95 : 50;
  const skillsScore = totalSkills >= 8 ? 95 : totalSkills >= 4 ? 75 : 40;

  const sectionScores: SectionScore[] = [
    {
      sectionName: "Header & Summary",
      score: headerScore,
      status: headerScore >= 80 ? "good" : headerScore >= 60 ? "average" : "poor",
    },
    {
      sectionName: "Experience & Impact",
      score: expScore,
      status: expScore >= 80 ? "good" : expScore >= 60 ? "average" : "poor",
    },
    {
      sectionName: "Skills",
      score: skillsScore,
      status: skillsScore >= 80 ? "good" : skillsScore >= 60 ? "average" : "poor",
    },
    {
      sectionName: "Education",
      score: eduScore,
      status: eduScore >= 80 ? "good" : eduScore >= 60 ? "average" : "poor",
    },
  ];

  const atsScore = Math.round((headerScore + expScore + skillsScore + eduScore) / 4);
  const suggestions: string[] = [];
  if (!hasContact) suggestions.push("Complete your full name, email, and phone in Header.");
  if (summaryLen < 60) suggestions.push("Expand your Professional Summary to 2-3 impactful sentences.");
  if (bulletAudit.quantifiedRatio < 40) {
    suggestions.push("Add measurable metrics (%, $, latency, users) to more experience bullets.");
  }
  if (bulletAudit.weakPhrasesFound.length > 0) {
    suggestions.push(
      `Replace passive phrases (${bulletAudit.weakPhrasesFound.join(", ")}) with action verbs like ${bulletAudit.suggestedVerbs.slice(0, 3).join(", ")}.`
    );
  }
  if (totalSkills < 6) suggestions.push("Add at least 6-10 relevant technical/domain skills.");

  return {
    atsScore,
    readabilityScore: bulletAudit.weakPhrasesFound.length === 0 ? 90 : 72,
    keywordScore: skillsScore,
    achievementScore: Math.min(100, 40 + bulletAudit.quantifiedRatio),
    sectionScores,
    suggestions,
    matchingKeywords: data.skills.flatMap((s) => s.skills).slice(0, 12),
    missingKeywords: [],
  };
}
