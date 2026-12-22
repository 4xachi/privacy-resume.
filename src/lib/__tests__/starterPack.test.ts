import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildStarterPackLocally,
  generateStarterPack,
  getStarterAiQuota,
  recordStarterAiUsage,
  STARTER_AI_DAILY_LIMIT,
  STARTER_AI_QUOTA_KEY,
  StarterPackAnswers,
} from "../starterPack";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

const sampleAnswers: StarterPackAnswers = {
  fullName: "Jordan Lee",
  targetRole: "Customer Support Specialist",
  level: "early",
  experiences: [
    {
      title: "Support Associate",
      organization: "HelpDesk Co",
      summary: "answered customer emails and live chat tickets. helped train two new hires",
      isProject: false,
    },
    {
      title: "FAQ Knowledge Base",
      organization: "Personal Project",
      summary: "organized 40 common troubleshooting guides into a searchable Notion wiki",
      isProject: true,
    },
  ],
  education: {
    school: "State University",
    degree: "B.A. Communications",
    year: "2024",
  },
  skills: ["Zendesk", "Live Chat", "Technical Writing"],
  email: "jordan@example.com",
  location: "Manila, PH",
  website: "https://jordan.example.com",
  template: "ats-pro",
};

describe("starterPack", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", createMemoryStorage());
    vi.stubGlobal("navigator", { onLine: true });
  });

  it("buildStarterPackLocally creates summary, action-verb bullets, project vs experience, education, and skills", () => {
    const data = buildStarterPackLocally(sampleAnswers);

    expect(data.personalInfo.fullName).toBe("Jordan Lee");
    expect(data.personalInfo.title).toBe("Customer Support Specialist");
    expect(data.personalInfo.email).toBe("jordan@example.com");
    expect(data.personalInfo.summary).toContain("Customer Support Specialist");
    expect(data.personalInfo.summary).toContain("Zendesk");

    expect(data.experience).toHaveLength(1);
    expect(data.experience[0].company).toBe("HelpDesk Co");
    expect(data.experience[0].description).toContain("• ");
    expect(data.experience[0].description.split("\n")).toHaveLength(2);

    expect(data.projects).toHaveLength(1);
    expect(data.projects[0].name).toBe("FAQ Knowledge Base");
    expect(data.projects[0].description).toContain("• ");

    expect(data.education).toHaveLength(1);
    expect(data.education[0].school).toBe("State University");
    expect(data.education[0].endDate).toBe("2024");

    expect(data.skills).toHaveLength(1);
    expect(data.skills[0].skills).toEqual(["Zendesk", "Live Chat", "Technical Writing"]);
  });

  it("tracks per-device daily AI quota and resets after 24 hours", () => {
    const t0 = 1_700_000_000_000;
    expect(getStarterAiQuota(t0).remaining).toBe(STARTER_AI_DAILY_LIMIT);

    recordStarterAiUsage(t0);
    recordStarterAiUsage(t0 + 1000);
    recordStarterAiUsage(t0 + 2000);

    const exhausted = getStarterAiQuota(t0 + 3000);
    expect(exhausted.used).toBe(3);
    expect(exhausted.remaining).toBe(0);

    const after24h = getStarterAiQuota(t0 + 24 * 60 * 60 * 1000 + 5000);
    expect(after24h.used).toBe(0);
    expect(after24h.remaining).toBe(STARTER_AI_DAILY_LIMIT);
  });

  it("generateStarterPack uses AI response on 200 OK and records device quota", async () => {
    const aiResume = buildStarterPackLocally({
      ...sampleAnswers,
      fullName: "",
      email: "",
    });
    aiResume.personalInfo.summary = "Polished open-source AI summary for Jordan.";

    const mockFetch = vi.fn(async () =>
      new Response(JSON.stringify({ resumeData: aiResume }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const result = await generateStarterPack(sampleAnswers, mockFetch as unknown as typeof fetch);

    expect(result.source).toBe("ai");
    expect(result.resumeData.personalInfo.summary).toBe(
      "Polished open-source AI summary for Jordan."
    );
    // Preserves contact info from answers even if model omitted them
    expect(result.resumeData.personalInfo.fullName).toBe("Jordan Lee");
    expect(result.resumeData.personalInfo.email).toBe("jordan@example.com");
    expect(getStarterAiQuota().used).toBe(1);
  });

  it("generateStarterPack falls back locally on 429 rate limit, network error, or exhausted quota", async () => {
    const rateLimitedFetch = vi.fn(async () => new Response("Too Many Requests", { status: 429 }));
    const r1 = await generateStarterPack(
      sampleAnswers,
      rateLimitedFetch as unknown as typeof fetch
    );
    expect(r1.source).toBe("local");
    expect(r1.fallbackReason).toMatch(/rate|limit/i);
    expect(getStarterAiQuota().used).toBe(0);

    const failingFetch = vi.fn(async () => {
      throw new Error("network down");
    });
    const r2 = await generateStarterPack(sampleAnswers, failingFetch as unknown as typeof fetch);
    expect(r2.source).toBe("local");
    expect(r2.resumeData.experience).toHaveLength(1);

    const now = Date.now();
    localStorage.setItem(
      STARTER_AI_QUOTA_KEY,
      JSON.stringify([now - 1000, now - 2000, now - 3000])
    );
    const shouldNotCall = vi.fn();
    const r3 = await generateStarterPack(sampleAnswers, shouldNotCall as unknown as typeof fetch);
    expect(r3.source).toBe("local");
    expect(r3.fallbackReason).toMatch(/daily|limit|device/i);
    expect(shouldNotCall).not.toHaveBeenCalled();
  });
});
