# Privacy CV v2 — Architectural Design Spec

**Date:** 2026-12-18  
**Goal:** A zero-server, 100% client-side, privacy-first Resume & Career Studio with 1-click direct ATS-vector PDF export (Typst WASM), Apple Liquid Glass adaptive Light/Dark UI tailored for PC and Mobile, and an end-to-end career workflow.

## 1. Core Architecture & Privacy Boundary
- **100% Client-Side Static PWA:** No intermediary backend (`server.ts` removed). All resumes, cover letters, snapshots, and job applications live exclusively in local IndexedDB (`resumeforge_local_db` v2).
- **BYOK AI + Offline Engine:** Users bring their own Gemini API key (called directly from the browser via `@google/genai`), paired with a zero-API-key offline ATS & Job Description Keyword Heatmap engine.
- **Single Source of Truth PDF/Preview Pipeline:** Resume & cover letter data + `DesignConfig` compile to Typst markup in a dedicated Web Worker (`typst.worker.ts`) using `@myriaddreamin/typst.ts`. Live preview (SVG), 1-click PDF download (vector Blob), and 3x PNG export all derive from the same Typst compilation—eliminating preview-to-PDF layout drift and OS print dialogs.

## 2. Data Model Extensions (`src/types.ts`)
Existing IndexedDB `Resume` records hydrate via `normalizeResume()` with safe defaults:
- `DesignConfig`: `paperSize` (`"a4" | "letter"`), `fontPairing` (`"modern" | "editorial" | "classic" | "mono"`), `accentColor`, `density` (`"compact" | "balanced" | "spacious"`), `showDeclaration`, `declarationText`.
- `CoverLetterData`: recipient, company, date, salutation, body, signOff.
- `ResumeSnapshot`: named point-in-time snapshots of `resumeData`, `template`, and `design`.
- `JobApplication`: local tracker record (`saved | applied | interview | offer | rejected`) linked to `resumeId`, optional `snapshotId`, `jobDescription`, `matchScore`, and `notes`.
- `Resume`: optional `isMaster`, `parentId`, `targetRole`, `design`, `coverLetter`, `snapshots`.

## 3. Security & Reliability Fixes
- **XSS Prevention:** `sanitizeUrl()` enforces `https:`, `http:`, `mailto:`, `tel:` on all rendered links (`javascript:`/`data:` rejected).
- **Typst Injection Immunity:** User data is passed via `#let data = json.decode("...")` so `#`, `$`, `@`, `_`, `<`, `*`, `[` in user content can never break Typst syntax.
- **Autosave & Store Integrity:** `flushAutosave()` executes on `selectResume`, `deleteResume`, `clearAllData`, exports, `beforeunload`, and `visibilitychange`. `renameResume(id, name)` targets the exact ID. `validateApiKey(key)` tests the supplied key rather than the cached key.
- **Undo/Redo:** 40-step in-memory history (`past`/`future`) per active resume with `Ctrl/Cmd+Z` & `Ctrl/Cmd+Shift+Z`.

## 4. Visual System ("Swiss Paper & Apple Liquid Glass")
- **Adaptive Light & Dark Themes:** Swiss Alabaster (`#F4F6FA`) + Obsidian Graphite (`#0B0F17`), Plus Jakarta Sans UI typography, accessible focus rings and scrollbars.
- **3-Tier Liquid Glass:** Applied strictly to floating chrome (desktop rail, mobile bottom nav, floating zoom/export pills, bottom sheets) — Chromium SVG `<feDisplacementMap>` edge refraction + `backdrop-filter: blur(16px) saturate(180%)` + `prefers-reduced-transparency` solid fallback.
- **Responsive PC & Mobile Studios:** Desktop slim floating rail + collapsible editor + dotted-mat paper stage; Mobile thumb-zone bottom bar (`safe-area-inset-bottom`, `44px+` touch targets), horizontal section chips, swipeable bottom sheets, and pinch-to-zoom real A4/Letter preview.

## 5. Acceptance Criteria
1. `npm test` (Vitest unit tests for utils, offline ATS engine, Typst template encoding, and store) passes 100%.
2. `npx tsc --noEmit` and `npm run build` succeed with 0 errors and `.wasm` assets emitted.
3. Live browser verification (1440×900 desktop & 375×812 mobile) confirms: zero console errors, all 8 templates + Light/Dark toggle render cleanly, 1-click PDF download produces a valid `%PDF-` file with zero print dialog, mobile has zero horizontal overflow, and offline JD heatmap, Cover Letter PDF, and Application Tracker all work end-to-end.
