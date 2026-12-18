import { describe, expect, it } from "vitest";
import { buildCoverLetterTypst, buildResumeTypst } from "../typst/templates";
import { createSampleResumeData } from "../store";
import { createDefaultCoverLetter } from "../utils";
import { FontPairing, TemplateId } from "../../types";

const ALL_TEMPLATES: TemplateId[] = [
  "modern",
  "minimalist",
  "executive",
  "creative",
  "ats-pro",
  "portrait-pro",
  "academic",
  "compact-tech",
  "editorial",
];

describe("Typst template generator", () => {
  it("generates valid Typst code for all 9 templates", () => {
    const sample = createSampleResumeData();
    for (const tpl of ALL_TEMPLATES) {
      const code = buildResumeTypst(
        sample,
        tpl,
        { paperSize: "a4", accentColor: "#1F4E46", density: "balanced" },
        tpl === "portrait-pro"
      );
      expect(code).toContain('paper: "a4"');
      expect(code).toContain("json.decode(");
      expect(code).toContain("Alex Rivera");
    }
  });

  it("keeps ats-pro strictly single-column with zero images or multi-column grids", () => {
    const sample = createSampleResumeData();
    const code = buildResumeTypst(sample, "ats-pro", {}, true);
    expect(code).not.toContain("#image(");
    expect(code).not.toContain("#grid(");
    expect(code).toContain("Professional Summary");
  });

  it("renders 1:1 photo in portrait-pro when hasPhoto is true", () => {
    const sample = createSampleResumeData();
    const withPhoto = buildResumeTypst(sample, "portrait-pro", {}, true);
    expect(withPhoto).toContain("#let has_photo = true");
    expect(withPhoto).toContain('#image("/avatar.jpg"');

    const withoutPhoto = buildResumeTypst(sample, "portrait-pro", {}, false);
    expect(withoutPhoto).toContain("#let has_photo = false");
  });

  it("emits exact loaded font family names for all 5 font pairings", () => {
    const sample = createSampleResumeData();
    const expected: Record<FontPairing, string> = {
      modern: '"Inter"',
      jakarta: '"Plus Jakarta Sans"',
      editorial: '"Lora"',
      classic: '"Lora"',
      mono: '"JetBrains Mono"',
    };
    (Object.keys(expected) as FontPairing[]).forEach((pairing) => {
      const code = buildResumeTypst(sample, "modern", { fontPairing: pairing });
      expect(code).toContain(expected[pairing]);
    });
  });

  it("safely JSON-encodes special Typst characters (C#, $100k, @, _, <script>, quotes)", () => {
    const sample = createSampleResumeData();
    sample.personalInfo.fullName = 'Jane "O\'Connor" <script>';
    sample.experience[0].description =
      '• Built C# & ASP.NET API saving $100k/yr_net [2024] *fast* @scale';

    const code = buildResumeTypst(sample, "modern");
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
