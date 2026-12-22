import { afterEach, describe, expect, it, vi } from "vitest";
import {
  checkRateLimit,
  extractJsonFromModelText,
  POST,
  resetRateLimitStore,
  validateStarterPayload,
} from "../starter-pack";

describe("api/starter-pack helpers", () => {
  it("extractJsonFromModelText strips <think> blocks and markdown code fences", () => {
    const raw = `<think>Let me craft a great summary.</think>
\`\`\`json
{"summary":"Sharp engineer.","experienceBullets":[["Built APIs"]],"skillCategory":"Core Skills"}
\`\`\``;

    const parsed = extractJsonFromModelText<{
      summary: string;
      experienceBullets: string[][];
      skillCategory: string;
    }>(raw);

    expect(parsed).toEqual({
      summary: "Sharp engineer.",
      experienceBullets: [["Built APIs"]],
      skillCategory: "Core Skills",
    });
  });

  it("validateStarterPayload accepts valid payloads and rejects missing or oversized ones", () => {
    const valid = validateStarterPayload({
      fullName: "Sam",
      targetRole: "Data Analyst",
      level: "mid",
      experiences: [{ title: "Analyst", organization: "Acme", summary: "Built dashboards" }],
      skills: ["SQL", "Excel"],
    });
    expect(valid.ok).toBe(true);

    expect(validateStarterPayload(null).ok).toBe(false);
    expect(validateStarterPayload({ targetRole: "", level: "mid" }).ok).toBe(false);
    expect(validateStarterPayload({ targetRole: "Dev", level: "wizard" }).ok).toBe(false);

    const oversized = validateStarterPayload({
      fullName: "Sam",
      targetRole: "Data Analyst",
      level: "mid",
      experiences: [{ title: "Analyst", organization: "Acme", summary: "x".repeat(2500) }],
      skills: [],
    });
    expect(oversized.ok).toBe(false);
  });

  it("checkRateLimit allows 5 requests per hour per IP and blocks the 6th", () => {
    resetRateLimitStore();
    const t0 = 1_700_000_000_000;

    for (let i = 0; i < 5; i++) {
      const res = checkRateLimit("203.0.113.10", t0 + i * 1000);
      expect(res.allowed).toBe(true);
    }

    const blocked = checkRateLimit("203.0.113.10", t0 + 6000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);

    // Different IP is unaffected
    expect(checkRateLimit("203.0.113.11", t0 + 6000).allowed).toBe(true);

    // After 1 hour window, original IP is allowed again
    expect(checkRateLimit("203.0.113.10", t0 + 3600_000 + 1000).allowed).toBe(true);
  });
});

describe("api/starter-pack POST handler", () => {
  afterEach(() => {
    resetRateLimitStore();
    vi.unstubAllGlobals();
  });

  const makeRequest = (body: unknown, ip = "198.51.100.7") =>
    new Request("https://example.com/api/starter-pack", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": ip,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });

  it("returns 400 on invalid JSON or missing targetRole", async () => {
    const badJson = await POST(makeRequest("{broken-json", "198.51.100.1"));
    expect(badJson.status).toBe(400);

    const missingRole = await POST(
      makeRequest({ targetRole: "", level: "early" }, "198.51.100.2")
    );
    expect(missingRole.status).toBe(400);
  });

  it("returns 200 with structured resumeData and strips <think> blocks", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            response: `<think>drafting</think>\n\`\`\`json\n{"summary":"Sharp support specialist with strong communication.","experienceBullets":[["Resolved customer tickets efficiently","Trained two new teammates"]],"skillCategory":"Support Skills"}\n\`\`\``,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    const res = await POST(
      makeRequest({
        fullName: "Jordan Lee",
        targetRole: "Customer Support Specialist",
        level: "early",
        experiences: [
          {
            title: "Support Associate",
            organization: "HelpDesk Co",
            summary: "answered emails and helped train new hires",
          },
        ],
        skills: ["Zendesk", "Live Chat"],
      })
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("X-RateLimit-Remaining")).toBe("4");
    const json = (await res.json()) as {
      resumeData: {
        personalInfo: { summary: string; fullName: string };
        experience: Array<{ description: string }>;
        skills: Array<{ category: string; skills: string[] }>;
      };
    };
    expect(json.resumeData.personalInfo.fullName).toBe("Jordan Lee");
    expect(json.resumeData.personalInfo.summary).toBe(
      "Sharp support specialist with strong communication."
    );
    expect(json.resumeData.experience[0].description).toContain(
      "• Resolved customer tickets efficiently"
    );
    expect(json.resumeData.skills[0].category).toBe("Support Skills");
  });

  it("returns 502 when both primary and fallback open-source models fail", async () => {
    const mockFetch = vi.fn(async () => new Response("upstream down", { status: 503 }));
    vi.stubGlobal("fetch", mockFetch);

    const res = await POST(
      makeRequest({ targetRole: "Software Engineer", level: "mid", experiences: [], skills: [] })
    );

    expect(res.status).toBe(502);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("returns 429 with Retry-After after 5 requests from the same IP", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            response: JSON.stringify({
              summary: "Concise test summary.",
              experienceBullets: [],
              skillCategory: "Core Skills",
            }),
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    const payload = { targetRole: "Data Analyst", level: "early", experiences: [], skills: [] };
    for (let i = 0; i < 5; i++) {
      const ok = await POST(makeRequest(payload, "198.51.100.42"));
      expect(ok.status).toBe(200);
    }

    const blocked = await POST(makeRequest(payload, "198.51.100.42"));
    expect(blocked.status).toBe(429);
    const retryAfter = Number(blocked.headers.get("Retry-After"));
    expect(retryAfter).toBeGreaterThan(0);
  });
});
