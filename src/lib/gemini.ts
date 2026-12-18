import { GoogleGenAI, Type } from "@google/genai";
import { CoverLetterData, JobMatchResult, ResumeAnalysis, ResumeData } from "../types";
import { useAppStore } from "./store";
import { DEFAULT_SECTION_ORDER, generateId } from "./utils";

const resumeDataSchema = {
  type: Type.OBJECT,
  properties: {
    personalInfo: {
      type: Type.OBJECT,
      properties: {
        fullName: { type: Type.STRING },
        title: { type: Type.STRING },
        email: { type: Type.STRING },
        phone: { type: Type.STRING },
        location: { type: Type.STRING },
        website: { type: Type.STRING },
        summary: { type: Type.STRING },
      },
      required: ["fullName"],
    },
    experience: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          company: { type: Type.STRING },
          position: { type: Type.STRING },
          location: { type: Type.STRING },
          startDate: { type: Type.STRING },
          endDate: { type: Type.STRING },
          current: { type: Type.BOOLEAN },
          description: { type: Type.STRING },
        },
        required: ["company", "position"],
      },
    },
    education: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          school: { type: Type.STRING },
          degree: { type: Type.STRING },
          fieldOfStudy: { type: Type.STRING },
          location: { type: Type.STRING },
          startDate: { type: Type.STRING },
          endDate: { type: Type.STRING },
          current: { type: Type.BOOLEAN },
          gpa: { type: Type.STRING },
        },
        required: ["school"],
      },
    },
    skills: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING },
          skills: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ["category"],
      },
    },
    projects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          role: { type: Type.STRING },
          link: { type: Type.STRING },
          startDate: { type: Type.STRING },
          endDate: { type: Type.STRING },
          description: { type: Type.STRING },
        },
        required: ["name"],
      },
    },
    certifications: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          issuer: { type: Type.STRING },
          date: { type: Type.STRING },
          link: { type: Type.STRING },
        },
        required: ["name"],
      },
    },
    awards: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          issuer: { type: Type.STRING },
          date: { type: Type.STRING },
          description: { type: Type.STRING },
        },
        required: ["title"],
      },
    },
    languages: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          language: { type: Type.STRING },
          proficiency: { type: Type.STRING },
        },
        required: ["language"],
      },
    },
    volunteer: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          organization: { type: Type.STRING },
          role: { type: Type.STRING },
          startDate: { type: Type.STRING },
          endDate: { type: Type.STRING },
          current: { type: Type.BOOLEAN },
          description: { type: Type.STRING },
        },
        required: ["organization"],
      },
    },
  },
};

