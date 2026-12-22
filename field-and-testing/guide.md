# NIOS PWA — Field, QA & Deployment Guide

## 1. Patashala A → B → C → D Role Walkthroughs

The application enforces strict row-level security (RLS) across four hierarchical roles:

1. **Category A — Monitoring Center (`MonitorDashboard`)**
   - Oversees one or more accredited institutes (B), views regional `RollupSummary` (attendance %, topic completion %, weak-topic counts, note coverage), monitors `[!] at-risk` learners (`< 75%` attendance), browses published `NotesLibrary` entries (read-only), and inspects immutable `AuditDiffTable` snapshots (`old_data`, `new_data`, field-level `[+]`/`[-]`/`[~]` diffs).
2. **Category B — Institute Admin (`AdminDashboard`)**
   - Manages study center enrollment readiness (`EnrollmentCard` roster), schedules shared `teaching_sessions` (`SessionEditorModal`), opens multi-session daily `AttendanceDrawer` matrices, publishes/edits targeted `study_notes` (`NoteComposerModal`), and reviews center audit diffs.
3. **Category C — Teacher / Mentor (`TeacherDashboard`)**
   - Runs daily PCP sessions (supports multiple sessions on the same date), marks attendance in `AttendanceDrawer`, links covered `syllabus_topics`, composes subject/topic/student-targeted notes in `NoteComposerModal`, and tracks pending offline mutations (`client_mutation_id`).
4. **Category D — Student / Learner (`StudentDashboard`)**
   - Views personal `EnrollmentCard` and `RollupSummary`, reads published notes targeted to their institute, stream, or individual `student_id` in `NotesLibrary` (read-only), downloads/verifies binary resources for airplane-mode study via `notesCache.js`, and opens cached content inside `OfflineNoteViewer`.

---

## 2. Prototype Mode vs. Production Mode

| Setting | Prototype (Preview) | Production (Live) |
| --- | --- | --- |
| `DEMO_MODE` (server) | `true` | `false` |
| `VITE_DEMO_MODE` (client) | `true` | `false` |
| Auth UX | Role switcher (`A / B / C / D`) via `POST /api/auth { action: "demo_login" }` | Email + password login (`scrypt` + `timingSafeEqual`) |
| Demo Login API | Allowed (`200`, `HttpOnly; SameSite=Lax` cookie) | Blocked (`403 Demo mode is disabled`) |
| Session Cookie | Signed with `AUTH_SECRET` (`HttpOnly`, `SameSite=Lax`, `Secure` on HTTPS) | Signed with `AUTH_SECRET` (required in production) |

> Never enable `DEMO_MODE=true` or `VITE_DEMO_MODE=true` on the Production environment.

---

## 3. Field & Security QA Checklist

### A. RLS Isolation (`A → B → C → D`)
- [ ] Verify unauthenticated requests to `/api/students` and `/api/sync` return `401`.
- [ ] Verify `student` role receives `403` on `POST /api/students` and `POST /api/sync`.
- [ ] Verify `applyRlsContext` sets `app.actor_role`, `app.actor_id`, `app.current_user_id`, `app.monitoring_center_id`, `app.institute_id`, `app.teacher_id`, and `app.student_id` inside `withUnpooledTransaction`, defaulting missing roles to `'anonymous'`.
- [ ] Confirm a learner (`student_id = 1`) cannot read notes targeted exclusively to `student_id = 2` or another institute.
- [ ] Confirm `DEMO_MODE=false` returns `403` for `{ action: "demo_login" }`.

### B. Duplicate Daily Sessions & Attendance Matrix
- [ ] Create two `teaching_sessions` on the same `session_date` (e.g. `10:00` Algebra and `14:00` Science Practical).
- [ ] Open `AttendanceDrawer`, switch between both session pills for that date, mark different attendance statuses per slot, and confirm saving preserves each session's matrix independently.
- [ ] Re-submit the same `client_mutation_id` through `/api/sync` and confirm `upsert_teaching_session` / `mark_session_attendance` stay idempotent (no duplicate rows).

### C. `sha256_checksum` Mismatch Handling
- [ ] Supply a note with an intentionally incorrect 64-character hex `sha256_checksum`.
- [ ] Trigger **Download** in `NotesLibrary`.
- [ ] Verify `downloadAndVerifyNote` rejects with a `SHA-256 checksum mismatch` error, marks the note `offline_status: 'error'`, and does **not** persist the corrupt blob in Cache Storage `nios-note-blobs-v1`.

