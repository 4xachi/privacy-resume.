import { describe, expect, it } from "vitest";
import { analyzeJobMatchOffline, analyzeResumeOffline, extractJobKeywords } from "../atsEngine";
import { createSampleResumeData } from "../store";

describe("atsEngine (offline)", () => {
  it("extracts relevant keywords and computes JD match heatmap", () => {
    const sample = createSampleResumeData();
    const jd = `
      We are hiring a Senior Full Stack Engineer with deep experience in TypeScript, React,
      Node.js, PostgreSQL, Docker, AWS, and Terraform. Experience with GraphQL and CI/CD is a plus.
    `;
    const keywords = extractJobKeywords(jd);
    expect(keywords.some((k) => k.toLowerCase() === "typescript")).toBe(true);
    expect(keywords.some((k) => k.toLowerCase() === "terraform")).toBe(true);

    const heatmap = analyzeJobMatchOffline(sample, jd);
    expect(heatmap.matchScore).toBeGreaterThan(50);
    expect(heatmap.matchedKeywords.map((k) => k.toLowerCase())).toContain("typescript");
    expect(heatmap.missingKeywords.map((k) => k.toLowerCase())).toContain("terraform");
  });

  it("scores sample resume and audits bullet quantification", () => {
    const sample = createSampleResumeData();
    const analysis = analyzeResumeOffline(sample);
    expect(analysis.atsScore).toBeGreaterThanOrEqual(80);
    expect(analysis.sectionScores?.length).toBe(4);
  });
});