function safeParseJson<T>(rawText: string | undefined, fallback: T): T {
  if (!rawText) return fallback;
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

function getAllKeys(overrideKey?: string): string[] {
  if (overrideKey !== undefined) {
    return overrideKey.trim() ? [overrideKey.trim()] : [];
  }
  const { settings } = useAppStore.getState();
  const keys = [
    ...(settings.geminiApiKey ? [settings.geminiApiKey.trim()] : []),
    ...(settings.geminiApiKeys || []).map((k) => k.trim()).filter(Boolean),
  ];
  return Array.from(new Set(keys));
}

async function callGeminiDirect(params: {
  contents: any;
  config?: any;
  overrideKey?: string;
}) {
  const keys = getAllKeys(params.overrideKey);
  if (keys.length === 0) {
    throw new Error("Add your Gemini API key in Privacy & Keys to use AI generation.");
  }

  const preferred = useAppStore.getState().settings.preferredModel || "gemini-2.5-flash";
  const modelsToTry = Array.from(
    new Set([preferred, "gemini-2.5-flash", "gemini-2.0-flash"])
  );

  let lastError: any = null;
  for (const apiKey of keys) {
    const ai = new GoogleGenAI({ apiKey });
    for (const model of modelsToTry) {
      try {
        return await ai.models.generateContent({
          model,
          contents: params.contents,
          config: params.config,
        });
      } catch (err: any) {
        lastError = err;
        const msg = String(err?.message || err || "").toLowerCase();
        if (msg.includes("api_key_invalid") || msg.includes("api key not valid")) {
          break; // try next key
        }
      }
    }
  }
  throw lastError || new Error("Gemini request failed.");
}

function attachPreservedIds(raw: any, original?: ResumeData): ResumeData {
  const mapList = <T extends { id?: string }>(
    list: any[] | undefined,
    origList: T[] | undefined,
    matchFn?: (item: any, orig: T) => boolean
  ) => {
    if (!Array.isArray(list)) return [];
    return list.map((item, idx) => {
      const matched =
        origList?.find((o) => (matchFn ? matchFn(item, o) : false)) ||
        origList?.[idx];
      return {
        ...item,
        id: matched?.id || generateId(),
      };
    });
  };

  return {
    personalInfo: {
      fullName: raw?.personalInfo?.fullName || original?.personalInfo.fullName || "",
      title: raw?.personalInfo?.title || original?.personalInfo.title || "",
      email: raw?.personalInfo?.email || original?.personalInfo.email || "",
      phone: raw?.personalInfo?.phone || original?.personalInfo.phone || "",
      location: raw?.personalInfo?.location || original?.personalInfo.location || "",
      website: raw?.personalInfo?.website || original?.personalInfo.website || "",
      summary: raw?.personalInfo?.summary || original?.personalInfo.summary || "",
    },
    experience: mapList(
      raw?.experience,
      original?.experience,
      (a, b) =>
        a.company?.toLowerCase() === b.company?.toLowerCase() &&
        a.position?.toLowerCase() === b.position?.toLowerCase()
    ),
    education: mapList(raw?.education, original?.education),
    skills: mapList(raw?.skills, original?.skills),
    projects: mapList(
      raw?.projects,
      original?.projects,
      (a, b) => a.name?.toLowerCase() === b.name?.toLowerCase()
    ),
    certifications: mapList(raw?.certifications, original?.certifications),
    awards: mapList(raw?.awards, original?.awards),
    languages: mapList(raw?.languages, original?.languages),
    volunteer: mapList(raw?.volunteer, original?.volunteer),
    sectionOrder: original?.sectionOrder?.length
      ? [...original.sectionOrder]
      : [...DEFAULT_SECTION_ORDER],
  };
}

/**
 * Validates the EXACT key passed in (never silently falls back to stored keys).
 */
export async function validateApiKey(
  apiKey: string
): Promise<{ valid: boolean; error?: string }> {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    return { valid: false, error: "API key cannot be empty." };
  }
  try {
    const ai = new GoogleGenAI({ apiKey: trimmed });
    await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: "Reply with OK",
    });
    return { valid: true };
  } catch (err: any) {
    return {
      valid: false,
      error: err?.message || "Invalid or unauthorized Gemini API key.",
    };
  }
}

