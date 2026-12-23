import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TabStopType,
  TextRun,
  WidthType,
} from "docx";
import { DesignConfig, ResumeData, TemplateId } from "../types";
import {
  DEFAULT_DESIGN_CONFIG,
  DEFAULT_SECTION_ORDER,
  formatDate,
  sanitizeUrl,
  TEMPLATE_DEFAULT_FONTS,
} from "./utils";
import { dataUrlToBytes } from "./typst/typstService";

const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
};

function parseBullets(description: string): string[] {
  if (!description) return [];
  return description
    .split("\n")
    .map((l) => l.trim().replace(/^[•\-*]\s*/, "").trim())
    .filter(Boolean);
}

function getFontNames(pairing: DesignConfig["fontPairing"]) {
  switch (pairing) {
    case "classic":
      return { heading: "Georgia", body: "Georgia" };
    case "editorial":
      return { heading: "Georgia", body: "Calibri" };
    case "mono":
      return { heading: "Consolas", body: "Calibri" };
    case "jakarta":
    case "modern":
    default:
      return { heading: "Calibri", body: "Calibri" };
  }
}

function getSpacing(density: DesignConfig["density"]) {
  switch (density) {
    case "compact":
      return { margin: 660, bodyPt: 18, headingPt: 19, itemAfter: 80, secBefore: 160 };
    case "spacious":
      return { margin: 1000, bodyPt: 21, headingPt: 21, itemAfter: 140, secBefore: 260 };
    case "balanced":
    default:
      return { margin: 820, bodyPt: 19, headingPt: 20, itemAfter: 110, secBefore: 210 };
  }
}

