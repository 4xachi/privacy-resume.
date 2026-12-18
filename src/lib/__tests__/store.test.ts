import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../db", () => ({
  getAllResumes: vi.fn(async () => []),
  getResume: vi.fn(async () => null),
  saveResume: vi.fn(async () => {}),
  deleteResume: vi.fn(async () => {}),
  getAllApplications: vi.fn(async () => []),
  saveApplication: vi.fn(async () => {}),
  deleteApplication: vi.fn(async () => {}),
  getSettings: vi.fn(async () => null),
  saveSettings: vi.fn(async () => {}),
  clearAllLocalData: vi.fn(async () => {}),
}));

import { useAppStore } from "../store";

describe("useAppStore", () => {
  beforeEach(async () => {
    useAppStore.setState({
      resumes: [],
      currentResume: null,
      applications: [],
      past: [],
      future: [],
    });
  });

  it("renames the targeted resume without mutating the active resume", async () => {
    const r1 = await useAppStore.getState().createResume("Master CV", true);
    const r2 = await useAppStore.getState().createResume("Frontend CV", false);

    // r2 is currently active; rename r1 specifically
    await useAppStore.getState().renameResume(r1.id, "Master CV v2");

    const state = useAppStore.getState();
    expect(state.resumes.find((r) => r.id === r1.id)?.name).toBe("Master CV v2");
    expect(state.resumes.find((r) => r.id === r2.id)?.name).toBe("Frontend CV");
    expect(state.currentResume?.id).toBe(r2.id);
    expect(state.currentResume?.name).toBe("Frontend CV");
  });

  it("supports undo and redo on resume edits", async () => {
    await useAppStore.getState().createResume("Test CV", false);
    useAppStore.getState().updateResumeData((prev) => ({
      ...prev,
      personalInfo: { ...prev.personalInfo, fullName: "Ada Lovelace" },
    }));
    expect(useAppStore.getState().currentResume?.resumeData.personalInfo.fullName).toBe(
      "Ada Lovelace"
    );

    useAppStore.getState().undo();
    expect(useAppStore.getState().currentResume?.resumeData.personalInfo.fullName).toBe("");

    useAppStore.getState().redo();
    expect(useAppStore.getState().currentResume?.resumeData.personalInfo.fullName).toBe(
      "Ada Lovelace"
    );
  });

  it("duplicates a resume as a tailored variant", async () => {
    const master = await useAppStore.getState().createResume("Master", true);
    const variant = await useAppStore
      .getState()
      .duplicateAsVariant(master.id, "Stripe Backend", "Staff Engineer");

    expect(variant).not.toBeNull();
    expect(variant?.parentId).toBe(master.id);
    expect(variant?.isMaster).toBe(false);
    expect(variant?.targetRole).toBe("Staff Engineer");
    expect(useAppStore.getState().currentResume?.id).toBe(variant?.id);
  });
});
