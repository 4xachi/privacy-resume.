import { CoverLetterData, DesignConfig, ResumeData, TemplateId } from "../../types";
import {
  DEFAULT_DESIGN_CONFIG,
  DEFAULT_SECTION_ORDER,
  formatDate,
  normalizeResumeData,
  sanitizeUrl,
  TEMPLATE_DEFAULT_FONTS,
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
  const initials = (data.personalInfo.fullName || "CV")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  return {
    personalInfo: {
      fullName: data.personalInfo.fullName,
      title: data.personalInfo.title,
      email: data.personalInfo.email,
      phone: data.personalInfo.phone,
      location: data.personalInfo.location,
      website: data.personalInfo.website,
      summary: data.personalInfo.summary,
      initials: initials || "CV",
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
    case "jakarta":
      return {
        headingFont: '("Plus Jakarta Sans", "Inter")',
        bodyFont: '("Plus Jakarta Sans", "Inter")',
      };
    case "editorial":
      return {
        headingFont: '("Lora", "Georgia")',
        bodyFont: '("Inter", "Plus Jakarta Sans")',
      };
    case "classic":
      return {
        headingFont: '("Lora", "Georgia")',
        bodyFont: '("Lora", "Georgia")',
      };
    case "mono":
      return {
        headingFont: '("JetBrains Mono", "Inter")',
        bodyFont: '("Inter", "Plus Jakarta Sans")',
      };
    case "modern":
    default:
      return {
        headingFont: '("Inter", "Plus Jakarta Sans")',
        bodyFont: '("Inter", "Plus Jakarta Sans")',
      };
  }
}

function getDensityConfig(density: DesignConfig["density"]) {
  switch (density) {
    case "compact":
      return { margin: "0.46in", baseSize: "9.1pt", sectionGap: "8pt", itemGap: "5pt", leading: "0.52em" };
    case "spacious":
      return { margin: "0.7in", baseSize: "10.1pt", sectionGap: "14pt", itemGap: "9pt", leading: "0.68em" };
    case "balanced":
    default:
      return { margin: "0.58in", baseSize: "9.6pt", sectionGap: "11pt", itemGap: "7pt", leading: "0.6em" };
  }
}

function safeHexColor(hex: string | undefined): string {
  if (hex && /^#[0-9A-Fa-f]{6}$/.test(hex)) return hex;
  return "#1F4E46";
}

export function buildResumeTypst(
  rawData: ResumeData,
  template: TemplateId | string = "modern",
  rawDesign?: Partial<DesignConfig>,
  hasPhoto = false
): string {
  const defaultFont =
    TEMPLATE_DEFAULT_FONTS[template as TemplateId] ?? DEFAULT_DESIGN_CONFIG.fontPairing;
  const design: DesignConfig = {
    ...DEFAULT_DESIGN_CONFIG,
    fontPairing: defaultFont,
    ...(rawDesign || {}),
  };
  const payload = preparePayload(rawData);
  const jsonEscaped = escapeTypstStringLiteral(JSON.stringify(payload));
  const declEscaped = escapeTypstStringLiteral(design.declarationText || "");
  const paper = design.paperSize === "a4" ? "a4" : "us-letter";
  const accent = safeHexColor(design.accentColor);
  const typo = getTypographyConfig(design.fontPairing);
  const dens = getDensityConfig(design.density);

  // Strict single-column ATS Pro template: zero grids/tables/boxes/photos so every ATS parser reads 100% linearly
  if (template === "ats-pro") {
    return `
#let data = json.decode("${jsonEscaped}")
#let ink = rgb("#111827")
#let muted = rgb("#374151")
#let rule_col = rgb("#9CA3AF")
#let show_decl = ${design.showDeclaration ? "true" : "false"}
#let decl_text = "${declEscaped}"

#set page(paper: "${paper}", margin: (x: ${dens.margin}, y: ${dens.margin}), numbering: none)
#set text(font: ${typo.bodyFont}, size: ${dens.baseSize}, fill: ink)
#set par(leading: ${dens.leading}, justify: false)

#let ats_heading(title) = {
  block(sticky: true, above: ${dens.sectionGap}, below: 4pt)[
    #text(font: ${typo.headingFont}, size: 10pt, weight: "bold", fill: ink, tracking: 0.04em)[#upper(title)]
    #v(-5pt)
    #line(length: 100%, stroke: 0.75pt + ink)
  ]
}

#let ats_bullets(items) = {
  if items.len() > 0 {
    v(2pt)
    for b in items [
      - #b
    ]
  }
}

#text(font: ${typo.headingFont}, size: 19pt, weight: "bold", fill: ink)[#data.personalInfo.fullName]
#if data.personalInfo.title != "" [
  #linebreak()
  #text(size: 10.5pt, weight: "medium", fill: muted)[#data.personalInfo.title]
]
#v(3pt)
#text(size: 9pt, fill: muted)[
  #{
    let parts = ()
    if data.personalInfo.email != "" { parts.push(data.personalInfo.email) }
    if data.personalInfo.phone != "" { parts.push(data.personalInfo.phone) }
    if data.personalInfo.location != "" { parts.push(data.personalInfo.location) }
    if data.personalInfo.websiteDisplay != "" { parts.push(data.personalInfo.websiteDisplay) }
    parts.join(" | ")
  }
]

#if data.personalInfo.summary != "" [
  #ats_heading("Professional Summary")
  #data.personalInfo.summary
]

#let render_ats_section(sec_id) = {
  if sec_id == "experience" and data.experience.len() > 0 {
    ats_heading("Work Experience")
    for item in data.experience [
      #block(breakable: false, below: ${dens.itemGap})[
        *#item.position* #h(1fr) #text(size: 9pt, fill: muted)[#item.dateRange]
        #linebreak()
        #text(weight: "medium")[#item.company] #if item.location != "" [ — #text(fill: muted)[#item.location]]
        #ats_bullets(item.bullets)
      ]
    ]
  } else if sec_id == "skills" and data.skills.len() > 0 {
    ats_heading("Skills")
    for grp in data.skills [
      #if grp.skills.len() > 0 [
        #block(breakable: false, below: 3pt)[*#grp.category:* #grp.skills.join(", ")]
      ]
    ]
  } else if sec_id == "education" and data.education.len() > 0 {
    ats_heading("Education")
    for item in data.education [
      #block(breakable: false, below: ${dens.itemGap})[
        *#item.school* #h(1fr) #text(size: 9pt, fill: muted)[#item.dateRange]
        #linebreak()
        #item.degreeLine #if item.gpa != "" [ | GPA: #item.gpa] #if item.location != "" [ | #item.location]
      ]
    ]
  } else if sec_id == "projects" and data.projects.len() > 0 {
    ats_heading("Projects")
    for item in data.projects [
      #block(breakable: false, below: ${dens.itemGap})[
        *#item.name* #if item.role != "" [ (#item.role)] #h(1fr) #text(size: 9pt, fill: muted)[#item.dateRange]
        #ats_bullets(item.bullets)
      ]
    ]
  } else if sec_id == "certifications" and data.certifications.len() > 0 {
    ats_heading("Certifications")
    for cert in data.certifications [
      #block(breakable: false, below: 3pt)[
        *#cert.name* #if cert.issuer != "" [ — #cert.issuer] #h(1fr) #text(size: 9pt, fill: muted)[#cert.dateFormatted]
      ]
    ]
  } else if sec_id == "awards" and data.awards.len() > 0 {
    ats_heading("Awards & Honors")
    for aw in data.awards [
      #block(breakable: false, below: 3pt)[
        *#aw.title* #if aw.issuer != "" [ — #aw.issuer] #h(1fr) #text(size: 9pt, fill: muted)[#aw.dateFormatted]
        #if aw.description != "" [ #linebreak() #text(fill: muted)[#aw.description] ]
      ]
    ]
  } else if sec_id == "languages" and data.languages.len() > 0 {
    ats_heading("Languages")
    let items = data.languages.map(l => if l.proficiency != "" { l.language + " (" + l.proficiency + ")" } else { l.language })
    [#items.join(", ")]
  } else if sec_id == "volunteer" and data.volunteer.len() > 0 {
    ats_heading("Volunteer Experience")
    for vol in data.volunteer [
      #block(breakable: false, below: ${dens.itemGap})[
        *#vol.role* — #vol.organization #h(1fr) #text(size: 9pt, fill: muted)[#vol.dateRange]
        #ats_bullets(vol.bullets)
      ]
    ]
  }
}

#for sec in data.sectionOrder { render_ats_section(sec) }

#if show_decl and decl_text != "" [
  #v(12pt)
  #line(length: 100%, stroke: 0.5pt + rule_col)
  #v(4pt)
  #text(size: 8.5pt, style: "italic", fill: muted)[#decl_text]
]
`;
  }

  // Strictly single-column, monochrome Overleaf/LaTeX-style Jake's Resume (zero images/tables)
  if (template === "jakes-resume") {
    return `
#let data = json.decode("${jsonEscaped}")
#let ink = rgb("#111111")
#let muted = rgb("#374151")
#let show_decl = ${design.showDeclaration ? "true" : "false"}
#let decl_text = "${declEscaped}"

#set page(paper: "${paper}", margin: (x: 0.45in, y: 0.42in), numbering: none)
#set text(font: ${typo.bodyFont}, size: ${dens.baseSize}, fill: ink)
#set par(leading: 0.52em, justify: false)

#let jake_heading(title) = {
  block(sticky: true, above: 8pt, below: 3.5pt)[
    #text(font: ${typo.headingFont}, size: 9.5pt, weight: "bold", fill: ink, tracking: 0.04em)[#upper(title)]
    #v(-5pt)
    #line(length: 100%, stroke: 0.6pt + ink)
  ]
}

#let jake_bullets(items) = {
  if items.len() > 0 {
    v(1.5pt)
    set list(indent: 8pt, body-indent: 4pt, spacing: 2.5pt)
    for b in items [
      - #text(size: 9pt)[#b]
    ]
  }
}

#align(center)[
  #text(font: ${typo.headingFont}, size: 20pt, weight: "bold", fill: ink)[#data.personalInfo.fullName]
  #if data.personalInfo.title != "" [
    #linebreak()
    #text(size: 9.5pt, style: "italic", fill: muted)[#data.personalInfo.title]
  ]
  #v(2pt)
  #text(size: 8.6pt, fill: ink)[
    #{
      let parts = ()
      if data.personalInfo.phone != "" { parts.push(data.personalInfo.phone) }
      if data.personalInfo.email != "" { parts.push(data.personalInfo.email) }
      if data.personalInfo.location != "" { parts.push(data.personalInfo.location) }
      if data.personalInfo.websiteDisplay != "" {
        if data.personalInfo.websiteHref != "" {
          parts.push(link(data.personalInfo.websiteHref)[#data.personalInfo.websiteDisplay])
        } else {
          parts.push(data.personalInfo.websiteDisplay)
        }
      }
      parts.join("  |  ")
    }
  ]
]

#if data.personalInfo.summary != "" [
  #jake_heading("Summary")
  #text(size: 9.1pt)[#data.personalInfo.summary]
]

#let render_jake_section(sec_id) = {
  if sec_id == "education" and data.education.len() > 0 {
    jake_heading("Education")
    for item in data.education [
      #block(breakable: false, below: 4pt)[
        *#item.school* #h(1fr) #text(size: 8.9pt)[#item.location]
        #linebreak()
        #emph(item.degreeLine) #if item.gpa != "" [ #emph(" · GPA: " + item.gpa) ] #h(1fr) #text(size: 8.7pt, style: "italic")[#item.dateRange]
      ]
    ]
  } else if sec_id == "experience" and data.experience.len() > 0 {
    jake_heading("Experience")
    for item in data.experience [
      #block(breakable: false, below: 5pt)[
        *#item.position* #h(1fr) #text(size: 8.9pt)[#item.dateRange]
        #linebreak()
        #emph(item.company) #h(1fr) #text(size: 8.7pt, style: "italic")[#item.location]
        #jake_bullets(item.bullets)
      ]
    ]
  } else if sec_id == "projects" and data.projects.len() > 0 {
    jake_heading("Projects")
    for item in data.projects [
      #block(breakable: false, below: 4.5pt)[
        *#item.name* #if item.role != "" [ | #emph(item.role)] #if item.linkHref != "" [ | #link(item.linkHref)[Link]] #h(1fr) #text(size: 8.7pt)[#item.dateRange]
        #jake_bullets(item.bullets)
      ]
    ]
  } else if sec_id == "skills" and data.skills.len() > 0 {
    jake_heading("Technical Skills")
    for grp in data.skills [
      #if grp.skills.len() > 0 [
        #block(breakable: false, below: 2pt)[#text(size: 9pt)[*#grp.category:* #grp.skills.join(", ")]]
      ]
    ]
  } else if sec_id == "certifications" and data.certifications.len() > 0 {
    jake_heading("Certifications")
    for cert in data.certifications [
      #block(breakable: false, below: 2.5pt)[
        *#cert.name* #if cert.issuer != "" [ — #cert.issuer] #h(1fr) #text(size: 8.7pt)[#cert.dateFormatted]
      ]
    ]
  } else if sec_id == "awards" and data.awards.len() > 0 {
    jake_heading("Honors & Awards")
    for aw in data.awards [
      #block(breakable: false, below: 2.5pt)[
        *#aw.title* #if aw.issuer != "" [ — #aw.issuer] #h(1fr) #text(size: 8.7pt)[#aw.dateFormatted]
        #if aw.description != "" [ #linebreak() #text(size: 8.8pt, fill: muted)[#aw.description] ]
      ]
    ]
  } else if sec_id == "languages" and data.languages.len() > 0 {
    jake_heading("Languages")
    let items = data.languages.map(l => if l.proficiency != "" { l.language + " (" + l.proficiency + ")" } else { l.language })
    [#text(size: 9pt)[#items.join(", ")]]
  } else if sec_id == "volunteer" and data.volunteer.len() > 0 {
    jake_heading("Leadership & Volunteer")
    for vol in data.volunteer [
      #block(breakable: false, below: 4.5pt)[
        *#vol.role* — #emph(vol.organization) #h(1fr) #text(size: 8.7pt)[#vol.dateRange]
        #jake_bullets(vol.bullets)
      ]
    ]
  }
}

#for sec in data.sectionOrder { render_jake_section(sec) }

#if show_decl and decl_text != "" [
  #v(10pt)
  #line(length: 100%, stroke: 0.4pt + muted)
  #v(3pt)
  #align(center)[#text(size: 8pt, style: "italic", fill: muted)[#decl_text]]
]
`;
  }

  // Strictly single-column Harvard OCS / corporate finance serif layout (company-first hierarchy)
  if (template === "harvard") {
    return `
#let data = json.decode("${jsonEscaped}")
#let ink = rgb("#111111")
#let muted = rgb("#374151")
#let show_decl = ${design.showDeclaration ? "true" : "false"}
#let decl_text = "${declEscaped}"

#set page(paper: "${paper}", margin: (x: ${dens.margin}, y: ${dens.margin}), numbering: none)
#set text(font: ${typo.bodyFont}, size: ${dens.baseSize}, fill: ink)
#set par(leading: ${dens.leading}, justify: false)

#let harvard_heading(title) = {
  block(sticky: true, above: ${dens.sectionGap}, below: 4pt)[
    #text(font: ${typo.headingFont}, size: 9.5pt, weight: "bold", fill: ink, tracking: 0.04em)[#upper(title)]
    #v(-4.5pt)
    #line(length: 100%, stroke: 0.75pt + ink)
  ]
}

#let harvard_bullets(items) = {
  if items.len() > 0 {
    v(2pt)
    set list(indent: 10pt, body-indent: 5pt, spacing: 3pt)
    for b in items [
      - #b
    ]
  }
}

#align(center)[
  #text(font: ${typo.headingFont}, size: 18.5pt, weight: "bold", fill: ink, tracking: 0.04em)[#upper(data.personalInfo.fullName)]
  #if data.personalInfo.title != "" [
    #linebreak()
    #text(size: 9.8pt, style: "italic", fill: muted)[#data.personalInfo.title]
  ]
]
#v(2pt)
#line(length: 100%, stroke: 0.75pt + ink)
#v(2pt)
#align(center)[
  #text(size: 8.7pt, fill: ink)[
    #{
      let parts = ()
      if data.personalInfo.location != "" { parts.push(data.personalInfo.location) }
      if data.personalInfo.phone != "" { parts.push(data.personalInfo.phone) }
      if data.personalInfo.email != "" { parts.push(data.personalInfo.email) }
      if data.personalInfo.websiteDisplay != "" {
        if data.personalInfo.websiteHref != "" {
          parts.push(link(data.personalInfo.websiteHref)[#data.personalInfo.websiteDisplay])
        } else {
          parts.push(data.personalInfo.websiteDisplay)
        }
      }
      parts.join("  •  ")
    }
  ]
]

#if data.personalInfo.summary != "" [
  #harvard_heading("Summary")
  #data.personalInfo.summary
]

#let render_harvard_section(sec_id) = {
  if sec_id == "education" and data.education.len() > 0 {
    harvard_heading("Education")
    for item in data.education [
      #block(breakable: false, below: ${dens.itemGap})[
        *#item.school* #h(1fr) #text(size: 9pt)[#item.location]
        #linebreak()
        #emph(item.degreeLine) #if item.gpa != "" [ #emph(" · GPA: " + item.gpa) ] #h(1fr) #text(size: 9pt, style: "italic")[#item.dateRange]
      ]
    ]
  } else if sec_id == "experience" and data.experience.len() > 0 {
    harvard_heading("Experience")
    for item in data.experience [
      #block(breakable: false, below: ${dens.itemGap})[
        *#item.company* #h(1fr) #text(size: 9pt)[#item.location]
        #linebreak()
        #emph(item.position) #h(1fr) #text(size: 9pt, style: "italic")[#item.dateRange]
        #harvard_bullets(item.bullets)
      ]
    ]
  } else if sec_id == "projects" and data.projects.len() > 0 {
    harvard_heading("Projects")
    for item in data.projects [
      #block(breakable: false, below: ${dens.itemGap})[
        *#item.name* #if item.role != "" [ — #emph(item.role)] #if item.linkHref != "" [ (#link(item.linkHref)[Link])] #h(1fr) #text(size: 9pt)[#item.dateRange]
        #harvard_bullets(item.bullets)
      ]
    ]
  } else if sec_id == "skills" and data.skills.len() > 0 {
    harvard_heading("Skills")
    for grp in data.skills [
      #if grp.skills.len() > 0 [
        #block(breakable: false, below: 3pt)[*#grp.category:* #grp.skills.join(", ")]
      ]
    ]
  } else if sec_id == "certifications" and data.certifications.len() > 0 {
    harvard_heading("Certifications")
    for cert in data.certifications [
      #block(breakable: false, below: 3pt)[
        *#cert.name* #if cert.issuer != "" [ — #cert.issuer] #h(1fr) #text(size: 9pt)[#cert.dateFormatted]
      ]
    ]
  } else if sec_id == "awards" and data.awards.len() > 0 {
    harvard_heading("Awards & Honors")
    for aw in data.awards [
      #block(breakable: false, below: 3pt)[
        *#aw.title* #if aw.issuer != "" [ — #aw.issuer] #h(1fr) #text(size: 9pt)[#aw.dateFormatted]
        #if aw.description != "" [ #linebreak() #text(fill: muted)[#aw.description] ]
      ]
    ]
  } else if sec_id == "languages" and data.languages.len() > 0 {
    harvard_heading("Languages")
    let items = data.languages.map(l => if l.proficiency != "" { l.language + " (" + l.proficiency + ")" } else { l.language })
    [#items.join(", ")]
  } else if sec_id == "volunteer" and data.volunteer.len() > 0 {
    harvard_heading("Leadership & Volunteer")
    for vol in data.volunteer [
      #block(breakable: false, below: ${dens.itemGap})[
        *#vol.organization* #h(1fr) #text(size: 9pt)[#vol.dateRange]
        #linebreak()
        #emph(vol.role)
        #harvard_bullets(vol.bullets)
      ]
    ]
  }
}

#for sec in data.sectionOrder { render_harvard_section(sec) }

#if show_decl and decl_text != "" [
  #v(12pt)
  #line(length: 100%, stroke: 0.5pt + muted)
  #v(4pt)
  #align(center)[#text(size: 8.5pt, style: "italic", fill: muted)[#decl_text]]
]
`;
  }

  // Shared helper library for styled templates
  const prelude = `
#let data = json.decode("${jsonEscaped}")
#let accent = rgb("${accent}")
#let ink = rgb("#1A1917")
#let muted = rgb("#57534E")
#let line_col = rgb("#D6D3CD")
#let soft_bg = rgb("#F5F3EE")
#let has_photo = ${hasPhoto ? "true" : "false"}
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
    v(2.5pt)
    for b in items [
      #grid(
        columns: (8pt, 1fr),
        column-gutter: 4pt,
        [#text(fill: accent, weight: "bold")[•]],
        [#b],
      )
      #v(1.5pt)
    ]
  }
}

#let section_heading_bar(title) = {
  block(sticky: true, above: ${dens.sectionGap}, below: 5pt)[
    #text(font: ${typo.headingFont}, size: 8.5pt, weight: "bold", fill: accent, tracking: 0.08em)[#upper(title)]
    #v(-4.5pt)
    #line(length: 100%, stroke: 0.75pt + line_col)
  ]
}

#let section_heading_pill(title) = {
  block(sticky: true, above: ${dens.sectionGap}, below: 5pt)[
    #box(fill: accent, inset: (x: 6pt, y: 2.5pt), radius: 2pt)[
      #text(font: ${typo.headingFont}, size: 7.8pt, weight: "bold", fill: white, tracking: 0.07em)[#upper(title)]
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
  text(size: 8.7pt, fill: muted)[#parts.join("  •  ")]
}

#let render_portrait(sz) = {
  if has_photo [
    #box(width: sz, height: sz, radius: 6pt, clip: true, stroke: 1.5pt + accent)[
      #image("/avatar.jpg", width: sz, height: sz, fit: "cover")
    ]
  ] else [
    #box(width: sz, height: sz, radius: 6pt, fill: soft_bg, stroke: 1pt + line_col)[
      #align(center + horizon)[
        #text(font: ${typo.headingFont}, size: 18pt, weight: "bold", fill: accent)[#data.personalInfo.initials]
      ]
    ]
  ]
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
    case "portrait-pro":
      return `${prelude}
#grid(
  columns: (auto, 1fr),
  column-gutter: 14pt,
  align: horizon,
  [#render_portrait(72pt)],
  [
    #text(font: ${typo.headingFont}, size: 22pt, weight: "bold", fill: ink)[#data.personalInfo.fullName]
    #if data.personalInfo.title != "" [
      #linebreak()
      #text(size: 11pt, weight: "medium", fill: accent)[#data.personalInfo.title]
    ]
    #v(4pt)
    #contact_line()
  ],
)
#v(6pt)
#line(length: 100%, stroke: 1.5pt + accent)
#if data.personalInfo.summary != "" [
  #v(6pt)
  #text(fill: muted)[#data.personalInfo.summary]
]
#let side_ids = ("skills", "education", "certifications", "languages")
#let main_secs = data.sectionOrder.filter(s => not side_ids.contains(s))
#let side_secs = data.sectionOrder.filter(s => side_ids.contains(s))
#v(4pt)
#grid(
  columns: (2.05fr, 1fr),
  column-gutter: 16pt,
  [ #for sec in main_secs { render_section(sec, section_heading_bar) } ],
  [ #for sec in side_secs { render_section(sec, section_heading_bar) } ],
)
#render_declaration()
`;

    case "minimalist":
      return `${prelude}
#align(left)[
  #text(font: ${typo.headingFont}, size: 22pt, weight: "bold", fill: ink)[#data.personalInfo.fullName]
  #if data.personalInfo.title != "" [
    #linebreak()
    #text(size: 10.5pt, fill: muted)[#data.personalInfo.title]
  ]
  #v(4pt)
  #contact_line()
]
#v(6pt)
#line(length: 100%, stroke: 0.6pt + line_col)
#if data.personalInfo.summary != "" [
  #v(6pt)
  #grid(
    columns: (22%, 1fr),
    column-gutter: 12pt,
    [#text(font: ${typo.headingFont}, size: 8pt, weight: "bold", fill: accent, tracking: 0.08em)[PROFILE]],
    [#text(fill: muted)[#data.personalInfo.summary]],
  )
]
#let swiss_row(label, body) = {
  v(${dens.sectionGap})
  grid(
    columns: (22%, 1fr),
    column-gutter: 12pt,
    [#text(font: ${typo.headingFont}, size: 8pt, weight: "bold", fill: accent, tracking: 0.08em)[#upper(label)]],
    [#body],
  )
}
#for sec in data.sectionOrder {
  if sec == "experience" and data.experience.len() > 0 {
    swiss_row("Experience", [
      #for item in data.experience [
        #block(breakable: false, below: ${dens.itemGap})[
          #grid(columns: (1fr, auto), [*#item.position* — #text(fill: muted)[#item.company]], [#text(size: 8.5pt, fill: muted)[#item.dateRange]])
          #render_bullets(item.bullets)
        ]
      ]
    ])
  } else if sec == "education" and data.education.len() > 0 {
    swiss_row("Education", [
      #for item in data.education [
        #block(breakable: false, below: ${dens.itemGap})[
          #grid(columns: (1fr, auto), [*#item.school* — #text(fill: muted)[#item.degreeLine]], [#text(size: 8.5pt, fill: muted)[#item.dateRange]])
        ]
      ]
    ])
  } else if sec == "skills" and data.skills.len() > 0 {
    swiss_row("Skills", [
      #for grp in data.skills [
        #if grp.skills.len() > 0 [ #block(below: 3pt)[*#grp.category:* #grp.skills.join(", ")] ]
      ]
    ])
  } else if sec == "projects" and data.projects.len() > 0 {
    swiss_row("Projects", [
      #for item in data.projects [
        #block(breakable: false, below: ${dens.itemGap})[
          *#item.name* #if item.role != "" [ · #text(fill: muted)[#item.role]]
          #render_bullets(item.bullets)
        ]
      ]
    ])
  } else if sec == "certifications" and data.certifications.len() > 0 {
    swiss_row("Certs", [
      #for cert in data.certifications [ #block(below: 2.5pt)[*#cert.name* — #text(fill: muted)[#cert.issuer (#cert.dateFormatted)]] ]
    ])
  } else if sec == "awards" and data.awards.len() > 0 {
    swiss_row("Awards", [
      #for aw in data.awards [ #block(below: 2.5pt)[*#aw.title* — #text(fill: muted)[#aw.issuer (#aw.dateFormatted)]] ]
    ])
  } else if sec == "languages" and data.languages.len() > 0 {
    let items = data.languages.map(l => if l.proficiency != "" { l.language + " (" + l.proficiency + ")" } else { l.language })
    swiss_row("Languages", [#items.join("  •  ")])
  } else if sec == "volunteer" and data.volunteer.len() > 0 {
    swiss_row("Volunteer", [
      #for vol in data.volunteer [
        #block(breakable: false, below: ${dens.itemGap})[
          *#vol.role* — #vol.organization (#vol.dateRange)
          #render_bullets(vol.bullets)
        ]
      ]
    ])
  }
}
#render_declaration()
`;

    case "executive":
      return `${prelude}
