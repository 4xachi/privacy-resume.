import { describe, expect, it } from "vitest";
import { buildCoverLetterTypst, buildResumeTypst } from "../typst/templates";
import { createSampleResumeData } from "../store";
import { createDefaultCoverLetter } from "../utils";
import { TemplateId } from "../../types";

const ALL_TEMPLATES: TemplateId[] = [
  "modern",
  "minimalist",
  "executive",
  "creative",
  "ats-pro",
  "academic",
  "compact-tech",
  "editorial",
];

describe("Typst template generator", () => {
  it("generates valid Typst code for all 8 templates", () => {
    const sample = createSampleResumeData();
    for (const tpl of ALL_TEMPLATES) {
      const code = buildResumeTypst(sample, tpl, {
        paperSize: "a4",
        accentColor: "#2563EB",
        density: "balanced",
      });
      expect(code).toContain('paper: "a4"');
      expect(code).toContain("json.decode(");
      expect(code).toContain("Alex Rivera");
    }
  });

  it("safely JSON-encodes special Typst characters (C#, $100k, @, _, <script>, quotes)", () => {
    const sample = createSampleResumeData();
    sample.personalInfo.fullName = 'Jane "O\'Connor" <script>';
    sample.experience[0].description =
      '• Built C# & ASP.NET API saving $100k/yr_net [2024] *fast* @scale';

    const code = buildResumeTypst(sample, "modern");
    // Data is embedded inside json.decode("...") so Typst never parses raw user markup
    expect(code).toContain('#let data = json.decode("');
    expect(code).toContain('\\\\\\"O\'Connor\\\\\\"');
    expect(code).toContain("$100k/yr_net");
  });

  it("generates matching cover letter Typst code", () => {
    const sample = createSampleResumeData();
    const cl = createDefaultCoverLetter(sample.personalInfo.fullName);
    cl.company = "Acme Corp";
    cl.body = "First paragraph.\n\nSecond paragraph.";
    const code = buildCoverLetterTypst(sample, cl, { paperSize: "letter" });
    expect(code).toContain('paper: "us-letter"');
    expect(code).toContain("Acme Corp");
    expect(code).toContain("First paragraph.");
  });
});
