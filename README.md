# My Meds Record

A calm, simple way to organise daily medications, record doses and keep a useful history. Built with React, TypeScript, Tailwind CSS, Vite, and Supabase (database and authentication).

## Features

- **Authentication**: Sign up and sign in with Supabase Auth (Google, Microsoft, or email and password). Data is scoped per user via Row Level Security.
- **Daily tracker** (`/`): Pick a date and time-of-day slot; check off doses and see what is still due.
- **Date navigation**: Previous/next day, tap the date to open the calendar, and **Back to today** when you are not on today. Month and year can be chosen from the calendar.
- **Time-of-day slots**: Morning, Lunch, Evening, and Night (only slots that exist in your data are offered). Default slot follows the current time.
- **Observations**: Record timestamped **seizures** or **notes** (backdating supported).
- **Scheduling**:
  - Daily
  - Specific days of the week (e.g. Mon/Wed/Fri)
  - Every *N* days from a start date
- **Dosing modes**:
  - **Time slots**: Medications tied to one or more slots; supports multiple slots per med (highlighted when relevant).
  - **Flexible daily**: Target doses per day with optional per-dose timestamps (`LogDoseTimeModal`).
- **Medication management**: Add and edit medications and their slot assignments (`AddMedicationModal`).
- **Restart ended meds**: Ended courses are shown in a collapsible section with a **Restart** action (clears `end_date`).
- **Course history**: Track multiple start/end windows for repeat courses/rescue meds (stored separately from the active `start_date`/`end_date` used on the tracker).
- **Per-medication history**: View dose events and check/uncheck logs for a single medication (`MedicationHistoryModal`).
- **History report** (`/history`): Filter by date range, medication, and event type; combines slot-based logs, flexible-dose events, seizures, and notes. CSV export and a printable PDF report are included.
- **Visual cues**: Grey out meds not due on the selected date; show remaining unchecked count; notices for configured special cases (e.g. Ferrous, Azithromycin).
- **Deploy-friendly**: If `VITE_SUPABASE_*` is missing at build time, the app still loads and shows a banner instead of a blank screen.

## Tech stack

- React 18 and TypeScript
- Vite
- React Router
- Tailwind CSS
- Supabase (Postgres, Auth)
- Lucide React (icons)

## Prerequisites

