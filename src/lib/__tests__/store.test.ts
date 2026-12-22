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

  it("replaces an untouched auto-created sample resume when creating from starter pack", async () => {
    const sample = await useAppStore.getState().createResume("Master Resume (Sample)", true);
    const sameTs = 1_700_000_000_000;
    useAppStore.setState({
      resumes: [{ ...sample, isSample: true, isMaster: true, createdAt: sameTs, updatedAt: sameTs }],
      currentResume: { ...sample, isSample: true, isMaster: true, createdAt: sameTs, updatedAt: sameTs },
    });

    const created = await useAppStore.getState().createFromStarterPack(
      "Jordan Starter CV",
      {
        personalInfo: {
          fullName: "Jordan Lee",
          title: "Product Designer",
          email: "jordan@example.com",
          phone: "",
          location: "Remote",
          website: "",
          summary: "Focused designer.",
        },
        experience: [],
        education: [],
        skills: [{ id: "s1", category: "Core Skills", skills: ["Figma"] }],
        projects: [],
        certifications: [],
        awards: [],
        languages: [],
        volunteer: [],
      },
      "ats-pro"
    );

    const state = useAppStore.getState();
    expect(state.resumes).toHaveLength(1);
    expect(state.resumes[0].id).toBe(created.id);
    expect(state.resumes[0].isMaster).toBe(true);
    expect(state.resumes[0].isSample).toBe(false);
    expect(state.resumes[0].template).toBe("ats-pro");
    expect(state.starterPackReviewId).toBe(created.id);

    state.dismissStarterPackReview();
    expect(useAppStore.getState().starterPackReviewId).toBeNull();
  });

  it("preserves edited resumes and promotes starter pack to master", async () => {
    const existing = await useAppStore.getState().createResume("My Edited CV", false);
    const created = await useAppStore.getState().createFromStarterPack(
      "New Starter CV",
      {
        personalInfo: {
          fullName: "Taylor Kim",
          title: "Data Analyst",
          email: "",
          phone: "",
          location: "",
          website: "",
          summary: "Analytical thinker.",
        },
        experience: [],
        education: [],
        skills: [],
        projects: [],
        certifications: [],
        awards: [],
        languages: [],
        volunteer: [],
      },
      "minimalist"
    );

    const state = useAppStore.getState();
    expect(state.resumes).toHaveLength(2);
    expect(state.resumes.find((r) => r.id === existing.id)?.isMaster).toBe(false);
    expect(state.resumes.find((r) => r.id === created.id)?.isMaster).toBe(true);
    expect(state.currentResume?.id).toBe(created.id);
    expect(state.starterPackReviewId).toBe(created.id);
  });
});
