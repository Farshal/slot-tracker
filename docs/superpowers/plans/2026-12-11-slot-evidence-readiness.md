# Slot Evidence and Readiness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow usage records to be saved before proof is available, make pending proof actionable and auditable, and surface verifiable operational readiness checks.

**Architecture:** Keep usage mutations as the source of truth and derive pending proof from missing URL and image. Add a narrowly scoped authenticated endpoint to attach proof later, record who attached it and when, and expose pending items in the overview. Add a readiness panel to the Database page using authenticated account and backup status plus the browser's current protocol; external backup remains explicitly manual.

**Tech Stack:** Existing Node.js/Express server, JSON store, React/TypeScript/Vite UI, Node built-in test runner; no new dependencies.

**Spec:** This approved design is recorded in the implementation request: usage can be saved as “menunggu bukti”, later completed with a link or image while preserving attribution; operational panel reports seed-password state, HTTPS and local backup availability, and never claims to verify off-machine backups.

## Global Constraints

- Evidence is complete when the record has an HTTP(S) link OR an uploaded image.
- Keep the original usage author and timestamp; separately record the evidence updater and update time.
- Do not expose the seed password or claim external backup status is verifiable.
- Preserve existing work in the main checkout; implement only in the isolated worktree.
- Add no dependencies; all new behavior must be tested before implementation.

## Review Focus

- A URL alone or image alone must mark a usage record complete; absent both remains pending.
- Attaching evidence must reject invalid links, nonexistent image files, missing records, and non-usage mutations.
- Adding evidence must preserve original attribution and record updater/time.
- Archived contracts and deleted item records must not appear as actionable pending proof.
- HTTPS display reflects the browser URL; external backup is clearly not verified by the application.

---

### Task 1: Pending evidence read model

**Files:**
- Modify: `server/db.js`
- Modify: `src/lib/types.ts`
- Modify: `src/pages/Dashboard.tsx`
- Test: `test/evidence.test.js`
- Modify: `package.json` (test script)

**Interfaces:**
- Produces `pendingEvidence` in `buildOverview()` with mutation ID, contract ID, media/theme/item labels, title, quantity, date, and original author.

- [x] Write Node test for `buildOverview()` showing a usage without URL/image is pending, a URL-only or image-only usage is complete, and archived contracts are excluded.
- [x] Run the test and confirm it fails because `pendingEvidence` is not returned.
- [x] Add minimal fixture support or a pure read-model helper that tests can exercise without touching production data files.
- [x] Implement pending-evidence derivation and add its TypeScript type.
- [x] Render an actionable Dashboard panel linking each row to the relevant contract, including an empty state and count.
- [x] Run the focused test and TypeScript build.

### Task 2: Attach proof to existing usage

**Files:**
- Modify: `server/index.js`
- Modify: `server/db.js` (only if a helper is needed)
- Modify: `src/lib/api.ts`
- Modify: `src/lib/types.ts`
- Modify: `src/pages/KontrakDetail.tsx`
- Test: `test/evidence.test.js`

**Interfaces:**
- Add authenticated `PATCH /api/mutasi/:id/bukti`, accepting optional `link` and `bukti`, requiring at least one valid proof value and validating uploaded image existence.
- Extend mutation rows with `buktiDilengkapiOleh` and `buktiDilengkapiPada`; keep `oleh` and `pada` unchanged.
- Add `api.lengkapiBukti(id, {link?, bukti?})`.

- [x] Write tests for successful evidence attachment and validation of missing mutation, non-usage type, invalid URL, and nonexistent image; assert initial attribution remains unchanged.
- [x] Run tests and confirm they fail because the endpoint/helper does not exist.
- [x] Implement the endpoint, audit metadata, and API helper.
- [x] Add a “Lengkapi bukti” dialog/action on pending usage rows in contract history; support URL and image using existing upload flow, and refresh after success.
- [x] Show “Menunggu bukti” when no proof exists and “Bukti dilengkapi oleh …” after later attachment.
- [x] Run focused tests and TypeScript build.

### Task 3: Operational readiness panel and docs

**Files:**
- Modify: `src/pages/Induk.tsx`
- Modify: `src/lib/api.ts`
- Modify: `src/lib/types.ts`
- Modify: `README.md`
- Test: `test/readiness.test.js`

**Interfaces:**
- Add authenticated readiness API returning whether any seeded-password account remains; do not include password values.
- Read local backup readiness from existing `api.backups()` response.
- Derive HTTPS status from `window.location.protocol`; show off-machine backup as “Perlu konfirmasi manual”.

- [x] Write test for readiness projection proving only boolean seed-password status is exposed and local backup presence derives from valid backups.
- [x] Run the test and confirm it fails because the readiness API is missing.
- [x] Implement authenticated readiness API and display the checks in the Database page.
- [x] Correct README to explain the cookie is marked secure when HTTPS is detected, and retain guidance for changing seeded passwords and copying backups off-machine.
- [x] Run focused tests and TypeScript build.

### Task 4: Full verification and handoff

**Files:**
- Verify: all files above

- [x] Run all Node tests and `npm run build`.
- [x] Review diff for regressions, security-sensitive claims, and unrelated changes.
- [x] Report the worktree branch and any remaining manual deployment checks; do not merge or remove the worktree without user instruction.
