import { describe, expect, it } from "vitest";
import { formatDate, normalizeResume, sanitizeUrl, slugifyFilename, templateSupportsPhoto } from "../utils";
import { Resume } from "../../types";

describe("sanitizeUrl", () => {
  it("allows https, http, mailto, tel", () => {
    expect(sanitizeUrl("https://alex.dev/cv")).toBe("https://alex.dev/cv");
    expect(sanitizeUrl("http://example.com")).toBe("http://example.com/");
    expect(sanitizeUrl("mailto:a@b.com")).toBe("mailto:a@b.com");
    expect(sanitizeUrl("tel:+15551234")).toBe("tel:+15551234");
  });

  it("normalizes bare domains and emails", () => {
    expect(sanitizeUrl("github.com/alex")).toBe("https://github.com/alex");
    expect(sanitizeUrl("alex@domain.io")).toBe("mailto:alex@domain.io");
  });

  it("blocks javascript:, data:, and vbscript: XSS vectors", () => {
    expect(sanitizeUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeUrl("JaVaScRiPt:alert(document.cookie)")).toBeNull();
    expect(sanitizeUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(sanitizeUrl("vbscript:msgbox(1)")).toBeNull();
  });
});

describe("formatDate", () => {
  it("formats YYYY-MM, MM/YYYY, and Month-Year without Invalid Date", () => {
    expect(formatDate("2023-01")).toBe("Jan 2023");
    expect(formatDate("06/2021")).toBe("Jun 2021");
    expect(formatDate("Jan-2023")).toBe("Jan 2023");
    expect(formatDate("June 2021")).toBe("June 2021");
    expect(formatDate("2020")).toBe("2020");
    expect(formatDate("")).toBe("");
  });
});

describe("slugifyFilename", () => {
  it("produces safe filenames", () => {
    expect(slugifyFilename("Alex Rivera — Senior CV!")).toBe("Alex_Rivera_Senior_CV");
    expect(slugifyFilename("   ")).toBe("resume");
  });
});

describe("templateSupportsPhoto", () => {
  it("returns true only for photo-supporting templates", () => {
    expect(templateSupportsPhoto("portrait-pro")).toBe(true);
    expect(templateSupportsPhoto("creative")).toBe(true);
    expect(templateSupportsPhoto("banner-pro")).toBe(true);
    expect(templateSupportsPhoto("dark-sidebar")).toBe(true);
    expect(templateSupportsPhoto("modern")).toBe(false);
    expect(templateSupportsPhoto("ats-pro")).toBe(false);
    expect(templateSupportsPhoto("jakes-resume")).toBe(false);
    expect(templateSupportsPhoto("harvard")).toBe(false);
    expect(templateSupportsPhoto("")).toBe(false);
    expect(templateSupportsPhoto(undefined)).toBe(false);
  });
});

describe("normalizeResume", () => {
  it("preserves new popular template IDs", () => {
    for (const tpl of ["jakes-resume", "harvard", "banner-pro", "dark-sidebar"] as const) {
      const normalized = normalizeResume({
        id: "r1",
        name: "Test",
        createdAt: 0,
        updatedAt: 0,
        resumeData: {
          personalInfo: { fullName: "A", title: "", email: "", phone: "", location: "", website: "", summary: "" },
          experience: [],
          education: [],
          skills: [],
          projects: [],
          certifications: [],
          awards: [],
          languages: [],
          volunteer: [],
        },
        template: tpl,
        atsScore: 0,
      } as Resume);
      expect(normalized.template).toBe(tpl);
    }
  });
});
