import React, { useEffect, useState } from "react";
import { Download, FileText, Loader2, Sparkles } from "lucide-react";
import { useAppStore } from "../../lib/store";
import { createDefaultCoverLetter, DEFAULT_DESIGN_CONFIG, slugifyFilename } from "../../lib/utils";
import { buildCoverLetterTypst } from "../../lib/typst/templates";
import { typstService } from "../../lib/typst/typstService";
import { generateCoverLetterAI } from "../../lib/gemini";

const inputClass =
  "w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/70 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none";

export default function CoverLetterView() {
  const { currentResume, updateCoverLetter, settings, flushAutosave, addToast } =
    useAppStore();
  const [jobDesc, setJobDesc] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [svgMarkup, setSvgMarkup] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const coverLetter = currentResume
    ? currentResume.coverLetter ||
      createDefaultCoverLetter(currentResume.resumeData.personalInfo.fullName)
    : createDefaultCoverLetter();
  const design = currentResume?.design || DEFAULT_DESIGN_CONFIG;

  const typSource = currentResume
    ? buildCoverLetterTypst(currentResume.resumeData, coverLetter, design)
    : "";

  useEffect(() => {
    if (!typSource) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const svg = await typstService.compileToSvg(typSource);
        if (!cancelled && svg !== null) setSvgMarkup(svg);
      } catch {
        // Ignore transient compile errors
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [typSource]);

  if (!currentResume) return null;

  const hasGeminiKey = Boolean(
    settings.geminiApiKey?.trim() || settings.geminiApiKeys?.some((k) => k.trim())
  );

  const handleGenerateDraft = async () => {
    if (!hasGeminiKey) {
      const name = currentResume.resumeData.personalInfo.fullName || "Candidate";
      const title = currentResume.resumeData.personalInfo.title || "Specialist";
      const company = coverLetter.company || "your team";
      const role = roleTitle || title;
      updateCoverLetter({
        body: `I am excited to apply for the ${role} position at ${company}. With my background as a ${title}, I have consistently delivered high-impact solutions and collaborated across engineering and product teams.\n\nIn my recent roles, I focused on building reliable, scalable systems while improving team velocity and user experience. My core strengths align closely with the priorities of ${company}.\n\nThank you for considering my application. I look forward to discussing how I can contribute to ${company}'s upcoming goals.`,
        signOff: `Sincerely,\n${name}`,
      });
      addToast("Generated offline cover letter template.", "info");
      return;
    }

    setIsGenerating(true);
    try {
      const generated = await generateCoverLetterAI(
        currentResume.resumeData,
        jobDesc,
        coverLetter.company || "the company",
        roleTitle || currentResume.resumeData.personalInfo.title || "the role"
      );
      updateCoverLetter(generated);
      addToast("Cover letter drafted with Gemini.", "success");
    } catch (err: any) {
      addToast(err?.message || "Cover letter generation failed.", "error");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadPdf = async () => {
    setIsExporting(true);
    try {
      await flushAutosave();
      await typstService.exportPdfDirect(
        typSource,
        `${slugifyFilename(currentResume.name)}_Cover_Letter.pdf`
      );
      addToast("Matching Cover Letter PDF downloaded.", "success");
    } catch (err: any) {
      addToast(err?.message || "Export failed.", "error");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="h-full flex flex-col lg:flex-row overflow-hidden">
      {/* Editor */}
      <div className="w-full lg:w-[460px] shrink-0 overflow-y-auto p-4 sm:p-6 pb-28 lg:pb-8 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/10 bg-white/80 dark:bg-slate-950/60 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-emerald-600" />
              Matching Cover Letter
            </h1>
            <p className="text-xs text-slate-500">
              Inherits your active resume's typography & accent color.
            </p>
          </div>
          <button
            onClick={handleDownloadPdf}
            disabled={isExporting}
            className="px-3.5 py-2 rounded-xl bg-[#1F4E46] dark:bg-[#4D9A89] dark:text-[#111110] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {isExporting ? "Exporting..." : "PDF"}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <input
            className={inputClass}
            placeholder="Company"
            value={coverLetter.company}
            onChange={(e) => updateCoverLetter({ company: e.target.value })}
          />
          <input
            className={inputClass}
            placeholder="Target Role"
            value={roleTitle}
            onChange={(e) => setRoleTitle(e.target.value)}
          />
          <input
            className={inputClass}
            placeholder="Recipient Name"
            value={coverLetter.recipientName}
            onChange={(e) => updateCoverLetter({ recipientName: e.target.value })}
          />
          <input
            className={inputClass}
            placeholder="Date"
            value={coverLetter.date}
            onChange={(e) => updateCoverLetter({ date: e.target.value })}
          />
        </div>

        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 space-y-2">
          <textarea
            rows={3}
            className={inputClass}
            placeholder="Optional: Paste Job Description to tailor the draft..."
            value={jobDesc}
            onChange={(e) => setJobDesc(e.target.value)}
          />
          <button
            onClick={handleGenerateDraft}
            disabled={isGenerating}
            className="w-full py-2 rounded-xl bg-[#1F4E46] hover:bg-[#183F38] dark:bg-[#4D9A89] dark:text-[#111110] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {isGenerating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {hasGeminiKey ? "Draft with Gemini AI" : "Generate Structured Template"}
          </button>
        </div>

        <input
          className={inputClass}
          placeholder="Salutation"
          value={coverLetter.salutation}
          onChange={(e) => updateCoverLetter({ salutation: e.target.value })}
        />

        <textarea
          rows={10}
          className={inputClass}
          placeholder="Write or generate your cover letter paragraphs (separate paragraphs with a blank line)..."
          value={coverLetter.body}
          onChange={(e) => updateCoverLetter({ body: e.target.value })}
        />

        <textarea
          rows={2}
          className={inputClass}
          placeholder="Sign-off"
          value={coverLetter.signOff}
          onChange={(e) => updateCoverLetter({ signOff: e.target.value })}
        />
      </div>

      {/* Live Typst Preview */}
      <div className="flex-1 overflow-auto studio-dot-grid p-4 sm:p-8 pb-28 lg:pb-8 flex justify-center items-start">
        <div className="w-full max-w-[720px] bg-white rounded-lg shadow-xl ring-1 ring-slate-900/10 overflow-hidden">
          {svgMarkup ? (
            <div
              className="typst-svg-page w-full"
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          ) : (
            <div className="aspect-[8.5/11] flex items-center justify-center text-xs text-slate-400">
              Compiling Cover Letter...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