export async function parseResumeText(rawText: string): Promise<ResumeData> {
  const response = await callGeminiDirect({
    contents: `Extract structured resume information from the text below. Normalize dates to YYYY-MM when month & year are known, or YYYY when only year is known. Preserve bullet points separated by newlines.\n\nRESUME TEXT:\n${rawText}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: resumeDataSchema,
    },
  });
  const parsed = safeParseJson<any>(response.text, {});
  return attachPreservedIds(parsed);
}

export async function rewriteBullets(
  bullets: string,
  role: string,
  jobDescription?: string
): Promise<string> {
  const jdPart = jobDescription
    ? `\nAlign keywords subtly with this job description:\n${jobDescription.slice(0, 1500)}`
    : "";
  const response = await callGeminiDirect({
    contents: `Rewrite these resume bullets for a ${role || "professional"} role using strong action verbs and measurable impact (XYZ formula). Do not invent fake numbers; keep existing metrics or highlight scope clearly. Return ONLY the rewritten bullet points prefixed with "• ", one per line.${jdPart}\n\nBULLETS:\n${bullets}`,
  });
  return (response.text || bullets).trim();
}

export async function analyzeResume(resumeData: ResumeData): Promise<ResumeAnalysis> {
  const response = await callGeminiDirect({
    contents: `Evaluate this resume for ATS readiness, readability, keywords, and quantified achievements. Return structured JSON.\n\n${JSON.stringify(resumeData)}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          atsScore: { type: Type.NUMBER },
          readabilityScore: { type: Type.NUMBER },
          keywordScore: { type: Type.NUMBER },
          achievementScore: { type: Type.NUMBER },
          sectionScores: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sectionName: { type: Type.STRING },
                score: { type: Type.NUMBER },
                status: { type: Type.STRING },
              },
            },
          },
          suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          matchingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ["atsScore", "suggestions"],
      },
    },
  });
  return safeParseJson<ResumeAnalysis>(response.text, {
    atsScore: 70,
    readabilityScore: 70,
    keywordScore: 70,
    achievementScore: 70,
    suggestions: [],
    matchingKeywords: [],
    missingKeywords: [],
  });
}

export async function matchJobDescription(
  resumeData: ResumeData,
  jobDescription: string
): Promise<JobMatchResult> {
  const response = await callGeminiDirect({
    contents: `Compare this resume against the job description. Return matchScore (0-100), missingKeywords, and concrete optimizationSuggestions.\n\nRESUME:\n${JSON.stringify(resumeData)}\n\nJOB DESCRIPTION:\n${jobDescription}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          matchScore: { type: Type.NUMBER },
          missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          optimizationSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ["matchScore", "missingKeywords", "optimizationSuggestions"],
      },
    },
  });
  return safeParseJson<JobMatchResult>(response.text, {
    matchScore: 0,
    missingKeywords: [],
    optimizationSuggestions: [],
  });
}

export async function tailorResumeData(
  resumeData: ResumeData,
  jobDescription: string
): Promise<ResumeData> {
  const response = await callGeminiDirect({
    contents: `Tailor this resume to the target job description. Improve the summary, experience bullets, and skill ordering to reflect genuine alignment without fabricating employers, degrees, or fake metrics.\n\nRESUME:\n${JSON.stringify(resumeData)}\n\nJOB DESCRIPTION:\n${jobDescription}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: resumeDataSchema,
    },
  });
  const parsed = safeParseJson<any>(response.text, resumeData);
  return attachPreservedIds(parsed, resumeData);
}

export async function atsAutoFixResume(resumeData: ResumeData): Promise<ResumeData> {
  const response = await callGeminiDirect({
    contents: `Polish this resume for maximum ATS clarity, strong action verbs, and concise phrasing without inventing false experience or metrics.\n\nRESUME:\n${JSON.stringify(resumeData)}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: resumeDataSchema,
    },
  });
  const parsed = safeParseJson<any>(response.text, resumeData);
  return attachPreservedIds(parsed, resumeData);
}

export async function generateCoverLetterAI(
  resumeData: ResumeData,
  jobDescription: string,
  company: string,
  role: string,
  tone: "executive" | "confident" | "warm" = "confident"
): Promise<Partial<CoverLetterData>> {
  const response = await callGeminiDirect({
    contents: `Write a crisp, 3-paragraph ${tone} cover letter body (no salutation/sign-off headers, just the 3 paragraphs separated by blank lines) for ${resumeData.personalInfo.fullName || "the candidate"} applying to ${role || "the role"} at ${company || "the company"}. Ground every claim in the resume below.\n\nRESUME:\n${JSON.stringify(resumeData)}\n\nJOB DESCRIPTION:\n${jobDescription}`,
  });

  return {
    company,
    salutation: "Dear Hiring Manager,",
    body: (response.text || "").trim(),
    signOff: resumeData.personalInfo.fullName
      ? `Sincerely,\n${resumeData.personalInfo.fullName}`
      : "Sincerely,",
  };
}