### D. Airplane-Mode Note Reading & PWA Resilience
- [ ] Cache a `text` note via `syncNotesMetadata` and a binary/file note via `downloadAndVerifyNote`.
- [ ] Switch browser DevTools Network to **Offline** (or enable airplane mode).
- [ ] Confirm `/__offline-notes/<note_id>/<sha256>` is excluded from Workbox SPA fallback and reads directly from `nios-note-blobs-v1`.
- [ ] Open a cached `text` note (`body_text` renders immediately), a cached blob note (preview renders offline), and an external `link` note (flags `[!] External link — requires an active network connection`).
- [ ] Verify `/offline.html` renders the monochrome Flow OS Bento fallback card cleanly.

### E. `URL.revokeObjectURL` Cleanup
- [ ] Open a cached blob note in `OfflineNoteViewer` and confirm a `blob:` URL is created for preview/download.
- [ ] Close the modal or unmount `OfflineNoteViewer` and verify `URL.revokeObjectURL(createdObjectUrl)` runs in the `useEffect` cleanup so object URLs do not leak memory across repeated opens.

### F. Monochrome Flow OS Bento & Service Worker Update
- [ ] Confirm `theme-color` is `#09090b`, zero hue accents exist in `src/` or `index.html`, and all statuses use monochrome contrast, borders, dashes, and `aria-label` tokens.
- [ ] Confirm `npm run assemble && npm run build` emits `dist/sw.js` and `dist/manifest.webmanifest` cleanly.
- [ ] Trigger a build update and confirm `nios:sw-update` displays the **Update Available — Reload** notification banner.

---

## 4. Vercel + Neon Deployment Steps

### Step 1: Link Neon & Vercel in the Same Region
1. Create a Neon Postgres project in the **same cloud region** as your Vercel Serverless Functions (e.g., `aws-ap-south-1` / Mumbai `bom1`, or `aws-us-east-1` / `iad1`).
2. Copy both Neon connection strings:
   - Pooled connection string → `DATABASE_URL`
   - Direct/unpooled connection string → `DATABASE_URL_UNPOOLED`
3. Link the local repository to Vercel:
   ```bash
   npx vercel link
   ```

### Step 2: Configure Environment Variables & Pull Locally
Set variables in Vercel Dashboard (`Project → Settings → Environment Variables`) or via CLI:

```bash
# Shared database + signing secret (generate a 32-byte random hex string for AUTH_SECRET)
npx vercel env add DATABASE_URL
npx vercel env add DATABASE_URL_UNPOOLED
npx vercel env add AUTH_SECRET

# Preview / Prototype environment (enables A/B/C/D role switcher)
npx vercel env add DEMO_MODE preview          # value: true
npx vercel env add VITE_DEMO_MODE preview     # value: true

# Production environment (enforces real email + password sign-in)
npx vercel env add DEMO_MODE production       # value: false
npx vercel env add VITE_DEMO_MODE production  # value: false

# Pull into local .env.local for migrations/testing
npx vercel env pull .env.local
```

### Step 3: Apply `db/schema.sql` and `db/seed.sql` Against Neon
Run `npm run assemble` first so `db/schema.sql` and `db/seed.sql` exist in the build root, then apply using `psql` against **`DATABASE_URL_UNPOOLED`**:

```bash
npm run assemble
psql "$DATABASE_URL_UNPOOLED" -v ON_ERROR_STOP=1 -f db/schema.sql
psql "$DATABASE_URL_UNPOOLED" -v ON_ERROR_STOP=1 -f db/seed.sql
```

*(PowerShell alternative:)*
```powershell
npm run assemble
psql $env:DATABASE_URL_UNPOOLED -v ON_ERROR_STOP=1 -f db/schema.sql
psql $env:DATABASE_URL_UNPOOLED -v ON_ERROR_STOP=1 -f db/seed.sql
```

### Step 4: Deploy Preview (Prototype) & Production (Real Login)
```bash
# 1. Deploy Preview build (uses DEMO_MODE=true / VITE_DEMO_MODE=true)
npx vercel

# 2. Deploy Production build (uses DEMO_MODE=false / VITE_DEMO_MODE=false)
npx vercel --prod
```
