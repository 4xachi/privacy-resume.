import { CoverLetterData, DesignConfig, ResumeData, TemplateId } from "../../types";
import {
  DEFAULT_DESIGN_CONFIG,
  DEFAULT_SECTION_ORDER,
  formatDate,
  normalizeResumeData,
  sanitizeUrl,
} from "../utils";

function escapeTypstStringLiteral(str: string): string {
  return str
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r/g, "")
    .replace(/\n/g, "\\n");
}

function splitBullets(desc: string): string[] {
  if (!desc) return [];
  return desc
    .split("\n")
    .map((l) => l.trim().replace(/^[•\-*]\s*/, "").trim())
    .filter(Boolean);
}

function preparePayload(raw: ResumeData) {
  const data = normalizeResumeData(raw);
  const websiteHref = sanitizeUrl(data.personalInfo.website);
  const emailHref = data.personalInfo.email ? `mailto:${data.personalInfo.email.trim()}` : "";

  return {
    personalInfo: {
      ...data.personalInfo,
      websiteHref: websiteHref || "",
      websiteDisplay: data.personalInfo.website
        ? data.personalInfo.website.replace(/^https?:\/\//i, "")
        : "",
      emailHref,
    },
    experience: data.experience.map((e) => ({
      ...e,
      dateRange: [formatDate(e.startDate), e.current ? "Present" : formatDate(e.endDate)]
        .filter(Boolean)
        .join(" – "),
      bullets: splitBullets(e.description),
    })),
    education: data.education.map((e) => ({
      ...e,
      dateRange: [formatDate(e.startDate), e.current ? "Present" : formatDate(e.endDate)]
        .filter(Boolean)
        .join(" – "),
      degreeLine: [e.degree, e.fieldOfStudy].filter(Boolean).join(" in "),
    })),
    skills: data.skills.filter((s) => s.category || s.skills.length > 0),
    projects: data.projects.map((p) => ({
      ...p,
      linkHref: sanitizeUrl(p.link) || "",
      dateRange: [formatDate(p.startDate), formatDate(p.endDate)].filter(Boolean).join(" – "),
      bullets: splitBullets(p.description),
    })),
    certifications: data.certifications.map((c) => ({
      ...c,
      dateFormatted: formatDate(c.date),
      linkHref: sanitizeUrl(c.link) || "",
    })),
    awards: data.awards.map((a) => ({
      ...a,
      dateFormatted: formatDate(a.date),
    })),
    languages: data.languages,
    volunteer: data.volunteer.map((v) => ({
      ...v,
      dateRange: [formatDate(v.startDate), v.current ? "Present" : formatDate(v.endDate)]
        .filter(Boolean)
        .join(" – "),
      bullets: splitBullets(v.description),
    })),
    sectionOrder:
      data.sectionOrder && data.sectionOrder.length > 0
        ? data.sectionOrder
        : DEFAULT_SECTION_ORDER,
  };
}

function getTypographyConfig(pairing: DesignConfig["fontPairing"]) {
  switch (pairing) {
    case "editorial":
      return {
        headingFont: '("Linux Libertine", "Georgia", "Liberation Serif", "DejaVu Serif")',
        bodyFont: '("Inter", "Liberation Sans", "DejaVu Sans", "Arial")',
      };
    case "classic":
      return {
        headingFont: '("Linux Libertine", "Georgia", "Liberation Serif", "DejaVu Serif")',
        bodyFont: '("Linux Libertine", "Georgia", "Liberation Serif", "DejaVu Serif")',
      };
    case "mono":
      return {
        headingFont: '("DejaVu Sans Mono", "Liberation Mono", "Inter")',
        bodyFont: '("Inter", "Liberation Sans", "DejaVu Sans", "Arial")',
      };
    case "modern":
    default:
      return {
        headingFont: '("Inter", "Liberation Sans", "DejaVu Sans", "Arial")',
        bodyFont: '("Inter", "Liberation Sans", "DejaVu Sans", "Arial")',
      };
  }
}

function getDensityConfig(density: DesignConfig["density"]) {
  switch (density) {
    case "compact":
      return { margin: "0.48in", baseSize: "9.2pt", sectionGap: "8pt", itemGap: "5pt", leading: "0.52em" };
    case "spacious":
      return { margin: "0.72in", baseSize: "10.2pt", sectionGap: "14pt", itemGap: "9pt", leading: "0.68em" };
    case "balanced":
    default:
      return { margin: "0.58in", baseSize: "9.7pt", sectionGap: "11pt", itemGap: "7pt", leading: "0.6em" };
  }
}

function safeHexColor(hex: string | undefined): string {
  if (hex && /^#[0-9A-Fa-f]{6}$/.test(hex)) return hex;
  return "#1E3A5F";
}

export function buildResumeTypst(
  rawData: ResumeData,
  template: TemplateId | string = "modern",
  rawDesign?: Partial<DesignConfig>
): string {
  const design: DesignConfig = { ...DEFAULT_DESIGN_CONFIG, ...(rawDesign || {}) };
  const payload = preparePayload(rawData);
  const jsonEscaped = escapeTypstStringLiteral(JSON.stringify(payload));
  const declEscaped = escapeTypstStringLiteral(design.declarationText || "");
  const paper = design.paperSize === "a4" ? "a4" : "us-letter";
  const accent = safeHexColor(design.accentColor);
  const typo = getTypographyConfig(design.fontPairing);
  const dens = getDensityConfig(design.density);

  // Common Typst helper library shared across all 8 templates
  const prelude = `
#let data = json.decode("${jsonEscaped}")
#let accent = rgb("${accent}")
#let ink = rgb("#0F172A")
#let muted = rgb("#475569")
#let line_col = rgb("#CBD5E1")
#let soft_bg = rgb("#F1F5F9")
#let show_decl = ${design.showDeclaration ? "true" : "false"}
#let decl_text = "${declEscaped}"

#set page(
  paper: "${paper}",
  margin: (x: ${dens.margin}, y: ${dens.margin}),
  numbering: none,
)
#set text(font: ${typo.bodyFont}, size: ${dens.baseSize}, fill: ink)
#set par(leading: ${dens.leading}, justify: false)

#let render_bullets(items) = {
  if items.len() > 0 {
    v(2pt)
    for b in items [
      #grid(
        columns: (8pt, 1fr),
        column-gutter: 4pt,
        [#text(fill: accent)[•]],
        [#b],
      )
      #v(1.5pt)
    ]
  }
}

#let section_heading_bar(title) = {
  block(sticky: true, above: ${dens.sectionGap}, below: 5pt)[
    #text(font: ${typo.headingFont}, size: 8.5pt, weight: "bold", fill: accent, tracking: 0.08em)[#upper(title)]
    #v(-5pt)
    #line(length: 100%, stroke: 0.8pt + line_col)
  ]
}

#let section_heading_pill(title) = {
  block(sticky: true, above: ${dens.sectionGap}, below: 5pt)[
    #box(fill: accent, inset: (x: 6pt, y: 2.5pt), radius: 2pt)[
      #text(font: ${typo.headingFont}, size: 8pt, weight: "bold", fill: white, tracking: 0.07em)[#upper(title)]
    ]
  ]
}

#let section_heading_rule(title) = {
  block(sticky: true, above: ${dens.sectionGap}, below: 5pt)[
    #text(font: ${typo.headingFont}, size: 9.5pt, weight: "bold", fill: ink, tracking: 0.05em)[#upper(title)]
    #v(-4pt)
    #line(length: 100%, stroke: 1.2pt + accent)
  ]
}

#let render_experience(heading_fn) = {
  if data.experience.len() > 0 {
    heading_fn("Professional Experience")
    for item in data.experience [
      #block(breakable: false, below: ${dens.itemGap})[
        #grid(
          columns: (1fr, auto),
          column-gutter: 8pt,
          [*#item.position*],
          [#text(size: 8.5pt, fill: muted)[#item.dateRange]],
        )
        #grid(
          columns: (1fr, auto),
          column-gutter: 8pt,
          [#text(size: 9pt, fill: accent, weight: "medium")[#item.company]],
          [#text(size: 8.5pt, fill: muted)[#item.location]],
        )
        #render_bullets(item.bullets)
      ]
    ]
  }
}

#let render_projects(heading_fn) = {
  if data.projects.len() > 0 {
    heading_fn("Projects")
    for item in data.projects [
      #block(breakable: false, below: ${dens.itemGap})[
        #grid(
          columns: (1fr, auto),
          column-gutter: 8pt,
          [
            *#item.name*
            #if item.role != "" [ #text(fill: muted)[· #item.role] ]
            #if item.linkHref != "" [ #text(size: 8.5pt, fill: accent)[ (#link(item.linkHref)[Link])] ]
          ],
          [#text(size: 8.5pt, fill: muted)[#item.dateRange]],
        )
        #render_bullets(item.bullets)
      ]
    ]
  }
}

#let render_education(heading_fn) = {
  if data.education.len() > 0 {
    heading_fn("Education")
    for item in data.education [
      #block(breakable: false, below: ${dens.itemGap})[
        #grid(
          columns: (1fr, auto),
          column-gutter: 8pt,
          [*#item.school*],
          [#text(size: 8.5pt, fill: muted)[#item.dateRange]],
        )
        #grid(
          columns: (1fr, auto),
          column-gutter: 8pt,
          [
            #text(size: 9pt, fill: muted)[#item.degreeLine]
            #if item.gpa != "" [ #text(size: 8.5pt, fill: muted)[ · GPA: #item.gpa] ]
          ],
          [#text(size: 8.5pt, fill: muted)[#item.location]],
        )
      ]
    ]
  }
}

#let render_skills(heading_fn) = {
  if data.skills.len() > 0 {
    heading_fn("Skills")
    for grp in data.skills [
      #if grp.skills.len() > 0 [
        #block(breakable: false, below: 3.5pt)[
          *#grp.category:* #grp.skills.join(", ")
        ]
      ]
    ]
  }
}

#let render_certifications(heading_fn) = {
  if data.certifications.len() > 0 {
    heading_fn("Certifications")
    for cert in data.certifications [
      #block(breakable: false, below: 3.5pt)[
        #grid(
          columns: (1fr, auto),
          [*#cert.name* #if cert.issuer != "" [ — #text(fill: muted)[#cert.issuer]]],
          [#text(size: 8.5pt, fill: muted)[#cert.dateFormatted]],
        )
      ]
    ]
  }
}

#let render_awards(heading_fn) = {
  if data.awards.len() > 0 {
    heading_fn("Awards & Honors")
    for aw in data.awards [
      #block(breakable: false, below: 4pt)[
        #grid(
          columns: (1fr, auto),
          [*#aw.title* #if aw.issuer != "" [ — #text(fill: muted)[#aw.issuer]]],
          [#text(size: 8.5pt, fill: muted)[#aw.dateFormatted]],
        )
        #if aw.description != "" [ #text(size: 8.8pt, fill: muted)[#aw.description] ]
      ]
    ]
  }
}

#let render_languages(heading_fn) = {
  if data.languages.len() > 0 {
    heading_fn("Languages")
    let items = data.languages.map(l => if l.proficiency != "" { l.language + " (" + l.proficiency + ")" } else { l.language })
    [#items.join("  •  ")]
  }
}

#let render_volunteer(heading_fn) = {
  if data.volunteer.len() > 0 {
    heading_fn("Volunteer Experience")
    for vol in data.volunteer [
      #block(breakable: false, below: ${dens.itemGap})[
        #grid(
          columns: (1fr, auto),
          [*#vol.role* — #text(fill: accent)[#vol.organization]],
          [#text(size: 8.5pt, fill: muted)[#vol.dateRange]],
        )
        #render_bullets(vol.bullets)
      ]
    ]
  }
}

#let render_section(sec_id, heading_fn) = {
  if sec_id == "experience" { render_experience(heading_fn) }
  else if sec_id == "projects" { render_projects(heading_fn) }
  else if sec_id == "skills" { render_skills(heading_fn) }
  else if sec_id == "education" { render_education(heading_fn) }
  else if sec_id == "certifications" { render_certifications(heading_fn) }
  else if sec_id == "awards" { render_awards(heading_fn) }
  else if sec_id == "languages" { render_languages(heading_fn) }
  else if sec_id == "volunteer" { render_volunteer(heading_fn) }
}

#let contact_line() = {
  let parts = ()
  if data.personalInfo.email != "" { parts.push(data.personalInfo.email) }
  if data.personalInfo.phone != "" { parts.push(data.personalInfo.phone) }
  if data.personalInfo.location != "" { parts.push(data.personalInfo.location) }
  if data.personalInfo.websiteDisplay != "" {
    if data.personalInfo.websiteHref != "" {
      parts.push(link(data.personalInfo.websiteHref)[#data.personalInfo.websiteDisplay])
    } else {
      parts.push(data.personalInfo.websiteDisplay)
    }
  }
  text(size: 8.8pt, fill: muted)[#parts.join("  •  ")]
}

#let render_declaration() = {
  if show_decl and decl_text != "" [
    #v(12pt)
    #line(length: 100%, stroke: 0.5pt + line_col)
    #v(4pt)
    #align(center)[#text(size: 8pt, style: "italic", fill: muted)[#decl_text]]
  ]
}
`;

  switch (template) {
    case "minimalist":
      return `${prelude}
#align(left)[
  #text(font: ${typo.headingFont}, size: 22pt, weight: "bold", fill: ink)[#data.personalInfo.fullName]
  #if data.personalInfo.title != "" [
    #linebreak()
    #text(size: 11pt, fill: muted)[#data.personalInfo.title]
  ]
  #v(4pt)
  #contact_line()
]
#v(6pt)
#line(length: 100%, stroke: 0.6pt + line_col)
#if data.personalInfo.summary != "" [
  #v(6pt)
  #text(fill: muted)[#data.personalInfo.summary]
]
#for sec in data.sectionOrder { render_section(sec, section_heading_bar) }
#render_declaration()
`;

    case "executive":
      return `${prelude}
#align(center)[
  #text(font: ${typo.headingFont}, size: 21pt, weight: "bold", fill: ink, tracking: 0.04em)[#upper(data.personalInfo.fullName)]
  #if data.personalInfo.title != "" [
    #linebreak()
    #text(size: 10.5pt, fill: accent, weight: "medium")[#data.personalInfo.title]
  ]
  #v(4pt)
  #contact_line()
]
#v(5pt)
#line(length: 100%, stroke: 1.5pt + accent)
#if data.personalInfo.summary != "" [
  #v(6pt)
  #block(inset: (x: 6pt))[#text(style: "italic", fill: ink)[#data.personalInfo.summary]]
]
#for sec in data.sectionOrder { render_section(sec, section_heading_rule) }
#render_declaration()
`;

    case "creative":
      return `${prelude}
#box(width: 100%, fill: soft_bg, inset: 14pt, radius: 4pt, stroke: (left: 4pt + accent))[
  #text(font: ${typo.headingFont}, size: 21pt, weight: "bold", fill: ink)[#data.personalInfo.fullName]
  #if data.personalInfo.title != "" [
    #linebreak()
    #text(size: 11pt, weight: "medium", fill: accent)[#data.personalInfo.title]
  ]
  #v(5pt)
  #contact_line()
]
#if data.personalInfo.summary != "" [
  #v(7pt)
  #text(fill: ink)[#data.personalInfo.summary]
]
#let sidebar_ids = ("skills", "education", "certifications", "languages")
#let main_secs = data.sectionOrder.filter(s => not sidebar_ids.contains(s))
#let side_secs = data.sectionOrder.filter(s => sidebar_ids.contains(s))
#v(6pt)
#grid(
  columns: (1fr, 2.1fr),
  column-gutter: 16pt,
  [
    #for sec in side_secs { render_section(sec, section_heading_pill) }
  ],
  [
    #for sec in main_secs { render_section(sec, section_heading_bar) }
  ],
)
#render_declaration()
`;

    case "ats-pro":
      return `${prelude}
#text(font: ${typo.headingFont}, size: 20pt, weight: "bold", fill: ink)[#data.personalInfo.fullName]
#if data.personalInfo.title != "" [
  #linebreak()
  #text(size: 10.5pt, weight: "medium", fill: muted)[#data.personalInfo.title]
]
#v(3pt)
#contact_line()
#v(4pt)
#line(length: 100%, stroke: 1pt + ink)
#if data.personalInfo.summary != "" [
  #section_heading_rule("Summary")
  #data.personalInfo.summary
]
#for sec in data.sectionOrder { render_section(sec, section_heading_rule) }
#render_declaration()
`;

    case "academic":
      return `${prelude}
#align(center)[
  #text(font: ${typo.headingFont}, size: 19pt, weight: "bold", fill: ink)[#data.personalInfo.fullName]
  #if data.personalInfo.title != "" [
    #linebreak()
    #text(size: 10pt, style: "italic", fill: muted)[#data.personalInfo.title]
  ]
  #v(3pt)
  #contact_line()
]
#v(4pt)
#line(length: 100%, stroke: 0.8pt + ink)
#if data.personalInfo.summary != "" [
  #section_heading_bar("Research & Profile")
  #data.personalInfo.summary
]
#let academic_order = ("education", "experience", "projects", "awards", "certifications", "skills", "volunteer", "languages")
#for sec in academic_order { render_section(sec, section_heading_bar) }
#render_declaration()
`;

    case "compact-tech":
      return `${prelude}
#grid(
  columns: (1fr, auto),
  align: bottom,
  [
    #text(font: ${typo.headingFont}, size: 19pt, weight: "bold", fill: ink)[#data.personalInfo.fullName]
    #if data.personalInfo.title != "" [ — #text(size: 10.5pt, fill: accent, weight: "medium")[#data.personalInfo.title] ]
  ],
  [#text(size: 8pt, fill: accent, weight: "bold")[TECH CV]],
)
#v(2pt)
#contact_line()
#v(3pt)
#line(length: 100%, stroke: 1.5pt + accent)
#if data.personalInfo.summary != "" [
  #v(4pt)
  #text(size: 9pt, fill: muted)[#data.personalInfo.summary]
]
#for sec in data.sectionOrder { render_section(sec, section_heading_pill) }
#render_declaration()
`;

    case "editorial":
      return `${prelude}
#grid(
  columns: (2fr, 1fr),
  column-gutter: 14pt,
  align: bottom,
  [
    #text(font: ${typo.headingFont}, size: 23pt, weight: "bold", fill: ink)[#data.personalInfo.fullName]
    #if data.personalInfo.title != "" [
      #linebreak()
      #text(size: 10.5pt, fill: accent, weight: "medium")[#data.personalInfo.title]
    ]
  ],
  [
    #align(right)[
      #text(size: 8.5pt, fill: muted)[
        #if data.personalInfo.email != "" [ #data.personalInfo.email #linebreak() ]
        #if data.personalInfo.phone != "" [ #data.personalInfo.phone #linebreak() ]
        #if data.personalInfo.location != "" [ #data.personalInfo.location #linebreak() ]
        #if data.personalInfo.websiteDisplay != "" [ #data.personalInfo.websiteDisplay ]
      ]
    ]
  ],
)
#v(5pt)
#line(length: 100%, stroke: 2pt + accent)
#if data.personalInfo.summary != "" [
  #v(6pt)
  #text(size: 9.8pt, fill: ink)[#data.personalInfo.summary]
]
#for sec in data.sectionOrder { render_section(sec, section_heading_bar) }
#render_declaration()
`;

    case "modern":
    default:
      return `${prelude}
#box(width: 100%, stroke: (top: 3pt + accent), inset: (top: 8pt))[
  #text(font: ${typo.headingFont}, size: 22pt, weight: "bold", fill: ink)[#data.personalInfo.fullName]
  #if data.personalInfo.title != "" [
    #linebreak()
    #text(size: 11pt, weight: "medium", fill: accent)[#data.personalInfo.title]
  ]
  #v(4pt)
  #contact_line()
]
#if data.personalInfo.summary != "" [
  #v(6pt)
  #text(fill: muted)[#data.personalInfo.summary]
]
#let side_ids = ("skills", "education", "certifications", "languages")
#let main_secs = data.sectionOrder.filter(s => not side_ids.contains(s))
#let side_secs = data.sectionOrder.filter(s => side_ids.contains(s))
#v(4pt)
#grid(
  columns: (2.1fr, 1fr),
  column-gutter: 16pt,
  [
    #for sec in main_secs { render_section(sec, section_heading_bar) }
  ],
  [
    #for sec in side_secs { render_section(sec, section_heading_bar) }
  ],
)
#render_declaration()
`;
  }
}

export function buildCoverLetterTypst(
  rawData: ResumeData,
  coverLetter: CoverLetterData,
  rawDesign?: Partial<DesignConfig>
): string {
  const design: DesignConfig = { ...DEFAULT_DESIGN_CONFIG, ...(rawDesign || {}) };
  const payload = {
    personalInfo: preparePayload(rawData).personalInfo,
    coverLetter: {
      ...coverLetter,
      paragraphs: (coverLetter.body || "")
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean),
    },
  };
  const jsonEscaped = escapeTypstStringLiteral(JSON.stringify(payload));
  const paper = design.paperSize === "a4" ? "a4" : "us-letter";
  const accent = safeHexColor(design.accentColor);
  const typo = getTypographyConfig(design.fontPairing);

  return `
#let data = json.decode("${jsonEscaped}")
#let accent = rgb("${accent}")
#let ink = rgb("#0F172A")
#let muted = rgb("#475569")

#set page(paper: "${paper}", margin: (x: 0.75in, y: 0.7in))
#set text(font: ${typo.bodyFont}, size: 10.2pt, fill: ink)
#set par(leading: 0.72em, justify: false)

#box(width: 100%, stroke: (bottom: 1.5pt + accent), inset: (bottom: 8pt))[
  #text(font: ${typo.headingFont}, size: 20pt, weight: "bold", fill: ink)[#data.personalInfo.fullName]
  #if data.personalInfo.title != "" [
    #linebreak()
    #text(size: 10.5pt, fill: accent, weight: "medium")[#data.personalInfo.title]
  ]
  #v(4pt)
  #text(size: 8.8pt, fill: muted)[
    #{
      let parts = ()
      if data.personalInfo.email != "" { parts.push(data.personalInfo.email) }
      if data.personalInfo.phone != "" { parts.push(data.personalInfo.phone) }
      if data.personalInfo.location != "" { parts.push(data.personalInfo.location) }
      if data.personalInfo.websiteDisplay != "" { parts.push(data.personalInfo.websiteDisplay) }
      parts.join("  •  ")
    }
  ]
]

#v(16pt)
#text(size: 9.5pt, fill: muted)[#data.coverLetter.date]
#v(10pt)
#if data.coverLetter.recipientName != "" [ *#data.coverLetter.recipientName* #linebreak() ]
#if data.coverLetter.recipientTitle != "" [ #text(fill: muted)[#data.coverLetter.recipientTitle] #linebreak() ]
#if data.coverLetter.company != "" [ #text(fill: accent, weight: "medium")[#data.coverLetter.company] #linebreak() ]
#if data.coverLetter.companyAddress != "" [ #text(fill: muted)[#data.coverLetter.companyAddress] ]

#v(14pt)
#text(weight: "medium")[#data.coverLetter.salutation]
#v(8pt)

#for p in data.coverLetter.paragraphs [
  #p
  #v(8pt)
]

#v(10pt)
#text[#data.coverLetter.signOff]
`;
}