#align(center)[
  #text(font: ${typo.headingFont}, size: 22pt, weight: "bold", fill: ink, tracking: 0.05em)[#upper(data.personalInfo.fullName)]
  #if data.personalInfo.title != "" [
    #linebreak()
    #text(size: 10.5pt, fill: accent, weight: "medium")[#data.personalInfo.title]
  ]
  #v(4pt)
  #contact_line()
]
#v(5pt)
#line(length: 100%, stroke: 1.5pt + accent)
#v(-3pt)
#line(length: 100%, stroke: 0.5pt + accent)
#if data.personalInfo.summary != "" [
  #v(6pt)
  #block(inset: (x: 8pt))[#text(style: "italic", fill: ink)[#data.personalInfo.summary]]
]
#for sec in data.sectionOrder { render_section(sec, section_heading_rule) }
#render_declaration()
`;

    case "creative":
      return `${prelude}
#let sidebar_ids = ("skills", "education", "certifications", "languages")
#let main_secs = data.sectionOrder.filter(s => not sidebar_ids.contains(s))
#let side_secs = data.sectionOrder.filter(s => sidebar_ids.contains(s))
#grid(
  columns: (31%, 1fr),
  column-gutter: 16pt,
  [
    #box(width: 100%, fill: soft_bg, inset: 12pt, radius: 6pt, stroke: (left: 3pt + accent))[
      #if has_photo [
        #align(center)[#render_portrait(68pt)]
        #v(8pt)
      ]
      #text(font: ${typo.headingFont}, size: 17pt, weight: "bold", fill: ink)[#data.personalInfo.fullName]
      #if data.personalInfo.title != "" [
        #linebreak()
        #text(size: 9.5pt, weight: "medium", fill: accent)[#data.personalInfo.title]
      ]
      #v(6pt)
      #text(size: 8pt, fill: muted)[
        #if data.personalInfo.email != "" [ #data.personalInfo.email #linebreak() ]
        #if data.personalInfo.phone != "" [ #data.personalInfo.phone #linebreak() ]
        #if data.personalInfo.location != "" [ #data.personalInfo.location #linebreak() ]
        #if data.personalInfo.websiteDisplay != "" [ #data.personalInfo.websiteDisplay ]
      ]
      #for sec in side_secs { render_section(sec, section_heading_pill) }
    ]
  ],
  [
    #if data.personalInfo.summary != "" [
      #text(fill: muted)[#data.personalInfo.summary]
      #v(4pt)
    ]
    #for sec in main_secs { render_section(sec, section_heading_bar) }
  ],
)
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
  #section_heading_bar("Research & Academic Profile")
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
    #text(font: ${typo.headingFont}, size: 18pt, weight: "bold", fill: ink)[#data.personalInfo.fullName]
    #if data.personalInfo.title != "" [ #text(size: 10pt, fill: accent, weight: "medium")[ · #data.personalInfo.title] ]
  ],
  [#text(font: ${typo.headingFont}, size: 7.5pt, fill: accent, weight: "bold")[ENGINEER_CV]],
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
  columns: (1.8fr, 1fr),
  column-gutter: 14pt,
  align: bottom,
  [
    #text(font: ${typo.headingFont}, size: 24pt, weight: "bold", fill: ink)[#data.personalInfo.fullName]
    #if data.personalInfo.title != "" [
      #linebreak()
      #text(size: 10.5pt, fill: accent, weight: "medium")[#data.personalInfo.title]
    ]
  ],
  [
    #align(right)[
      #text(size: 8.3pt, fill: muted)[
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
  #text(size: 9.7pt, fill: ink)[#data.personalInfo.summary]
]
#for sec in data.sectionOrder { render_section(sec, section_heading_bar) }
#render_declaration()
`;

    case "banner-pro":
      return `${prelude}