- Node.js 18+ recommended (16+ may work)
- npm
- A [Supabase](https://supabase.com/) project with tables and RLS aligned to this app (see schema below)

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Environment variables

Create a `.env` or `.env.local` in the project root:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

Never commit real keys. For CI/CD (e.g. GitHub Actions), set the same variables as secrets and inject them at build time.

### 2b. Production Auth (Supabase dashboard)

In **Authentication → URL configuration**:

- Site URL: `https://mymedsrecord.co.uk`
- Redirect URLs: `https://mymedsrecord.co.uk/**` and `http://localhost:5173/**`

In **Authentication → Providers → Email**: keep **Confirm email** enabled.

In **Authentication → Providers → Google**: enable the provider and paste the Google Cloud **Web client ID** and **client secret**. In Google Cloud, set the authorised JavaScript origins to `https://mymedsrecord.co.uk` and `http://localhost:5173`, and set the authorised redirect URI to the callback URL shown on the Supabase Google provider page (`https://<project-ref>.supabase.co/auth/v1/callback`).

In **Authentication → Providers → Azure**: enable the provider and paste the Microsoft Entra **Application (client) ID** and **client secret**. In Azure, register a **Web** app that supports personal Microsoft accounts and work or school accounts, and set the redirect URI to the callback URL shown on the Supabase Azure provider page (`https://<project-ref>.supabase.co/auth/v1/callback`). Request the `email` scope. Do not commit the Microsoft client secret.

Set the **minimum password length to 8 characters** in the Supabase Dashboard (this is not stored in the repository). Frontend validation is not enough on its own.

See `PRODUCTION_CHECKLIST.md` for SMTP, CAPTCHA, DNS and launch checks.

In **Authentication → Attack protection**: enable **Leaked password protection**.

In **Authentication → Email templates → Confirm signup**, paste `docs/email-templates/confirm-signup.html` so confirmation links go through `https://mymedsrecord.co.uk/?confirmation_url=...` (this stops Outlook from consuming the one-time link).

In **Authentication → Email templates → Reset password**, paste `docs/email-templates/reset-password.html` so reset links use the same first-party wrapper (visible URL stays on mymedsrecord.co.uk).

### 3. Run locally

```bash
npm run dev
```

Open the URL shown in the terminal (default [http://localhost:5173](http://localhost:5173)).

### 4. Other scripts

| Command | Description |
|--------|-------------|
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check (no emit) |

If `npm run build` errors on a missing `vite-plugin-pwa` package, install it (`npm install -D vite-plugin-pwa`) or remove the PWA plugin block from `vite.config.ts`.

## Usage

### Tracker (`/`)

- Use the previous/next arrows to change day, or tap the date to open the calendar. Tap the month or year in the calendar to jump.
- **Back to today** appears when you are not on today.
- Choose a time-of-day session from the session tabs.
- Check medications to mark them taken; counts update automatically.
- Use **Observations** (or **Observe** on mobile) to record seizures or timestamped notes/measurements (you can backdate the time).
- Sign in from the landing page to open the tracker. Sign out from **Settings**.

### History report (`/history`)

- Set **From** / **To**, or use **Today**, **Yesterday**, or **Last 7 days**.
- Optionally filter by medication and event type. The report updates automatically.
- Review unified rows from slot-based logging, flexible dose events, seizures, and notes.
- Export the visible rows as CSV, or print a PDF report.

## Project structure

```
src/
├── components/
│   ├── AddEventModal.tsx
│   ├── AddLogPickerModal.tsx
│   ├── AddMedicationModal.tsx
│   ├── AuthModal.tsx
│   ├── DateNav.tsx
│   ├── LogSeizureModal.tsx
│   ├── LogDoseTimeModal.tsx
│   ├── MedicationHistoryModal.tsx
│   ├── MedTable.tsx
│   ├── Notices.tsx
│   └── TimeSlotPicker.tsx
├── contexts/
│   └── AuthContext.tsx
├── lib/
│   └── supabase.ts
├── pages/
│   ├── HistoryReportPage.tsx
│   └── TrackerPage.tsx
├── types/
│   └── index.ts
├── utils/
│   ├── dateUtils.ts
│   └── scheduleUtils.ts
├── App.tsx
└── main.tsx
```

## Database (Supabase)

The app expects tables including:

| Table | Role |
|-------|------|
| `time_slots` | Morning / Lunch / Evening / Night (with sort order) |
| `medications` | Name, schedule fields, `active`, `dosing_mode` (`time_slots` \| `flexible_daily`), `target_doses_per_day`, optional `notes` / `end_date` |
| `medication_course_periods` | Course history: multiple start/end windows for repeat courses/rescue meds |
| `medication_slots` | Links medications to time slots, with an optional `prescribed_time` |
| `doses_taken` | Slot-based taken state per med, slot, and date |
| `medication_logs` | Audit log for check/uncheck actions on slot-based doses |
| `medication_dose_events` | Flexible-mode doses with `taken_at`, `dose_date`, `amount` |
| `symptom_events` | Symptom tracking (e.g. seizures) |
| `timeline_events` | Timestamped notes/visits/measurements (backdateable) |

Configure Row Level Security so each user only sees their own rows (policies depend on how you store `user_id` on rows).

### Schedule fields (`medications`)

- `schedule_type`: `daily` | `days_of_week` | `every_n_days_from_start`
- `days_of_week`: integers 1–7 (1 = Monday, 7 = Sunday) when using `days_of_week`
- `start_date` / `interval_days`: for `every_n_days_from_start`

### Optional prescribed times (`medication_slots`)

- `prescribed_time`: optional local clock time for that medication in that session, for example `21:00`
- Leave blank when no clock time was prescribed. This is separate from `time_slots.default_after_hour`, which only chooses the tracker tab that opens first
- Apply migration `20261222180000_medication_slot_prescribed_time.sql` before using this field

### Customization

Add or change medications in Supabase: insert/update `medications`, then link rows in `medication_slots` for time-slot meds.

## License

MIT