export async function exportResumeToDocx(
  resumeData: ResumeData,
  filename = "resume",
  template: TemplateId | string = "modern",
  rawDesign?: Partial<DesignConfig>
): Promise<void> {
  const defaultFont =
    TEMPLATE_DEFAULT_FONTS[template as TemplateId] ?? DEFAULT_DESIGN_CONFIG.fontPairing;
  const design: DesignConfig = {
    ...DEFAULT_DESIGN_CONFIG,
    fontPairing: defaultFont,
    ...(rawDesign || {}),
  };
  const fonts = getFontNames(design.fontPairing);
  const sp = getSpacing(design.density);
  const isAts = template === "ats-pro";
  const accent = isAts
    ? "111827"
    : (design.accentColor || "#1F4E46").replace("#", "").toUpperCase();
  const ink = "1A1917";
  const muted = "57534E";
  const lineCol = "D6D3CD";

  const isA4 = design.paperSize === "a4";
  const pageWidth = isA4 ? 11906 : 12240;
  const pageHeight = isA4 ? 16838 : 15840;
  const contentWidth = pageWidth - sp.margin * 2;
  const isLeftSidebar = template === "creative" || template === "dark-sidebar";
  const isTwoCol =
    template === "modern" ||
    template === "portrait-pro" ||
    template === "banner-pro" ||
    isLeftSidebar;
  const leftColWidth = isLeftSidebar
    ? Math.round(contentWidth * 0.31)
    : Math.round(contentWidth * 0.65);
  const rightColWidth = contentWidth - leftColWidth;

  const {
    personalInfo,
    experience,
    education,
    skills,
    projects,
    certifications,
    awards,
    languages,
    volunteer,
  } = resumeData;

  const order =
    template === "academic"
      ? ["education", "experience", "projects", "awards", "certifications", "skills", "volunteer", "languages"]
      : resumeData.sectionOrder?.length
      ? resumeData.sectionOrder
      : DEFAULT_SECTION_ORDER;

  const sectionHeading = (title: string): Paragraph =>
    new Paragraph({
      spacing: { before: sp.secBefore, after: 80 },
      border: {
        bottom: {
          color: isAts ? "111827" : template === "executive" ? accent : lineCol,
          size: template === "executive" || isAts ? 8 : 6,
          space: 3,
          style: BorderStyle.SINGLE,
        },
      },
      children: [
        new TextRun({
          text: title.toUpperCase(),
          bold: true,
          font: fonts.heading,
          size: sp.headingPt,
          color: isAts ? "111827" : accent,
        }),
      ],
    });

  const makeBullets = (desc: string): Paragraph[] =>
    parseBullets(desc).map(
      (line) =>
        new Paragraph({
          spacing: { after: 35, line: 260 },
          indent: { left: 220, hanging: 140 },
          children: [
            new TextRun({ text: "•  ", font: fonts.body, size: sp.bodyPt, color: isAts ? ink : accent }),
            new TextRun({ text: line, font: fonts.body, size: sp.bodyPt, color: ink }),
          ],
        })
    );

  const buildSection = (secId: string, tabWidth: number): Paragraph[] => {
    const out: Paragraph[] = [];
    if (secId === "experience" && experience?.length) {
      out.push(sectionHeading(isAts ? "Work Experience" : "Professional Experience"));
      for (const item of experience) {
        const dates = [formatDate(item.startDate), item.current ? "Present" : formatDate(item.endDate)]
          .filter(Boolean)
          .join(" – ");
        out.push(
          new Paragraph({
            spacing: { before: 60, after: 20 },
            tabStops: [{ type: TabStopType.RIGHT, position: tabWidth }],
            children: [
              new TextRun({ text: item.position, bold: true, font: fonts.body, size: sp.bodyPt, color: ink }),
              new TextRun({ text: `\t${dates}`, font: fonts.body, size: sp.bodyPt - 2, color: muted }),
            ],
          }),
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({
                text: item.company + (item.location ? ` — ${item.location}` : ""),
                font: fonts.body,
                size: sp.bodyPt - 1,
                color: isAts ? muted : accent,
              }),
            ],
          }),
          ...makeBullets(item.description),
          new Paragraph({ spacing: { after: sp.itemAfter } })
        );
      }
    } else if (secId === "education" && education?.length) {
      out.push(sectionHeading("Education"));
      for (const edu of education) {
        const dates = [formatDate(edu.startDate), edu.current ? "Present" : formatDate(edu.endDate)]
          .filter(Boolean)
          .join(" – ");
        const degreeLine = [edu.degree, edu.fieldOfStudy].filter(Boolean).join(" in ");
        out.push(
          new Paragraph({
            spacing: { before: 50, after: 20 },
            tabStops: [{ type: TabStopType.RIGHT, position: tabWidth }],
            children: [
              new TextRun({ text: edu.school, bold: true, font: fonts.body, size: sp.bodyPt, color: ink }),
              new TextRun({ text: `\t${dates}`, font: fonts.body, size: sp.bodyPt - 2, color: muted }),
            ],
          }),
          new Paragraph({
            spacing: { after: sp.itemAfter },
            children: [
              new TextRun({
                text: [degreeLine, edu.gpa ? `GPA: ${edu.gpa}` : "", edu.location].filter(Boolean).join(" • "),
                font: fonts.body,
                size: sp.bodyPt - 1,
                color: muted,
              }),
            ],
          })
        );
      }
    } else if (secId === "skills" && skills?.length) {
      out.push(sectionHeading("Skills"));
      for (const grp of skills) {
        if (!grp.skills?.length) continue;
        out.push(
          new Paragraph({
            spacing: { after: 50 },
            children: [
              new TextRun({ text: `${grp.category}: `, bold: true, font: fonts.body, size: sp.bodyPt, color: ink }),
              new TextRun({ text: grp.skills.join(", "), font: fonts.body, size: sp.bodyPt, color: ink }),
            ],
          })
        );
      }
    } else if (secId === "projects" && projects?.length) {
      out.push(sectionHeading("Projects"));
      for (const p of projects) {
        const dates = [formatDate(p.startDate), formatDate(p.endDate)].filter(Boolean).join(" – ");
        out.push(
          new Paragraph({
            spacing: { before: 50, after: 30 },
            tabStops: [{ type: TabStopType.RIGHT, position: tabWidth }],
            children: [
              new TextRun({ text: p.name, bold: true, font: fonts.body, size: sp.bodyPt, color: ink }),
              ...(p.role ? [new TextRun({ text: ` · ${p.role}`, font: fonts.body, size: sp.bodyPt - 1, color: muted })] : []),
              new TextRun({ text: `\t${dates}`, font: fonts.body, size: sp.bodyPt - 2, color: muted }),
            ],
          }),
          ...makeBullets(p.description),
          new Paragraph({ spacing: { after: sp.itemAfter } })
        );
      }
    } else if (secId === "certifications" && certifications?.length) {
      out.push(sectionHeading("Certifications"));
      for (const c of certifications) {
        out.push(
          new Paragraph({
            spacing: { after: 45 },
            tabStops: [{ type: TabStopType.RIGHT, position: tabWidth }],
            children: [
              new TextRun({ text: c.name, bold: true, font: fonts.body, size: sp.bodyPt, color: ink }),
              ...(c.issuer ? [new TextRun({ text: ` — ${c.issuer}`, font: fonts.body, size: sp.bodyPt - 1, color: muted })] : []),
              new TextRun({ text: `\t${formatDate(c.date)}`, font: fonts.body, size: sp.bodyPt - 2, color: muted }),
            ],
          })
        );
      }
    } else if (secId === "awards" && awards?.length) {
      out.push(sectionHeading("Awards & Honors"));
      for (const a of awards) {
        out.push(
          new Paragraph({
            spacing: { after: 45 },
            tabStops: [{ type: TabStopType.RIGHT, position: tabWidth }],
            children: [
              new TextRun({ text: a.title, bold: true, font: fonts.body, size: sp.bodyPt, color: ink }),
              ...(a.issuer ? [new TextRun({ text: ` — ${a.issuer}`, font: fonts.body, size: sp.bodyPt - 1, color: muted })] : []),
              new TextRun({ text: `\t${formatDate(a.date)}`, font: fonts.body, size: sp.bodyPt - 2, color: muted }),
            ],
          })
        );
      }
    } else if (secId === "languages" && languages?.length) {
      out.push(sectionHeading("Languages"));
      out.push(
        new Paragraph({
          spacing: { after: 60 },
          children: [
            new TextRun({
              text: languages.map((l) => (l.proficiency ? `${l.language} (${l.proficiency})` : l.language)).join("  •  "),
              font: fonts.body,
              size: sp.bodyPt,
              color: ink,
            }),
          ],
        })
      );
    } else if (secId === "volunteer" && volunteer?.length) {
      out.push(sectionHeading("Volunteer Experience"));
      for (const v of volunteer) {
        const dates = [formatDate(v.startDate), v.current ? "Present" : formatDate(v.endDate)]
          .filter(Boolean)
          .join(" – ");
        out.push(
          new Paragraph({
            spacing: { before: 50, after: 30 },
            tabStops: [{ type: TabStopType.RIGHT, position: tabWidth }],
            children: [
              new TextRun({ text: `${v.role} — ${v.organization}`, bold: true, font: fonts.body, size: sp.bodyPt, color: ink }),
              new TextRun({ text: `\t${dates}`, font: fonts.body, size: sp.bodyPt - 2, color: muted }),
            ],
          }),
          ...makeBullets(v.description)
        );
      }
    }
    return out;
  };

  const contactItems = [
    personalInfo.email,
    personalInfo.phone,
    personalInfo.location,
    sanitizeUrl(personalInfo.website) ? personalInfo.website.replace(/^https?:\/\//i, "") : "",
  ].filter(Boolean);
  const contactStr = contactItems.join(isAts ? " | " : "  •  ");

  const isCentered =
    template === "executive" ||
    template === "academic" ||
    template === "jakes-resume" ||
    template === "harvard";
  const headerAlign = isCentered ? AlignmentType.CENTER : AlignmentType.LEFT;

  const docChildren: (Paragraph | Table)[] = [];

  const photoBytes = !isAts ? dataUrlToBytes(personalInfo.photo) : null;
  if ((template === "portrait-pro" || template === "banner-pro") && photoBytes) {
    docChildren.push(
      new Table({
        width: { size: contentWidth, type: WidthType.DXA },
        borders: NO_BORDERS,
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 1450, type: WidthType.DXA },
                borders: NO_BORDERS,
                children: [
                  new Paragraph({
                    children: [
                      new ImageRun({
                        data: photoBytes,
                        transformation: { width: 72, height: 72 },
                        type: "jpg",
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: contentWidth - 1450, type: WidthType.DXA },
                borders: NO_BORDERS,
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({ text: personalInfo.fullName || "Resume", bold: true, font: fonts.heading, size: 40, color: ink }),
                    ],
                  }),
                  ...(personalInfo.title
                    ? [
                        new Paragraph({
                          children: [new TextRun({ text: personalInfo.title, font: fonts.body, size: 22, color: accent })],
                        }),
                      ]
                    : []),
                  ...(contactStr
                    ? [
                        new Paragraph({
                          spacing: { before: 40 },
                          children: [new TextRun({ text: contactStr, font: fonts.body, size: 17, color: muted })],
                        }),
                      ]
                    : []),
                ],
              }),
            ],
          }),
        ],
      })
    );
  } else {
    docChildren.push(
      new Paragraph({
        alignment: headerAlign,
        spacing: { after: 30 },
        border:
          template === "modern"
            ? { top: { color: accent, size: 18, space: 6, style: BorderStyle.SINGLE } }
            : undefined,
        children: [
          new TextRun({
            text: isCentered ? (personalInfo.fullName || "Resume").toUpperCase() : personalInfo.fullName || "Resume",
            bold: true,
            font: fonts.heading,
            size: 40,
            color: ink,
          }),
        ],
      })
    );
    if (personalInfo.title) {
      docChildren.push(
        new Paragraph({
          alignment: headerAlign,
          spacing: { after: 40 },
          children: [
            new TextRun({
              text: personalInfo.title,
              font: fonts.body,
              size: 22,
              color: isAts ? muted : accent,
            }),
          ],
        })
      );
    }
    if (contactStr) {
      docChildren.push(
        new Paragraph({
          alignment: headerAlign,
          spacing: { after: 120 },
          border:
            template === "executive" || template === "editorial"
              ? { bottom: { color: accent, size: 12, space: 6, style: BorderStyle.SINGLE } }
              : undefined,
          children: [new TextRun({ text: contactStr, font: fonts.body, size: 17, color: muted })],
        })
      );
    }
  }

  if (personalInfo.summary) {
    if (isAts) docChildren.push(sectionHeading("Professional Summary"));
    docChildren.push(
      new Paragraph({
        spacing: { before: 60, after: 120, line: 270 },
        children: [
          new TextRun({
            text: personalInfo.summary,
            italics: template === "executive",
            font: fonts.body,
            size: sp.bodyPt,
            color: isAts || template === "executive" ? ink : muted,
          }),
        ],
      })
    );
  }

  if (isTwoCol) {
    const sideIds = new Set(["skills", "education", "certifications", "languages"]);
    const mainParagraphs: Paragraph[] = [];
    const sideParagraphs: Paragraph[] = [];

    for (const sec of order) {
      if (sideIds.has(sec)) {
        sideParagraphs.push(
          ...buildSection(sec, isLeftSidebar ? leftColWidth - 200 : rightColWidth - 150)
        );
      } else {
        mainParagraphs.push(
          ...buildSection(sec, isLeftSidebar ? rightColWidth - 200 : leftColWidth - 150)
        );
      }
    }

    const leftChildren = isLeftSidebar ? sideParagraphs : mainParagraphs;
    const rightChildren = isLeftSidebar ? mainParagraphs : sideParagraphs;

    docChildren.push(
      new Table({
        width: { size: contentWidth, type: WidthType.DXA },
        borders: NO_BORDERS,
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: leftColWidth, type: WidthType.DXA },
                borders: NO_BORDERS,
                shading: isLeftSidebar
                  ? { type: ShadingType.SOLID, color: "F5F3EE", fill: "F5F3EE" }
                  : undefined,
                margins: { right: 200, left: isLeftSidebar ? 140 : 0, top: 80, bottom: 80 },
                children: leftChildren.length ? leftChildren : [new Paragraph("")],
              }),
              new TableCell({
                width: { size: rightColWidth, type: WidthType.DXA },
                borders: NO_BORDERS,
                margins: { left: 200, top: 80, bottom: 80 },
                children: rightChildren.length ? rightChildren : [new Paragraph("")],
              }),
            ],
          }),
        ],
      })
    );
  } else {
    for (const sec of order) {
      docChildren.push(...buildSection(sec, contentWidth));
    }
  }

  if (design.showDeclaration && design.declarationText) {
    docChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 240 },
        border: { top: { color: lineCol, size: 4, space: 6, style: BorderStyle.SINGLE } },
        children: [
          new TextRun({ text: design.declarationText, italics: true, font: fonts.body, size: 16, color: muted }),
        ],
      })
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: pageWidth, height: pageHeight },
            margin: { top: sp.margin, bottom: sp.margin, left: sp.margin, right: sp.margin },
          },
        },
        children: docChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".docx") ? filename : `${filename}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