#let banner_contact() = {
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
  text(size: 8.5pt, fill: rgb("#E5E7EB"))[#parts.join("  •  ")]
}
#box(width: 100%, fill: accent, radius: 6pt, inset: 14pt)[
  #if has_photo [
    #grid(
      columns: (auto, 1fr),
      column-gutter: 14pt,
      align: horizon,
      [
        #box(width: 62pt, height: 62pt, radius: 6pt, clip: true, stroke: 1.5pt + white)[
          #image("/avatar.jpg", width: 62pt, height: 62pt, fit: "cover")
        ]
      ],
      [
        #text(font: ${typo.headingFont}, size: 21pt, weight: "bold", fill: white)[#data.personalInfo.fullName]
        #if data.personalInfo.title != "" [
          #linebreak()
          #text(size: 10.5pt, weight: "medium", fill: rgb("#F3F4F6"))[#data.personalInfo.title]
        ]
        #v(4pt)
        #banner_contact()
      ],
    )
  ] else [
    #text(font: ${typo.headingFont}, size: 21pt, weight: "bold", fill: white)[#data.personalInfo.fullName]
    #if data.personalInfo.title != "" [
      #linebreak()
      #text(size: 10.5pt, weight: "medium", fill: rgb("#F3F4F6"))[#data.personalInfo.title]
    ]
    #v(4pt)
    #banner_contact()
  ]
]
#if data.personalInfo.summary != "" [
  #v(7pt)
  #box(width: 100%, stroke: (left: 2.5pt + accent), inset: (left: 9pt, y: 2pt))[
    #text(fill: muted)[#data.personalInfo.summary]
  ]
]
#let side_ids = ("skills", "education", "certifications", "languages")
#let main_secs = data.sectionOrder.filter(s => not side_ids.contains(s))
#let side_secs = data.sectionOrder.filter(s => side_ids.contains(s))
#v(4pt)
#grid(
  columns: (2.05fr, 1fr),
  column-gutter: 16pt,
  [ #for sec in main_secs { render_section(sec, section_heading_bar) } ],
  [ #for sec in side_secs { render_section(sec, section_heading_bar) } ],
)
#render_declaration()
`;

    case "dark-sidebar":
      return `${prelude}
#let dark_side_heading(title) = {
  block(sticky: true, above: 10pt, below: 4pt)[
    #text(font: ${typo.headingFont}, size: 8pt, weight: "bold", fill: white, tracking: 0.08em)[#upper(title)]
    #v(-4.5pt)
    #line(length: 100%, stroke: 0.6pt + rgb("#D1D5DB"))
  ]
}
#let render_dark_side_section(sec_id) = {
  if sec_id == "skills" and data.skills.len() > 0 {
    dark_side_heading("Skills")
    for grp in data.skills [
      #if grp.skills.len() > 0 [
        #block(breakable: false, below: 4pt)[
          #text(size: 8.4pt, weight: "bold", fill: white)[#grp.category]
          #linebreak()
          #text(size: 8.2pt, fill: rgb("#F3F4F6"))[#grp.skills.join(", ")]
        ]
      ]
    ]
  } else if sec_id == "education" and data.education.len() > 0 {
    dark_side_heading("Education")
    for item in data.education [
      #block(breakable: false, below: 6pt)[
        #text(size: 8.6pt, weight: "bold", fill: white)[#item.school]
        #linebreak()
        #text(size: 8.1pt, fill: rgb("#F3F4F6"))[#item.degreeLine]
        #if item.gpa != "" [ #linebreak() #text(size: 7.9pt, fill: rgb("#E5E7EB"))[GPA: #item.gpa] ]
        #if item.dateRange != "" [ #linebreak() #text(size: 7.9pt, fill: rgb("#E5E7EB"))[#item.dateRange] ]
      ]
    ]
  } else if sec_id == "certifications" and data.certifications.len() > 0 {
    dark_side_heading("Certifications")
    for cert in data.certifications [
      #block(breakable: false, below: 4pt)[
        #text(size: 8.3pt, weight: "bold", fill: white)[#cert.name]
        #if cert.issuer != "" [ #linebreak() #text(size: 8pt, fill: rgb("#F3F4F6"))[#cert.issuer] ]
        #if cert.dateFormatted != "" [ #linebreak() #text(size: 7.8pt, fill: rgb("#E5E7EB"))[#cert.dateFormatted] ]
      ]
    ]
  } else if sec_id == "languages" and data.languages.len() > 0 {
    dark_side_heading("Languages")
    for lang in data.languages [
      #block(breakable: false, below: 2.5pt)[
        #text(size: 8.2pt, fill: rgb("#F3F4F6"))[#text(weight: "bold", fill: white)[#lang.language]#if lang.proficiency != "" [ — #lang.proficiency]]
      ]
    ]
  }
}
#let sidebar_ids = ("skills", "education", "certifications", "languages")
#let main_secs = data.sectionOrder.filter(s => not sidebar_ids.contains(s))
#let side_secs = data.sectionOrder.filter(s => sidebar_ids.contains(s))
#grid(
  columns: (32%, 1fr),
  column-gutter: 16pt,
  [
    #box(width: 100%, fill: accent, inset: 13pt, radius: 6pt)[
      #align(center)[
        #if has_photo [
          #box(width: 68pt, height: 68pt, radius: 6pt, clip: true, stroke: 1.5pt + white)[
            #image("/avatar.jpg", width: 68pt, height: 68pt, fit: "cover")
          ]
        ] else [
          #box(width: 68pt, height: 68pt, radius: 6pt, stroke: 1.5pt + white)[
            #align(center + horizon)[
              #text(font: ${typo.headingFont}, size: 18pt, weight: "bold", fill: white)[#data.personalInfo.initials]
            ]
          ]
        ]
      ]
      #v(8pt)
      #text(font: ${typo.headingFont}, size: 16.5pt, weight: "bold", fill: white)[#data.personalInfo.fullName]
      #if data.personalInfo.title != "" [
        #linebreak()
        #text(size: 9.2pt, weight: "medium", fill: rgb("#E5E7EB"))[#data.personalInfo.title]
      ]
      #v(6pt)
      #line(length: 100%, stroke: 0.6pt + rgb("#D1D5DB"))
      #v(5pt)
      #text(size: 8pt, fill: rgb("#F3F4F6"))[
        #if data.personalInfo.email != "" [ #data.personalInfo.email #linebreak() ]
        #if data.personalInfo.phone != "" [ #data.personalInfo.phone #linebreak() ]
        #if data.personalInfo.location != "" [ #data.personalInfo.location #linebreak() ]
        #if data.personalInfo.websiteDisplay != "" [
          #if data.personalInfo.websiteHref != "" [ #link(data.personalInfo.websiteHref)[#data.personalInfo.websiteDisplay] ] else [ #data.personalInfo.websiteDisplay ]
        ]
      ]
      #for sec in side_secs { render_dark_side_section(sec) }
    ]
  ],
  [
    #if data.personalInfo.summary != "" [
      #section_heading_bar("Profile")
      #text(fill: muted)[#data.personalInfo.summary]
      #v(2pt)
    ]
    #for sec in main_secs { render_section(sec, section_heading_bar) }
  ],
)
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
  [ #for sec in main_secs { render_section(sec, section_heading_bar) } ],
  [ #for sec in side_secs { render_section(sec, section_heading_bar) } ],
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
#let ink = rgb("#1A1917")
#let muted = rgb("#57534E")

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
