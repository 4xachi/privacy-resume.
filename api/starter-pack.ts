// Keyless open-source LLM proxy for the Starter Pack Q&A wizard.
// Uses Web Fetch API Request/Response handlers so no extra runtime types are needed.
// Never logs or persists user-submitted answers.

export const RATE_LIMIT_MAX = 5;
export const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const MAX_TRACKED_IPS = 500;
const MAX_TOTAL_CHARS = 2000;
const UPSTREAM_TIMEOUT_MS = 7500;

const VALID_LEVELS = new Set(["student", "early", "mid", "senior", "switcher"]);
const ipHits = new Map<string, number[]>();

interface ValidatedExperience {
  title: string;
  organization: string;
  summary: string;
  isProject?: boolean;
}

interface ValidatedPayload {
  fullName: string;
  targetRole: string;
  level: string;
  experiences: ValidatedExperience[];
  education?: { school: string; degree: string; year: string };
  skills: string[];
  email: string;
  location: string;
  website: string;
}

interface ModelDraft {
  summary?: string;
  experienceBullets?: string[][];
  skillCategory?: string;
}

export function resetRateLimitStore(): void {
  ipHits.clear();
}

export function checkRateLimit(
  ip: string,
  now = Date.now()
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const key = ip || "unknown";

  if (ipHits.size > MAX_TRACKED_IPS) {
    for (const [trackedIp, timestamps] of ipHits.entries()) {
      const fresh = timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
      if (fresh.length === 0) {
        ipHits.delete(trackedIp);
      } else {
        ipHits.set(trackedIp, fresh);
      }
    }
  }

  const recent = (ipHits.get(key) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
    ipHits.set(key, recent);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  recent.push(now);
  ipHits.set(key, recent);
  return {
    allowed: true,
    remaining: Math.max(0, RATE_LIMIT_MAX - recent.length),
    retryAfterSec: 0,
  };
}

export function extractJsonFromModelText<T>(raw: string): T | null {
  if (!raw || typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function validateStarterPayload(
  body: unknown
): { ok: true; data: ValidatedPayload } | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const input = body as Record<string, unknown>;
  const targetRole = typeof input.targetRole === "string" ? input.targetRole.trim() : "";
  const level = typeof input.level === "string" ? input.level.trim() : "";

  if (!targetRole) {
    return { ok: false, error: "Target role is required." };
  }
  if (!VALID_LEVELS.has(level)) {
    return { ok: false, error: "Invalid experience level." };
  }

  const rawExperiences = Array.isArray(input.experiences) ? input.experiences.slice(0, 2) : [];
  const experiences: ValidatedExperience[] = rawExperiences
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      title: typeof item.title === "string" ? item.title.trim() : "",
      organization: typeof item.organization === "string" ? item.organization.trim() : "",
      summary: typeof item.summary === "string" ? item.summary.trim() : "",
      isProject: Boolean(item.isProject),
    }));

  const skills = Array.isArray(input.skills)
    ? input.skills
        .filter((s): s is string => typeof s === "string")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20)
    : [];

  const rawEdu =
    input.education && typeof input.education === "object"
      ? (input.education as Record<string, unknown>)
      : null;
  const education = rawEdu
    ? {
        school: typeof rawEdu.school === "string" ? rawEdu.school.trim() : "",
        degree: typeof rawEdu.degree === "string" ? rawEdu.degree.trim() : "",
        year: typeof rawEdu.year === "string" ? rawEdu.year.trim() : "",
      }
    : undefined;

  const data: ValidatedPayload = {
    fullName: typeof input.fullName === "string" ? input.fullName.trim() : "",
    targetRole,
    level,
    experiences,
    education,
    skills,
    email: typeof input.email === "string" ? input.email.trim() : "",
    location: typeof input.location === "string" ? input.location.trim() : "",
    website: typeof input.website === "string" ? input.website.trim() : "",
  };

  const totalChars = JSON.stringify(data).length;
  if (totalChars > MAX_TOTAL_CHARS) {
    return { ok: false, error: "Payload exceeds maximum allowed size." };
  }

  return { ok: true, data };
}

function buildPrompt(data: ValidatedPayload): string {
  const expLines = data.experiences
    .map(
      (e, idx) =>
        `${idx + 1}. ${e.isProject ? "Project" : "Role"}: ${e.title || data.targetRole} at ${
          e.organization || "N/A"
        } — "${e.summary}"`
    )
    .join("\n");

  return [
    "You are a concise resume writer. Turn casual notes into clean ATS-friendly resume text.",
    "Return ONLY valid JSON with this exact shape:",
    '{"summary":"2 concise sentences","experienceBullets":[["bullet 1","bullet 2"]],"skillCategory":"Core Skills"}',
    "Rules: no invented metrics, no fake companies, keep every bullet under 20 words, start bullets with action verbs.",
    `Target Role: ${data.targetRole}`,
    `Experience Level: ${data.level}`,
    `Skills: ${data.skills.join(", ") || "None listed"}`,
    `Experiences:\n${expLines || "None listed"}`,
  ].join("\n");
}

