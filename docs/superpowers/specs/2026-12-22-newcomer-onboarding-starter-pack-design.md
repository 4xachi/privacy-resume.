# Newcomer Onboarding Guide & Keyless Open-Source Starter Pack Q&A — Design Spec

**Date:** 2026-12-22
**Status:** Approved for implementation

## Problem
First-time visitors entering `privacy-cv` land directly on the Dashboard with an auto-created sample resume (`Master Resume (Sample)` / Alex Rivera) and actions (`New Blank`, `Try Sample`, `Import PDF/DOCX`), but no quick guide explaining how the workspace works and no low-friction way to overcome blank-page paralysis.

## Goals & Decisions
1. **Non-blocking Welcome Card** on the Dashboard (dismissible, persisted in `localStorage` key `privacy_cv_onboarding_dismissed`) giving newcomers 3 clear paths: **Build Starter Pack (2 min)**, **Import PDF/DOCX**, and **Take a 30-sec Tour**.
2. **Opt-in 4-step Interactive Website Guide** using native `popover="manual"` + CSS Anchor Positioning (with `@supports` fallback to a fixed bottom-centered card) per Modern Web Guidance. Never auto-opens or hijacks focus on page load; always reachable via a `? Guide` button in `DesktopRail` and `MobileNav`.
3. **5-step Starter Pack Q&A Wizard** using a native `<dialog>` (`showModal()`):
   - Step 1: Full name, target job title (with quick-pick role chips), experience level (`student`, `early`, `mid`, `senior`, `switcher`).
   - Step 2: 1–2 Experience or Project items in plain English (work/project toggle, title, organization/project, casual description).
   - Step 3: Education (skippable).
   - Step 4: Role-suggested skill chips + custom skill input.
   - Step 5: Optional contact details, starter template picker (`modern`, `ats-pro`, `minimalist`, `creative`), remaining daily free AI quota indicator, and 1-line privacy notice.
4. **Zero-API-Key Free Open-Source LLM Proxy + Dual Rate Limiting + Local Fallback**:
   - Serverless Web Fetch handler at `api/starter-pack.ts` (`POST /api/starter-pack`) with zero required API keys, calling a public Ollama-compatible open-source endpoint (`STARTER_LLM_URL`, default `https://mlvoca.com/api/generate`) with `STARTER_LLM_MODEL` (default `deepseek-r1:1.5b`, secondary fallback `tinyllama`).
   - Never logs or persists user input.
   - Dual rate limiting:
     - **Server-side per-IP sliding window:** 5 requests / hour / IP (in-memory, prunes expired entries when map > 500 keys; returns `429` with `Retry-After`).
     - **Client-side per-device rolling quota:** 3 AI generations / 24h stored in `localStorage` (`privacy_cv_starter_ai_quota`).
   - **Deterministic local fallback (`buildStarterPackLocally`)**: instant, offline, zero-cost builder converting casual inputs into a level-appropriate summary and action-verb bullet points whenever offline, quota-exhausted, rate-limited, timed out, or running locally without serverless functions.
5. **Clean Sample Replacement & Studio Handoff**:
   - `createFromStarterPack(name, data, template)` replaces the untouched auto-created sample (`resumes.length === 1 && isSample && createdAt === updatedAt`) or promotes the new draft to `isMaster: true` alongside existing resumes.
   - Opens Studio with a compact, dismissible **Starter Pack ready — review & edit** checklist banner (`starterPackReviewId`).

## Architecture & Files
- `api/starter-pack.ts` — Web Fetch `POST` handler, payload validation, IP sliding-window limiter, `<think>`/fence stripping, upstream keyless open-source LLM call + model fallback, safe deterministic merge into `ResumeData`.
- `vercel.json` — Excludes `/api/` from the SPA rewrite rule (`"/((?!api/).*)"`).
- `src/lib/starterPack.ts` — Types, `STARTER_ROLE_PRESETS`, per-device quota helpers, `buildStarterPackLocally`, and `generateStarterPack` orchestrator.
- `src/lib/store.ts` — Adds `starterPackReviewId`, `dismissStarterPackReview`, and `createFromStarterPack`.
- `src/components/onboarding/`
  - `WelcomeStarterCard.tsx`
  - `StarterPackWizard.tsx` (lazy-loaded)
  - `AppGuideTour.tsx` (lazy-loaded)
  - `StarterPackReviewBanner.tsx`
- `src/components/layout/DesktopRail.tsx` & `MobileNav.tsx` — `? Guide` trigger and tour anchor hooks.
- `src/components/dashboard/DashboardView.tsx` — Renders `WelcomeStarterCard` and header `Starter Q&A` button.
- `src/App.tsx` — Wires wizard/tour state, lazy loading, and Studio review banner.
- `src/index.css` — Anchor positioning (`@supports (position-area: block-end)`) + fallback styles and `<dialog>` backdrop rules.

## Trade-offs & Mitigations
- In-memory IP rate limiting resets on serverless cold starts; combined with client-side 3/day quota and strict payload size caps (2,000 chars), this is adequate for MVP without adding Redis/KV.
- Public keyless LLM endpoints can have latency or availability swings; mitigated by a 7.5s server / 9s client timeout and seamless fallback to `buildStarterPackLocally`.

## Verification Plan
- Unit tests via `vitest run`:
  - `src/lib/__tests__/starterPack.test.ts` (local builder, device quota, AI success + fallback paths)
  - `api/__tests__/starterPackApi.test.ts` (JSON extraction stripping `<think>`/fences, payload validation, IP rate limiter)
  - `src/lib/__tests__/store.test.ts` (`createFromStarterPack` replacing untouched sample vs preserving edited resumes, `dismissStarterPackReview`)
- `npm run lint` (`tsc --noEmit`)
- `npm run build` (`vite build`)
