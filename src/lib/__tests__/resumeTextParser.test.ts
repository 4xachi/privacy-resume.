import { describe, expect, it } from "vitest";
import { parseResumeTextLocally } from "../resumeTextParser";

const JOHN_MARK_SAMPLE = `JOHN MARK ESTRADA
LINEMAN / FIELD TECHNICIAN — TECHNICAL & ENGINEERING
jhnmrkmain@gmail.com | 0993-224-8957 | Tagaytay City, Cavite
PROFESSIONAL SUMMARY
Technically inclined and physically dependable ICT/Computer Science student with hands-on exposure to FiberBlaze's
Technical Department operations and multi-branch hardware and equipment logistics. Experienced in technical
troubleshooting, equipment handling, and supporting field and office teams. Eager to transition into a hands-on Lineman
role supporting fiber-optic installation, maintenance, and network reliability across Cavite and nearby areas.
WORK EXPERIENCE
Technical Department Intern (Operations & Equipment Systems) Aug 2026 – Nov 2026
FIBERBLAZE (DASCA BRANCH) — Cavite, Philippines
Supported the Technical Department's multi-branch hardware and equipment tracking workflow, maintaining accurate
records of field devices, modems/ONUs, and network supplies across office locations.
Coordinated closely with technical and operations staff on equipment transfers and real-time stock updates to prevent
deployment delays between branches.
Assisted in streamlining internal technical tools used daily by operations personnel.
Technical & Web Support Intern Sep 2022 – Feb 2023
PCLE COMPUTER WORX — Tagaytay City
Diagnosed and resolved system, connectivity, and database issues to maintain service uptime during peak operational
periods.
Collaborated with the technical team to troubleshoot user-facing bugs and improve overall system reliability.
TECHNICAL & FIELD-READY SKILLS
Telecom & Technical Support: Hardware and equipment inventory handling, basic networking concepts, connectivity
troubleshooting, technical documentation
Tools & Systems: Windows, Linux, Microsoft Office (Excel/Word for field logs and reports), internal tracking systems
Field Readiness: Adaptable to field environments, safety-conscious, team-oriented, willing to train on fiber-optic splicing,
aerial/pole installation, OTDR/power meter testing, and CPE/ONU provisioning
EDUCATION
AISAT Dasmariñas Oct 2023 – Present
Bachelor of Science in Computer Science
Olivarez College Tagaytay Apr 2023
Senior High School — Information and Communication Technology (ICT)
CERTIFICATIONS
Python Core — SoloLearn Sep 2023
JavaScript Intermediate — SoloLearn Aug 2023`;

const DOCX_GENERAL_SAMPLE = `Jane Doe
Senior Backend Engineer
jane@example.com | +1 (555) 019-2834 | Austin, TX | https://github.com/janedoe

Summary
Backend engineer building reliable distributed APIs.

--- EXPERIENCE & PROJECTS (COLUMN A) ---

Experience
Acme Corp | Platform Engineer 01/2022 - Present
• Scaled ingestion pipeline to 1M events/min.
- Reduced p99 latency by 42%.

Projects
Telemetry Kit — Lead Author Jan 2021 - Dec 2021
https://github.com/janedoe/telemetry
• Open-source tracing toolkit with zero runtime deps.

--- SKILLS, EDUCATION & OTHERS (COLUMN B) ---

Skills
TypeScript, Go, PostgreSQL

Awards
Innovator Award — Acme Corp 2023
Recognized for reliability engineering.

Languages
English — Native
Spanish — Conversational

Volunteer Experience
Code Mentor at YouthTech Jun 2020 - May 2021
• Mentored students on web fundamentals.`;

