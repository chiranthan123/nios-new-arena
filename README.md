<div align="center">

  <img src="public/icon.svg" alt="LiteraTrack Logo" width="84" height="84" />

  <h1>LiteraTrack</h1>

  <p>
    <strong>Minimalist, Offline-Capable Educational Management, Attendance Tracking &amp; File Sharing Portal</strong>
  </p>

  <p>
    <a href="https://github.com/chiranthan123/nios-new-arena/stargazers">
      <img src="https://img.shields.io/github/stars/chiranthan123/nios-new-arena?style=for-the-badge&color=7c3aed" alt="GitHub Stars" />
    </a>
    <a href="https://github.com/chiranthan123/nios-new-arena/network/members">
      <img src="https://img.shields.io/github/forks/chiranthan123/nios-new-arena?style=for-the-badge&color=4f46e5" alt="GitHub Forks" />
    </a>
    <a href="https://github.com/chiranthan123/nios-new-arena/blob/main/LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-10b981?style=for-the-badge" alt="MIT License" />
    </a>
    <img src="https://img.shields.io/badge/Next.js-16-0f172a?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js 16" />
    <img src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20Storage-3ecf8e?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
    <img src="https://img.shields.io/badge/PWA-Offline%20Ready-7c3aed?style=for-the-badge&logo=pwa&logoColor=white" alt="PWA Ready" />
  </p>

  <p>
    <a href="#features">Features</a> &bull;
    <a href="#screenshots">Screenshots</a> &bull;
    <a href="#architecture">Architecture</a> &bull;
    <a href="#getting-started">Getting Started</a> &bull;
    <a href="#deployment">Deploy on Vercel</a> &bull;
    <a href="feature-guide/LiteraTrack_Feature_Guide_A4.pdf">A4 PDF Manual</a> &bull;
    <a href="#contributors">Contributors</a>
  </p>

</div>

---

## Overview

**LiteraTrack** is a responsive, full-stack academic management portal built with **Next.js 16**, **React 19**, **Tailwind CSS v4**, and **Supabase**. It streamlines student admissions, teacher class scheduling, automated attendance calculation, immutable audit trails, subject-targeted file sharing, and offline-ready PWA installation across **laptops, tablets, and mobile phones**.

---

## Features

| Area | Capabilities |
| :--- | :--- |
| **Authentication & Activation** | Minimalist `/login` UI with **First-Time Account Activation** using `Student/Teacher ID` + `Registered Email or Phone` + password setup via Supabase RPC (`verify_enrollment`). |
| **Admin Portal** | Real-time KPI dashboard (students, teachers, conducted classes, attendance rate), student admission & course allocation, teacher management, global attendance & audit trail, demo data controls, and database diagnostics. |
| **Teacher Portal** | Class scheduling with auto-calculated duration & overlap warnings, automatic eligible-student roster filtering, one-click roll call with late-minute tracking, multi-view attendance hub, and **audited corrections**. |
| **Student Portal** | Read-only personal dashboard, official attendance formula `(Present + Late) ÷ Conducted Classes × 100`, 75% exam eligibility indicator, subject-wise breakdown, and session-level log. |
| **Subject-Targeted File Sharing** | Teachers upload **any file type** (PDF, DOCX, PPTX, XLSX, ZIP, images, audio, video, code) to Supabase Storage (`study-notes`), select recipients via **course & subject checkboxes** with live student reach counts. Students only see files for their enrolled course and subjects. |
| **In-App Preview & Download Tracking** | Preview images, PDFs, audio, video, and text/code directly inside the app. Tracks **`Downloaded`** vs **`Needs Download`** status per file with timestamps. |
| **Offline PWA & Install Button** | Service worker caching (`public/sw.js`), Web App Manifest, offline indicator badge, `localStorage` fallback with Supabase circuit breaker, and one-click **`Install App`** button for **Windows & Android**. |
| **Centralized Dev Controls** | All prototype/demo role-switching controls live inside a single discreet floating **Demo Controls** toolbar — disable before launch with `NEXT_PUBLIC_SHOW_DEV_TOOLS="false"`. |

---

## Screenshots

<p align="center">
  <strong>Admin Dashboard &amp; Live KPIs</strong><br />
  <img src="feature-guide/screenshots/f2_step1_admin_dashboard.png" alt="Admin Dashboard" width="90%" />
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Minimalist Login</strong><br />
      <img src="feature-guide/screenshots/f1_step1_login_base.png" alt="Login Page" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>ID-Verified Account Activation</strong><br />
      <img src="feature-guide/screenshots/f1_step3_activate_account.png" alt="Activate Account" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <strong>Teacher Attendance Logging (Auto-Roster)</strong><br />
      <img src="feature-guide/screenshots/f4_step3_teacher_log_attendance.png" alt="Teacher Attendance Logging" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Immutable Audit Trail &amp; Corrections</strong><br />
      <img src="feature-guide/screenshots/f5_step3_audit_trail_view.png" alt="Audit Trail" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <strong>Student Portal &amp; Course Enrollment</strong><br />
      <img src="feature-guide/screenshots/f3_step3_enroll_student_form.png" alt="Student Enrollment Form" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Attendance Formula &amp; Subject Breakdown</strong><br />
      <img src="feature-guide/screenshots/f6_step3_student_attendance_calc.png" alt="Student Attendance Calculations" width="100%" />
    </td>
  </tr>
</table>

> Looking for the full step-by-step printable guide? Open the [**12-Page A4 PDF Feature Manual**](feature-guide/LiteraTrack_Feature_Guide_A4.pdf) or the [**HTML Version**](feature-guide/LiteraTrack_Feature_Guide_A4.html).

---

## Architecture

