import { Document, Packer, Paragraph, TextRun, AlignmentType, HeadingLevel } from "docx";

// Standard US Letter width is 8.5 inches. 1 inch margins on each side leaves 6.5 inches.
// In dxa (one-twentieth of a point), 1 inch = 1440 dxa.
// 6.5 inches = 6.5 * 1440 = 9360 dxa. This is our right margin position for tab stops!
const RIGHT_MARGIN_DXA = 9360;

interface ResumeData {
  personalInfo: {
    fullName: string;
    title: string;
    email: string;
    phone: string;
    location: string;
    website: string;
    summary: string;
  };
  experience: Array<{
    id: string;
    company: string;
    position: string;
    location: string;
    startDate: string;
    endDate: string;
    current: boolean;
    description: string;
  }>;
  education: Array<{
    id: string;
    school: string;
    degree: string;
    fieldOfStudy: string;
    location: string;
    startDate: string;
    endDate: string;
    current: boolean;
    gpa: string;
  }>;
  skills: Array<{
    id: string;
    category: string;
    skills: string[];
  }>;
  projects: Array<{
    id: string;
    name: string;
    role: string;
    link: string;
    startDate: string;
    endDate: string;
    description: string;
  }>;
  certifications: Array<{
    id: string;
    name: string;
    issuer: string;
    date: string;
    link: string;
  }>;
  awards: Array<{
    id: string;
    title: string;
    issuer: string;
    date: string;
    description: string;
  }>;
  languages: Array<{
    id: string;
    language: string;
    proficiency: string;
  }>;
  volunteer: Array<{
    id: string;
    organization: string;
    role: string;
    startDate: string;
    endDate: string;
    current: boolean;
    description: string;
  }>;
  sectionOrder?: string[];
}

/**
 * Parses description text with newlines/bullets into clean, trimmed strings.
 */
function parseBulletPoints(description: string): string[] {
  if (!description) return [];
  return description
    .split("\n")
    .map(line => line.trim())
    .map(line => line.replace(/^•\s*|^\*\s*|^-\s*/, "").trim())
    .filter(line => line.length > 0);
}

/**
 * Creates an elegant, styled Section Header with a thin underline border.
 */
function createSectionHeader(title: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120 }, // 12pt before, 6pt after
    border: {
      bottom: {
        color: "475569", // elegant slate-600 border color
        size: 8, // 1pt thickness
        space: 4,
        style: "single" as any,
      },
    },
    children: [
      new TextRun({
        text: title.toUpperCase(),
        bold: true,
        size: 22, // 11pt size
        font: "Arial",
        color: "1e293b", // slate-900 (deep professional gray)
      }),
    ],
  });
}

/**
 * Exports the ResumeData object to a high-fidelity DOCX file in the browser.
 */