describe("parseResumeTextLocally", () => {
  it("parses the John Mark Estrada PDF/OCR sample cleanly into structured ResumeData", () => {
    const result = parseResumeTextLocally(JOHN_MARK_SAMPLE);

    expect(result.personalInfo.fullName).toBe("JOHN MARK ESTRADA");
    expect(result.personalInfo.title).toBe(
      "LINEMAN / FIELD TECHNICIAN — TECHNICAL & ENGINEERING"
    );
    expect(result.personalInfo.email).toBe("jhnmrkmain@gmail.com");
    expect(result.personalInfo.phone).toBe("0993-224-8957");
    expect(result.personalInfo.location).toBe("Tagaytay City, Cavite");
    expect(result.personalInfo.summary).toMatch(/^Technically inclined/);
    expect(result.personalInfo.summary).toMatch(/nearby areas\.$/);
    expect(result.personalInfo.summary).not.toContain("JOHN MARK ESTRADA");
    expect(result.personalInfo.summary).not.toContain("WORK EXPERIENCE");
    expect(result.personalInfo.summary).not.toContain("PROFESSIONAL SUMMARY");

    expect(result.experience).toHaveLength(2);
    expect(result.experience[0]).toMatchObject({
      position: "Technical Department Intern (Operations & Equipment Systems)",
      company: "FIBERBLAZE (DASCA BRANCH)",
      location: "Cavite, Philippines",
      startDate: "2026-08",
      endDate: "2026-11",
      current: false,
    });
    const exp0Bullets = result.experience[0].description.split("\n");
    expect(exp0Bullets).toHaveLength(3);
    expect(exp0Bullets.every((b) => b.startsWith("• "))).toBe(true);
    expect(exp0Bullets[0]).toContain("maintaining accurate records of field devices");
    expect(exp0Bullets[1]).toContain("to prevent deployment delays between branches.");

    expect(result.experience[1]).toMatchObject({
      position: "Technical & Web Support Intern",
      company: "PCLE COMPUTER WORX",
      location: "Tagaytay City",
      startDate: "2022-09",
      endDate: "2023-02",
      current: false,
    });
    const exp1Bullets = result.experience[1].description.split("\n");
    expect(exp1Bullets).toHaveLength(2);
    expect(exp1Bullets.every((b) => b.startsWith("• "))).toBe(true);

    expect(result.skills).toHaveLength(3);
    expect(result.skills[0].category).toBe("Telecom & Technical Support");
    expect(result.skills[0].skills).toEqual([
      "Hardware and equipment inventory handling",
      "basic networking concepts",
      "connectivity troubleshooting",
      "technical documentation",
    ]);
    expect(result.skills[1].category).toBe("Tools & Systems");
    expect(result.skills[1].skills).toEqual([
      "Windows",
      "Linux",
      "Microsoft Office (Excel/Word for field logs and reports)",
      "internal tracking systems",
    ]);
    expect(result.skills[2].category).toBe("Field Readiness");
    expect(result.skills[2].skills).toContain("willing to train on fiber-optic splicing");
    expect(result.skills[2].skills).toContain("CPE/ONU provisioning");

    expect(result.education).toHaveLength(2);
    expect(result.education[0]).toMatchObject({
      school: "AISAT Dasmariñas",
      degree: "Bachelor of Science",
      fieldOfStudy: "Computer Science",
      startDate: "2023-10",
      endDate: "",
      current: true,
    });
    expect(result.education[1]).toMatchObject({
      school: "Olivarez College Tagaytay",
      degree: "Senior High School — Information and Communication Technology (ICT)",
      fieldOfStudy: "",
      endDate: "2023-04",
      current: false,
    });

    expect(result.certifications).toHaveLength(2);
    expect(result.certifications[0]).toMatchObject({
      name: "Python Core",
      issuer: "SoloLearn",
      date: "2023-09",
    });
    expect(result.certifications[1]).toMatchObject({
      name: "JavaScript Intermediate",
      issuer: "SoloLearn",
      date: "2023-08",
    });
  });

  it("parses general DOCX sections, bullets, URLs, and ignores synthetic column markers", () => {
    const result = parseResumeTextLocally(DOCX_GENERAL_SAMPLE);

    expect(result.personalInfo.fullName).toBe("Jane Doe");
    expect(result.personalInfo.title).toBe("Senior Backend Engineer");
    expect(result.personalInfo.email).toBe("jane@example.com");
    expect(result.personalInfo.phone).toBe("+1 (555) 019-2834");
    expect(result.personalInfo.location).toBe("Austin, TX");
    expect(result.personalInfo.website).toBe("https://github.com/janedoe");
    expect(result.personalInfo.summary).toBe(
      "Backend engineer building reliable distributed APIs."
    );

    expect(result.experience).toHaveLength(1);
    expect(result.experience[0]).toMatchObject({
      company: "Acme Corp",
      position: "Platform Engineer",
      startDate: "2022-01",
      current: true,
    });
    expect(result.experience[0].description.split("\n")).toEqual([
      "• Scaled ingestion pipeline to 1M events/min.",
      "• Reduced p99 latency by 42%.",
    ]);

    expect(result.projects).toHaveLength(1);
    expect(result.projects[0]).toMatchObject({
      name: "Telemetry Kit",
      role: "Lead Author",
      link: "https://github.com/janedoe/telemetry",
      startDate: "2021-01",
      endDate: "2021-12",
    });

    expect(result.skills).toEqual([
      expect.objectContaining({
        category: "Core Skills",
        skills: ["TypeScript", "Go", "PostgreSQL"],
      }),
    ]);

    expect(result.awards).toHaveLength(1);
    expect(result.awards[0]).toMatchObject({
      title: "Innovator Award",
      issuer: "Acme Corp",
      date: "2023",
      description: "Recognized for reliability engineering.",
    });

    expect(result.languages).toEqual([
      expect.objectContaining({ language: "English", proficiency: "Native" }),
      expect.objectContaining({ language: "Spanish", proficiency: "Conversational" }),
    ]);

    expect(result.volunteer).toHaveLength(1);
    expect(result.volunteer[0]).toMatchObject({
      role: "Code Mentor",
      organization: "YouthTech",
      startDate: "2020-06",
      endDate: "2021-05",
      current: false,
    });
  });

  it("handles empty or unstructured text safely", () => {
    const empty = parseResumeTextLocally("   \r\n  ");
    expect(empty.personalInfo.fullName).toBe("");
    expect(empty.personalInfo.summary).toBe("");
    expect(empty.experience).toEqual([]);

    const plain = parseResumeTextLocally("Just some unstructured resume notes here.");
    expect(plain.personalInfo.summary).toBe("Just some unstructured resume notes here.");
    expect(plain.experience).toEqual([]);
  });
});
