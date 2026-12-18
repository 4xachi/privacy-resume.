import { describe, expect, it } from "vitest";
import { formatDate, sanitizeUrl, slugifyFilename } from "../utils";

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