export async function exportResumeToDocx(resumeData: ResumeData, filename: string): Promise<void> {
  const bodyParagraphs: Paragraph[] = [];

  const { personalInfo, experience, education, skills, projects, certifications, awards, languages, volunteer } = resumeData;

  // ==========================================
  // 1. HEADER SECTION (Name & Contact Details)
  // ==========================================
  if (personalInfo.fullName) {
    bodyParagraphs.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: personalInfo.fullName,
            bold: true,
            size: 36, // 18pt Name
            font: "Arial",
            color: "0f172a", // slate-950
          }),
        ],
      })
    );
  }

  if (personalInfo.title) {
    bodyParagraphs.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: personalInfo.title,
            bold: true,
            size: 24, // 12pt Title
            font: "Arial",
            color: "4f46e5", // Indigo accent color for a polished modern touch
          }),
        ],
      })
    );
  }

  // Compile contact info parts (Email, Phone, Location, Website)
  const contactParts: string[] = [];
  if (personalInfo.email) contactParts.push(personalInfo.email);
  if (personalInfo.phone) contactParts.push(personalInfo.phone);
  if (personalInfo.location) contactParts.push(personalInfo.location);
  if (personalInfo.website) {
    // Trim protocol prefix if present for cleaner look
    const cleanWeb = personalInfo.website.replace(/^(https?:\/\/)?(www\.)?/, "");
    contactParts.push(cleanWeb);
  }

  if (contactParts.length > 0) {
    bodyParagraphs.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 240 }, // 12pt margin after contact line
        children: [
          new TextRun({
            text: contactParts.join("   |   "),
            size: 19, // 9.5pt
            font: "Arial",
            color: "475569", // slate-600
          }),
        ],
      })
    );
  }

  // ==========================================
  // 2. PROFESSIONAL SUMMARY (Always stays at top as summary prelude)
  // ==========================================
  if (personalInfo.summary) {
    bodyParagraphs.push(createSectionHeader("Professional Summary"));
    bodyParagraphs.push(
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { after: 180, line: 276 }, // 1.15 line spacing
        children: [
          new TextRun({
            text: personalInfo.summary,
            size: 20, // 10pt
            font: "Arial",
            color: "334155", // slate-700
          }),
        ],
      })
    );
  }

  // ==========================================
  // DYNAMIC SECTION RENDERING SYSTEM
  // ==========================================
  const defaultOrder = ["experience", "projects", "skills", "education", "certifications", "awards", "languages", "volunteer"];
  const order = resumeData.sectionOrder || defaultOrder;

  const sectionAppenders: Record<string, () => void> = {
    experience: () => {
      if (experience && experience.length > 0) {
        bodyParagraphs.push(createSectionHeader("Professional Experience"));

        experience.forEach((item) => {
          // Line 1: Job Title (Bold) on left, Dates (Right)
          bodyParagraphs.push(
            new Paragraph({
              spacing: { before: 100, after: 30 },
              tabStops: [
                {
                  type: "right" as any,
                  position: RIGHT_MARGIN_DXA,
                },
              ],
              children: [
                new TextRun({
                  text: item.position || "Professional",
                  bold: true,
                  size: 21, // 10.5pt
                  font: "Arial",
                  color: "1e293b",
                }),
                new TextRun({
                  text: "\t", // tab over to right alignment position
                }),
                new TextRun({
                  text: `${item.startDate || ""} - ${item.current ? "Present" : item.endDate || ""}`,
                  bold: true,
                  size: 20, // 10pt
                  font: "Arial",
                  color: "475569",
                }),
              ],
            })
          );

          // Line 2: Company (Italic) on left, Location (Right)
          const locationText = item.location ? item.location : "";
          bodyParagraphs.push(
            new Paragraph({
              spacing: { after: 80 },
              tabStops: [
                {
                  type: "right" as any,
                  position: RIGHT_MARGIN_DXA,
                },
              ],
              children: [
                new TextRun({
                  text: item.company || "Company",
                  italics: true,
                  size: 20, // 10pt
                  font: "Arial",
                  color: "334155",
                }),
                new TextRun({
                  text: "\t",
                }),
                new TextRun({
                  text: locationText,
                  italics: true,
                  size: 19, // 9.5pt
                  font: "Arial",
                  color: "64748b",
                }),
              ],
            })
          );

          // Bullet points
          const bullets = parseBulletPoints(item.description);
          bullets.forEach((bullet) => {
            bodyParagraphs.push(
              new Paragraph({
                bullet: {
                  level: 0,
                },
                spacing: { after: 40, line: 240 }, // tight spacing for bullets, 1.0 line height
                children: [
                  new TextRun({
                    text: bullet,
                    size: 19, // 9.5pt for clean layout density
                    font: "Arial",
                    color: "334155",
                  }),
                ],
              })
            );
          });
        });
      }
    },

    projects: () => {
      if (projects && projects.length > 0) {
        bodyParagraphs.push(createSectionHeader("Key Projects"));

        projects.forEach((item) => {
          // Title & Link on left, Dates on right
          const linkLabel = item.link ? ` [${item.link.replace(/^(https?:\/\/)?(www\.)?/, "")}]` : "";
          bodyParagraphs.push(
            new Paragraph({
              spacing: { before: 100, after: 40 },
              tabStops: [
                {
                  type: "right" as any,
                  position: RIGHT_MARGIN_DXA,
                },
              ],
              children: [
                new TextRun({
                  text: item.name || "Project Name",
                  bold: true,
                  size: 21,
                  font: "Arial",
                  color: "1e293b",
                }),
                new TextRun({
                  text: `${item.role ? ` - ${item.role}` : ""}${linkLabel}`,
                  size: 20,
                  font: "Arial",
                  color: "475569",
                }),
                new TextRun({
                  text: "\t",
                }),
                new TextRun({
                  text: `${item.startDate || ""} - ${item.endDate || ""}`,
                  bold: true,
                  size: 20,
                  font: "Arial",
                  color: "475569",
                }),
              ],
            })
          );

          // Description / Bullet Points
          const bullets = parseBulletPoints(item.description);
          bullets.forEach((bullet) => {
            bodyParagraphs.push(
              new Paragraph({
                bullet: {
                  level: 0,
                },
                spacing: { after: 40, line: 240 },
                children: [
                  new TextRun({
                    text: bullet,
                    size: 19,
                    font: "Arial",
                    color: "334155",
                  }),
                ],
              })
            );
          });
        });
      }
    },

    skills: () => {
      if (skills && skills.length > 0) {
        bodyParagraphs.push(createSectionHeader("Technical Skills"));

        skills.forEach((group) => {
          const skillsList = Array.isArray(group.skills) ? group.skills : [];
          if (skillsList.length > 0) {
            bodyParagraphs.push(
              new Paragraph({
                spacing: { after: 60 },
                children: [
                  new TextRun({
                    text: `${group.category || "Skills"}: `,
                    bold: true,
                    size: 20,
                    font: "Arial",
                    color: "1e293b",
                  }),
                  new TextRun({
                    text: skillsList.join(", "),
                    size: 20,
                    font: "Arial",
                    color: "334155",
                  }),
                ],
              })
            );
          }
        });
      }
    },

    education: () => {
      if (education && education.length > 0) {
        bodyParagraphs.push(createSectionHeader("Education"));

        education.forEach((item) => {
          // Degree and Field of Study on left, Dates on right
          bodyParagraphs.push(
            new Paragraph({
              spacing: { before: 100, after: 30 },
              tabStops: [
                {
                  type: "right" as any,
                  position: RIGHT_MARGIN_DXA,
                },
              ],
              children: [
                new TextRun({
                  text: `${item.degree || "Degree"}${item.fieldOfStudy ? ` in ${item.fieldOfStudy}` : ""}`,
                  bold: true,
                  size: 21,
                  font: "Arial",
                  color: "1e293b",
                }),
                new TextRun({
                  text: "\t",
                }),
                new TextRun({
                  text: `${item.startDate || ""} - ${item.current ? "Present" : item.endDate || ""}`,
                  bold: true,
                  size: 20,
                  font: "Arial",
                  color: "475569",
                }),
              ],
            })
          );

          // School & GPA on left, Location on right
          const schoolText = item.school || "School";
          const gpaText = item.gpa ? `   |   GPA: ${item.gpa}` : "";
          bodyParagraphs.push(
            new Paragraph({
              spacing: { after: 80 },
              tabStops: [
                {
                  type: "right" as any,
                  position: RIGHT_MARGIN_DXA,
                },
              ],
              children: [
                new TextRun({
                  text: schoolText,
                  italics: true,
                  size: 20,
                  font: "Arial",
                  color: "334155",
                }),
                new TextRun({
                  text: gpaText,
                  size: 19,
                  font: "Arial",
                  color: "475569",
                }),
                new TextRun({
                  text: "\t",
                }),
                new TextRun({
                  text: item.location || "",
                  italics: true,
                  size: 19,
                  font: "Arial",
                  color: "64748b",
                }),
              ],
            })
          );
        });
      }
    },

    certifications: () => {
      if (certifications && certifications.length > 0) {
        bodyParagraphs.push(createSectionHeader("Certifications"));

        certifications.forEach((item) => {
          bodyParagraphs.push(
            new Paragraph({
              spacing: { after: 40 },
              tabStops: [
                {
                  type: "right" as any,
                  position: RIGHT_MARGIN_DXA,
                },
              ],
              children: [
                new TextRun({
                  text: item.name || "Certification",
                  bold: true,
                  size: 20,
                  font: "Arial",
                  color: "1e293b",
                }),
                new TextRun({
                  text: item.issuer ? ` (${item.issuer})` : "",
                  size: 20,
                  font: "Arial",
                  color: "334155",
                }),
                new TextRun({
                  text: "\t",
                }),
                new TextRun({
                  text: item.date || "",
                  bold: true,
                  size: 20,
                  font: "Arial",
                  color: "475569",
                }),
              ],
            })
          );
        });
      }
    },

    volunteer: () => {
      if (volunteer && volunteer.length > 0) {
        bodyParagraphs.push(createSectionHeader("Volunteer Experience"));

        volunteer.forEach((item) => {
          // Role & Org on left, Dates on right
          bodyParagraphs.push(
            new Paragraph({
              spacing: { before: 100, after: 40 },
              tabStops: [
                {
                  type: "right" as any,
                  position: RIGHT_MARGIN_DXA,
                },
              ],
              children: [
                new TextRun({
                  text: item.role || "Volunteer",
                  bold: true,
                  size: 21,
                  font: "Arial",
                  color: "1e293b",
                }),
                new TextRun({
                  text: item.organization ? ` at ${item.organization}` : "",
                  size: 20,
                  font: "Arial",
                  color: "334155",
                }),
                new TextRun({
                  text: "\t",
                }),
                new TextRun({
                  text: `${item.startDate || ""} - ${item.current ? "Present" : item.endDate || ""}`,
                  bold: true,
                  size: 20,
                  font: "Arial",
                  color: "475569",
                }),
              ],
            })
          );

          const bullets = parseBulletPoints(item.description);
          bullets.forEach((bullet) => {
            bodyParagraphs.push(
              new Paragraph({
                bullet: {
                  level: 0,
                },
                spacing: { after: 40, line: 240 },
                children: [
                  new TextRun({
                    text: bullet,
                    size: 19,
                    font: "Arial",
                    color: "334155",
                  }),
                ],
              })
            );
          });
        });
      }
    },

    awards: () => {
      if (awards && awards.length > 0) {
        bodyParagraphs.push(createSectionHeader("Awards & Honors"));

        awards.forEach((item) => {
          bodyParagraphs.push(
            new Paragraph({
              spacing: { after: 40 },
              tabStops: [
                {
                  type: "right" as any,
                  position: RIGHT_MARGIN_DXA,
                },
              ],
              children: [
                new TextRun({
                  text: item.title || "Award Title",
                  bold: true,
                  size: 20,
                  font: "Arial",
                  color: "1e293b",
                }),
                new TextRun({
                  text: item.issuer ? ` (${item.issuer})` : "",
                  size: 20,
                  font: "Arial",
                  color: "334155",
                }),
                new TextRun({
                  text: "\t",
                }),
                new TextRun({
                  text: item.date || "",
                  bold: true,
                  size: 20,
                  font: "Arial",
                  color: "475569",
                }),
              ],
            })
          );

          if (item.description) {
            bodyParagraphs.push(
              new Paragraph({
                spacing: { after: 60, before: 20 },
                children: [
                  new TextRun({
                    text: item.description,
                    size: 19,
                    font: "Arial",
                    color: "475569",
                  }),
                ],
              })
            );
          }
        });
      }
    },

    languages: () => {
      if (languages && languages.length > 0) {
        bodyParagraphs.push(createSectionHeader("Languages"));

        const langPairs = languages.map(
          (item) => `${item.language}${item.proficiency ? ` (${item.proficiency})` : ""}`
        );

        bodyParagraphs.push(
          new Paragraph({
            spacing: { after: 120 },
            children: [
              new TextRun({
                text: langPairs.join("   •   "),
                size: 20,
                font: "Arial",
                color: "334155",
              }),
            ],
          })
        );
      }
    }
  };

  // Run appenders in the sorted order
  order.forEach((sectionId) => {
    sectionAppenders[sectionId]?.();
  });

  // Define the Document properties
  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1440, // 1 inch (1440 dxa)
              bottom: 1440, // 1 inch
              left: 1440, // 1 inch
              right: 1440, // 1 inch
            },
          },
        },
        children: bodyParagraphs,
      },
    ],
  });

  // Pack the document and download
  const blob = await Packer.toBlob(doc);
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename.replace(/\s+/g, "_")}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}