async function callOpenSourceModel(
  url: string,
  model: string,
  prompt: string
): Promise<ModelDraft | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
        format: "json",
      }),
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const payload = (await res.json()) as { response?: string };
    if (!payload?.response) return null;

    const parsed = extractJsonFromModelText<ModelDraft>(payload.response);
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function makeBullets(bullets: unknown, fallbackSummary: string): string {
  if (Array.isArray(bullets)) {
    const cleaned = bullets
      .filter((b): b is string => typeof b === "string")
      .map((b) => b.replace(/^[\s•\-*]+/, "").trim())
      .filter((b) => b.length > 3)
      .slice(0, 4);
    if (cleaned.length > 0) {
      return cleaned.map((b) => `• ${b}`).join("\n");
    }
  }
  const parts = fallbackSummary
    .split(/[\n;.]+/)
    .map((p) => p.replace(/^[\s•\-*]+/, "").trim())
    .filter((p) => p.length > 2);
  return parts.map((p) => `• ${p.charAt(0).toUpperCase() + p.slice(1)}`).join("\n");
}

function buildResumeDataFromDraft(data: ValidatedPayload, draft: ModelDraft) {
  const experience: Array<Record<string, unknown>> = [];
  const projects: Array<Record<string, unknown>> = [];

  data.experiences.forEach((item, idx) => {
    if (!item.title && !item.organization && !item.summary) return;
    const modelBullets = Array.isArray(draft.experienceBullets)
      ? draft.experienceBullets[idx]
      : undefined;
    const description = makeBullets(modelBullets, item.summary);

    if (item.isProject) {
      projects.push({
        id: `sp-proj-${idx + 1}`,
        name: item.title || item.organization || "Project",
        role: item.organization || "Contributor",
        link: "",
        startDate: "",
        endDate: "",
        description,
      });
    } else {
      experience.push({
        id: `sp-exp-${idx + 1}`,
        company: item.organization || "Organization",
        position: item.title || data.targetRole,
        location: "",
        startDate: "",
        endDate: "",
        current: false,
        description,
      });
    }
  });

  const education =
    data.education && (data.education.school || data.education.degree)
      ? [
          {
            id: "sp-edu-1",
            school: data.education.school || "School",
            degree: data.education.degree,
            fieldOfStudy: "",
            location: "",
            startDate: "",
            endDate: data.education.year,
            current: false,
            gpa: "",
          },
        ]
      : [];

  return {
    personalInfo: {
      fullName: data.fullName,
      title: data.targetRole,
      email: data.email,
      phone: "",
      location: data.location,
      website: data.website,
      summary: typeof draft.summary === "string" ? draft.summary.trim() : "",
    },
    experience,
    education,
    skills:
      data.skills.length > 0
        ? [
            {
              id: "sp-skill-1",
              category:
                typeof draft.skillCategory === "string" && draft.skillCategory.trim()
                  ? draft.skillCategory.trim()
                  : "Core Skills",
              skills: data.skills,
            },
          ]
        : [],
    projects,
    certifications: [],
    awards: [],
    languages: [],
    volunteer: [],
  };
}

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function POST(request: Request): Promise<Response> {
  const ip = getClientIp(request);
  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    return new Response(JSON.stringify({ error: "Rate limit exceeded. Try again later." }), {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(limit.retryAfterSec),
      },
    });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const validated = validateStarterPayload(body);
  if (validated.ok === false) {
    return new Response(
      JSON.stringify({ error: "error" in validated ? validated.error : "Invalid payload." }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  const llmUrl = process.env.STARTER_LLM_URL || "https://mlvoca.com/api/generate";
  const primaryModel = process.env.STARTER_LLM_MODEL || "deepseek-r1:1.5b";
  const prompt = buildPrompt(validated.data);

  const draft =
    (await callOpenSourceModel(llmUrl, primaryModel, prompt)) ||
    (primaryModel !== "tinyllama"
      ? await callOpenSourceModel(llmUrl, "tinyllama", prompt)
      : null);

  if (!draft) {
    return new Response(JSON.stringify({ error: "Open-source model unavailable." }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }

  const resumeData = buildResumeDataFromDraft(validated.data, draft);
  return new Response(JSON.stringify({ resumeData }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "X-RateLimit-Remaining": String(limit.remaining),
    },
  });
}
