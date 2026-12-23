export interface PersonalInfo {
  fullName: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  summary: string;
  photo?: string;
}

export interface ExperienceItem {
  id: string;
  company: string;
  position: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  description: string;
}

export interface EducationItem {
  id: string;
  school: string;
  degree: string;
  fieldOfStudy: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  gpa: string;
}

export interface SkillGroup {
  id: string;
  category: string;
  skills: string[];
}

export interface ProjectItem {
  id: string;
  name: string;
  role: string;
  link: string;
  startDate: string;
  endDate: string;
  description: string;
}

export interface CertificationItem {
  id: string;
  name: string;
  issuer: string;
  date: string;
  link: string;
}

export interface AwardItem {
  id: string;
  title: string;
  issuer: string;
  date: string;
  description: string;
}

export interface LanguageItem {
  id: string;
  language: string;
  proficiency: string;
}

export interface VolunteerItem {
  id: string;
  organization: string;
  role: string;
  startDate: string;
  endDate: string;
  current: boolean;
  description: string;
}

export interface ResumeData {
  personalInfo: PersonalInfo;
  experience: ExperienceItem[];
  education: EducationItem[];
  skills: SkillGroup[];
  projects: ProjectItem[];
  certifications: CertificationItem[];
  awards: AwardItem[];
  languages: LanguageItem[];
  volunteer: VolunteerItem[];
  sectionOrder?: string[];
}

export type PaperSize = "a4" | "letter";
export type FontPairing = "modern" | "jakarta" | "editorial" | "classic" | "mono";
export type DensityMode = "compact" | "balanced" | "spacious";
export type TemplateId =
  | "modern"
  | "minimalist"
  | "executive"
  | "creative"
  | "ats-pro"
  | "portrait-pro"
  | "academic"
  | "compact-tech"
  | "editorial"
  | "jakes-resume"
  | "harvard"
  | "banner-pro"
  | "dark-sidebar";

export interface DesignConfig {
  paperSize: PaperSize;
  fontPairing: FontPairing;
  accentColor: string;
  density: DensityMode;
  showDeclaration: boolean;
  declarationText: string;
}

export interface CoverLetterData {
  recipientName: string;
  recipientTitle: string;
  company: string;
  companyAddress: string;
  date: string;
  salutation: string;
  body: string;
  signOff: string;
}

export interface ResumeSnapshot {
  id: string;
  label: string;
  createdAt: number;
  resumeData: ResumeData;
  template: TemplateId;
  design: DesignConfig;
}

export type ApplicationStatus =
  | "saved"
  | "applied"
  | "interview"
  | "offer"
  | "rejected";

export interface JobApplication {
  id: string;
  company: string;
  role: string;
  url: string;
  status: ApplicationStatus;
  resumeId: string;
  snapshotId?: string;
  jobDescription: string;
  matchScore?: number;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface Resume {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  resumeData: ResumeData;
  template: TemplateId | string;
  atsScore: number;
  isSample?: boolean;
  isMaster?: boolean;
  parentId?: string;
  targetRole?: string;
  design?: DesignConfig;
  coverLetter?: CoverLetterData;
  snapshots?: ResumeSnapshot[];
}

export interface AISettings {
  geminiApiKey: string;
  geminiApiKeys?: string[];
  preferredModel: string;
  autoSuggestionsEnabled?: boolean;
}

export interface SectionScore {
  sectionName: string;
  score: number;
  status: "good" | "average" | "poor";
}

export interface ResumeAnalysis {
  atsScore: number;
  readabilityScore: number;
  keywordScore: number;
  achievementScore: number;
  sectionScores?: SectionScore[];
  suggestions: string[];
  matchingKeywords: string[];
  missingKeywords: string[];
}

export interface JobMatchResult {
  matchScore: number;
  missingKeywords: string[];
  optimizationSuggestions: string[];
}

export interface Toast {
  id: string;
  message: string;
  type: "success" | "error" | "info" | "warning";
  duration?: number;
}

export type ThemeMode = "system" | "light" | "dark";
export type NavTab =
  | "dashboard"
  | "studio"
  | "tailor"
  | "cover-letter"
  | "tracker"
  | "privacy";
