import React, { useState } from "react";
import { Briefcase, ExternalLink, Plus, Trash2 } from "lucide-react";
import { useAppStore } from "../../lib/store";
import { ApplicationStatus } from "../../types";
import { sanitizeUrl } from "../../lib/utils";

const STATUSES: { id: ApplicationStatus; label: string; badge: string }[] = [
  { id: "saved", label: "Saved", badge: "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200" },
  { id: "applied", label: "Applied", badge: "bg-blue-500/15 text-blue-700 dark:text-blue-300" },
  { id: "interview", label: "Interview", badge: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  { id: "offer", label: "Offer", badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  { id: "rejected", label: "Archived", badge: "bg-rose-500/12 text-rose-700 dark:text-rose-300" },
];

export default function ApplicationTrackerView() {
  const {
    applications,
    resumes,
    currentResume,
    addApplication,
    updateApplication,
    deleteApplication,
    addToast,
  } = useAppStore();

  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [url, setUrl] = useState("");
  const [resumeId, setResumeId] = useState(currentResume?.id || resumes[0]?.id || "");
  const [mobileStatusFilter, setMobileStatusFilter] = useState<ApplicationStatus | "all">("all");

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) {
      addToast("Company and Role are required.", "warning");
      return;
    }
    await addApplication({
      company: company.trim(),
      role: role.trim(),
      url: url.trim(),
      status: "saved",
      resumeId: resumeId || currentResume?.id || "",
      jobDescription: "",
      notes: "",
    });
    setCompany("");
    setRole("");
    setUrl("");
    addToast("Application added to local tracker.", "success");
  };

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden">
      <div className="w-full max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 pb-28 lg:pb-10 space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <Briefcase className="w-6 h-6 text-[#1F4E46] dark:text-[#4D9A89]" />
          Local Application Tracker
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Track every application and which tailored resume variant you submitted — stored locally in IndexedDB.
        </p>
      </div>

      {/* Add Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-3xl p-4 border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5"
      >
        <input
          placeholder="Company (e.g. Linear)"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950 text-sm"
        />
        <input
          placeholder="Role (e.g. Staff Frontend)"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950 text-sm"
        />
        <input
          placeholder="Job URL (optional)"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950 text-sm"
        />
        <select
          value={resumeId}
          onChange={(e) => setResumeId(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950 text-sm"
        >
          {resumes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="py-2.5 px-4 rounded-xl bg-[#1F4E46] dark:bg-[#4D9A89] dark:text-[#111110] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Track Role
        </button>
      </form>

      {/* Mobile Filter Pills */}
      <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-1">
        <button
          onClick={() => setMobileStatusFilter("all")}
          className={`px-3 py-1.5 rounded-full text-xs font-bold ${
            mobileStatusFilter === "all"
              ? "bg-slate-900 text-white dark:bg-blue-600"
              : "bg-slate-200/70 dark:bg-white/10 text-slate-700 dark:text-slate-300"
          }`}
        >
          All ({applications.length})
        </button>
        {STATUSES.map((s) => (
          <button
            key={s.id}
            onClick={() => setMobileStatusFilter(s.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${
              mobileStatusFilter === s.id
                ? "bg-slate-900 text-white dark:bg-blue-600"
                : "bg-slate-200/70 dark:bg-white/10 text-slate-700 dark:text-slate-300"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Kanban Board (Desktop) / List (Mobile) */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3.5">
        {STATUSES.filter(
          (col) => mobileStatusFilter === "all" || mobileStatusFilter === col.id
        ).map((col) => {
          const items = applications.filter((a) => a.status === col.id);
          return (
            <div
              key={col.id}
              className="rounded-2xl p-3 border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-slate-900/40 space-y-2.5 min-h-[160px]"
            >
              <div className="flex items-center justify-between px-1">
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${col.badge}`}>
                  {col.label}
                </span>
                <span className="text-xs font-bold text-slate-400">{items.length}</span>
              </div>

              {items.map((app) => {
                const safeHref = sanitizeUrl(app.url);
                const linkedResume = resumes.find((r) => r.id === app.resumeId);
                return (
                  <div
                    key={app.id}
                    className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 space-y-2 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-1">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {app.role}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{app.company}</div>
                      </div>
                      <button
                        onClick={() => deleteApplication(app.id)}
                        aria-label="Delete application"
                        className="p-1 text-slate-400 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {linkedResume && (
                      <div className="text-[10px] font-medium text-blue-600 dark:text-blue-400 truncate">
                        CV: {linkedResume.name}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-1 pt-1">
                      <select
                        value={app.status}
                        onChange={(e) =>
                          updateApplication(app.id, {
                            status: e.target.value as ApplicationStatus,
                          })
                        }
                        className="text-[11px] font-semibold px-2 py-1 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950"
                      >
                        {STATUSES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>

                      {safeHref && (
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1 text-slate-400 hover:text-blue-600"
                          title="Open Job Link"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      </div>
    </div>
  );
}