```mermaid
flowchart LR
    U["Users (Admin / Teacher / Student)"] --> PWA["Next.js 16 App + PWA Shell"]
    PWA --> SW["Service Worker (Offline Cache)"]
    PWA --> PROXY["Role Proxy / Middleware (src/proxy.ts)"]
    PROXY --> DS["DataService (Timeout + Circuit Breaker)"]
    DS -->|Online| SB[("Supabase Postgres + Auth + RLS")]
    DS -->|Files (Any Type)| ST["Supabase Storage (study-notes)"]
    DS -->|Offline / Demo Fallback| LS[("localStorage")]
```

---

## Tech Stack

- **Framework:** [Next.js 16](https://nextjs.org/) (App Router, Turbopack)
- **UI & Styling:** [React 19](https://react.dev/), [Tailwind CSS v4](https://tailwindcss.com/), [Lucide Icons](https://lucide.dev/)
- **Backend & Database:** [Supabase](https://supabase.com/) (PostgreSQL, Row Level Security, Auth, Storage)
- **Forms & Validation:** React Hook Form, Zod
- **Offline / PWA:** Custom Service Worker (`public/sw.js`), Web App Manifest, PNG + SVG app icons

---

## Getting Started

### 1. Clone & Install

```bash
git clone https://github.com/chiranthan123/nios-new-arena.git
cd nios-new-arena
npm install
```

### 2. Configure Environment Variables

Create a `.env.local` file in the root directory:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY

# Optional: set to "false" in production to hide the floating Demo Controls toolbar
NEXT_PUBLIC_SHOW_DEV_TOOLS=true
```

### 3. Run Supabase SQL Migrations

In your Supabase Dashboard → **SQL Editor**, run these three migrations in order:

1. [`supabase/migrations/20261114_init_literatrack.sql`](supabase/migrations/20261114_init_literatrack.sql) — Core schema, RLS policies, and seed subjects
2. [`supabase/migrations/20261127_verify_enrollment_rpc.sql`](supabase/migrations/20261127_verify_enrollment_rpc.sql) — First-time ID + email/phone verification RPC
3. [`supabase/migrations/20261223_shared_files.sql`](supabase/migrations/20261223_shared_files.sql) — `shared_files` table + `study-notes` Storage bucket (accepts any file type)

### 4. Start Development Server

```bash
npm run dev
```

Open **`http://localhost:3001/login`** in your browser.

---

## Demo Accounts (No Password Needed in Demo Mode)

Click **Demo Controls** in the bottom-right corner, or enter any of these emails on the Sign In form while Demo Mode is ON:

| Role | Email | Unique ID |
| :--- | :--- | :--- |
| **Administrator** | `admin@literatrack.demo` | — |
| **Teacher** | `rajesh.sharma@literatrack.demo` | `TCH-2026-0001` |
| **Teacher** | `sunita.verma@literatrack.demo` | `TCH-2026-0002` |
| **Student** | `aarav.patel@student.literatrack.demo` | `STU-2026-0001` |
| **Student** | `kavya.menon@student.literatrack.demo` | `STU-2026-0006` |

---

## Deployment on Vercel

1. Import [`chiranthan123/nios-new-arena`](https://github.com/chiranthan123/nios-new-arena) into [Vercel](https://vercel.com/).
2. Add your Supabase environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and optionally `NEXT_PUBLIC_SHOW_DEV_TOOLS=false`).
3. Deploy — then add your live Vercel URL (`https://your-app.vercel.app`) to **Supabase Dashboard → Authentication → URL Configuration**:
   - **Site URL:** `https://your-app.vercel.app`
   - **Redirect URLs:** `https://your-app.vercel.app/auth/callback` and `https://your-app.vercel.app/reset-password`

---

## Project Structure

```text
├── public/
│   ├── icon.svg, icon-192.png, icon-512.png
│   ├── manifest.json              # PWA manifest for Windows & Android install
│   └── sw.js                      # Offline-first service worker
├── src/
│   ├── app/
│   │   ├── admin/                 # Dashboard, students, teachers, classes, attendance, db
│   │   ├── teacher/               # Dashboard, classes, attendance log/hub, notes sharing
│   │   ├── student/               # Dashboard, classes, attendance calc, notes, profile
│   │   └── login/                 # Sign In, First-Time Activation, Forgot Password
│   ├── components/
│   │   ├── admin/                 # AccountActivationCard
│   │   ├── layout/                # AppShell, Header, Sidebar, DevToolbar
│   │   ├── notes/                 # SharedFileActions (preview modal + download tracking)
│   │   └── pwa/                   # OfflineManager, InstallAppButton
│   ├── context/AuthContext.tsx
│   ├── lib/                       # DataService, Supabase clients, demo data, types
│   └── proxy.ts                   # Role-based route protection middleware
├── supabase/migrations/           # SQL schema, RPC, and file storage bucket
└── feature-guide/                 # 12-page A4 PDF, HTML manual & 18 screenshots
```

---

## Contributors

<table>
  <tr>
    <td align="center">
      <a href="https://github.com/chiranthan123">
        <img src="https://github.com/chiranthan123.png?size=100" width="80" height="80" style="border-radius: 50%;" alt="Chirantha H" /><br />
        <sub><b>Chirantha H</b></sub>
      </a><br />
      <sub>Creator &amp; Maintainer</sub>
    </td>
  </tr>
</table>

Want to contribute? Please read [**CONTRIBUTING.md**](CONTRIBUTING.md) first!

---

## License

This project is licensed under the [**MIT License**](LICENSE).

<div align="center">
  <sub>Built with Next.js, Tailwind CSS &amp; Supabase &bull; Star this repo if you find it useful!</sub>
</div>
