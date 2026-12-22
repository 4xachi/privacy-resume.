import React, { useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  Loader2,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useAppStore } from "../../lib/store";
import { validateApiKey } from "../../lib/gemini";

export default function PrivacySettingsView() {
  const {
    resumes,
    applications,
    settings,
    updateAISettings,
    clearAllData,
    loadInitialData,
    addToast,
  } = useAppStore();

  const [apiKeyInput, setApiKeyInput] = useState(settings.geminiApiKey || "");
  const [model, setModel] = useState(settings.preferredModel || "gemini-2.5-flash");
  const [showKey, setShowKey] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const handleSaveAndValidate = async () => {
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      await updateAISettings("", model);
      addToast("Cleared Gemini API key. Offline mode active.", "info");
      return;
    }

    setIsValidating(true);
    try {
      const result = await validateApiKey(trimmed);
      if (result.valid) {
        await updateAISettings(trimmed, model);
        addToast("Gemini API key verified and saved locally!", "success");
      } else {
        addToast(result.error || "API key validation failed.", "error");
      }
    } finally {
      setIsValidating(false);
    }
  };

  const handleWipeAll = async () => {
    await clearAllData();
    await loadInitialData();
    setConfirmWipe(false);
    addToast("All local IndexedDB & localStorage data wiped.", "info");
  };

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden">
      <div className="w-full max-w-4xl mx-auto p-4 sm:p-6 lg:p-8 pb-28 lg:pb-10 space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-emerald-600" />
          Privacy & BYOK AI Settings
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Zero intermediary servers. Your resumes, PDFs, and API keys stay strictly on your device.
        </p>
      </div>

      {/* Zero-Server Architecture Guarantees */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="p-4 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-emerald-950/20 space-y-1">
          <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" /> Local Typst WASM
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            PDFs compile inside your browser Web Worker. Zero server rendering.
          </p>
        </div>

        <div className="p-4 rounded-2xl border border-blue-200/80 dark:border-blue-900/50 bg-blue-50/60 dark:bg-blue-950/20 space-y-1">
          <div className="text-xs font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
            <HardDrive className="w-4 h-4" /> IndexedDB Vault
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {resumes.length} resume(s) & {applications.length} tracked application(s) stored locally.
          </p>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 space-y-1">
          <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            <KeyRound className="w-4 h-4 text-amber-500" /> Direct BYOK
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Optional AI features call Google Gemini directly from your browser.
          </p>
        </div>
      </div>

      {/* BYOK Gemini Key Form */}
      <div className="rounded-3xl p-5 border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/80 space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Gemini API Key (Optional)
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Offline ATS scoring, JD keyword gap heatmaps, PDF/DOCX/PNG export, and the Application Tracker all work with zero API key. Add a Gemini key only if you want AI bullet rewriting, JD auto-tailoring, or AI cover letters.
        </p>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <input
              type={showKey ? "text" : "password"}
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="AIza..."
              className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950 text-sm"
            />
            <button
              type="button"
              onClick={() => setShowKey((s) => !s)}
              aria-label={showKey ? "Hide API key" : "Show API key"}
              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950 text-sm font-medium"
          >
            <option value="gemini-2.5-flash">gemini-2.5-flash (Recommended)</option>
            <option value="gemini-2.0-flash">gemini-2.0-flash</option>
          </select>

          <button
            onClick={handleSaveAndValidate}
            disabled={isValidating}
            className="px-4 py-2.5 rounded-xl bg-[#1F4E46] dark:bg-[#4D9A89] dark:text-[#111110] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isValidating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {isValidating ? "Validating..." : "Verify & Save"}
          </button>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="rounded-3xl p-5 border border-red-200/80 dark:border-red-900/40 bg-red-50/40 dark:bg-red-950/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold text-red-700 dark:text-red-300">
            Clear All Local Data
          </div>
          <div className="text-xs text-red-600/80 dark:text-red-400/80">
            Permanently erases all resumes, applications, snapshots, and API keys from this browser.
          </div>
        </div>
        {confirmWipe ? (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setConfirmWipe(false)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleWipeAll}
              className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
            >
              Confirm Wipe
            </button>
          </div>
        ) : (
          <button
            onClick={() => setConfirmWipe(true)}
            className="px-4 py-2 rounded-xl border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Wipe Local Data
          </button>
        )}
      </div>
      </div>
    </div>
  );
}
