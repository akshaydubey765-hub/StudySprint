# StudySprint

**A premium, local-first study tracker that turns daily focus sessions into visible weekly momentum.**

StudySprint is a static web app for logging study sessions, understanding where your time goes, and staying consistent with a weekly goal. It pairs a dark, glassmorphic SaaS interface with practical tooling: searchable history, full CRUD, subject and date filters, four Chart.js visualizations, and smart alerts that react to your latest activity.

No account, no backend, no build step. Every session is stored in your browser with LocalStorage.

![StudySprint overview](docs/screenshots/overview-desktop.png)

## Highlights

- **Six core workflows** — add a session, browse saved history, edit or delete, search and filter, track a weekly goal, and receive dynamic smart alerts.
- **Immediate feedback** — every create, update, and delete refreshes stats, charts, alerts, filters, and history without a page reload.
- **Local-first privacy** — data never leaves the browser; there is no signup, API key, or server.
- **Responsive by design** — verified from 320 px phones through 1920 px desktops, with a dedicated mobile navigation and touch-friendly controls.
- **Thoughtful motion** — aurora gradients, reveal animations, and count-ups that respect `prefers-reduced-motion`.
- **Demo data included** — a 12-session sample preview shows the dashboard on first visit and disappears after your first real session.

## Features

### 1. Add a session
Log a date, subject, duration in minutes, and confidence level (1–5). Validation blocks empty fields, future dates, impossible calendar dates, negative values, and sessions longer than 24 hours.

![Add session dialog](docs/screenshots/add-session-desktop.png)

### 2. Saved history
Sessions are persisted in LocalStorage and rendered newest-first. The history view shows subject, date, duration, confidence pips, and per-row edit/delete actions.

### 3. Edit and delete
Editing reuses the same validated form and preserves the original `createdAt`. Deleting requires confirmation and names the session being removed.

### 4. Search and filters
Search by subject or date, filter by subject, and choose a from/to date range. Filters combine, show a result count, and provide one-click reset plus a clear no-match empty state.

### 5. Weekly goal and dashboard
The dashboard tracks total hours, session count, active subjects, streaks, and weekly progress against a 7 × 120-minute goal. Charts cover weekly activity, subject distribution, a 14-day focus trend, and confidence by subject.

![Dashboard charts](docs/screenshots/dashboard-charts-desktop.png)

### 6. Dynamic smart alerts
Alerts are generated from the current dataset. They call out the weakest subject, celebrate streaks, flag days without a session, and prompt the first session when storage is empty. Alerts update immediately after any change.

### Extras
- Hash-routed Overview, Analytics, History, and Settings sections.
- Cross-tab synchronization through the `storage` event.
- Reduced-motion support, visible focus styles, semantic landmarks, and live regions.
- Sample-data reset and full data clear from Settings.

## Tech stack

| Layer | Choice |
| --- | --- |
| Markup | HTML5 |
| Styling | CSS3 — custom properties, Grid, Flexbox, glassmorphism, media queries |
| Behavior | Vanilla JavaScript (ES modules) |
| Charts | [Chart.js 4.4.7](https://www.chartjs.org/) |
| Icons | [Lucide 0.468.0](https://lucide.dev/) |
| Fonts | Sora + Manrope via Google Fonts |
| Storage | Browser LocalStorage (`studysprint:state:v1`) |
| Hosting | Static — Vercel |

No React, Next.js, TypeScript, package manager, bundler, backend, or authentication.

## Project structure

```
StudySprint/
├── index.html                 # App shell, views, dialogs, SVG filters
├── style.css                  # Design system, layouts, responsive rules
├── start.bat                  # Windows helper: serve on port 4173
├── README.md
├── .gitignore
├── assets/
│   └── logo.svg
├── js/
│   ├── app.js                 # Boot, hash routing, mobile nav
│   ├── storage.js             # Versioned LocalStorage, seeding, migration, sync
│   ├── sessions.js            # CRUD, validation, filters, dialogs
│   ├── dashboard.js           # Metrics, alerts, recent list, charts
│   ├── animations.js          # Reveals, count-ups, ambient pointer
│   ├── alerts.js              # Toast stack
│   └── utils.js               # Dates, formatting, IDs, icons, subject colors
├── docs/
│   └── screenshots/           # Desktop, tablet, and mobile captures
└── .vscode/
    └── launch.json            # Optional local preview configuration
```

## Run locally

ES modules and LocalStorage require an HTTP origin, so open the app through a local server rather than `file://`.

### Windows (included helper)

1. Double-click `start.bat`.
2. Open <http://localhost:4173/>.

### Any OS

```bash
cd StudySprint
python -m http.server 4173 --bind 127.0.0.1
```

Then visit <http://localhost:4173/>.

> If port 4173 is busy, choose another port and use the matching URL, e.g. `python -m http.server 5500`.

## Usage

1. Select **Add session** in the header.
2. Pick a date (today or earlier), enter a subject, minutes, and confidence.
3. Save — the dashboard, charts, alerts, and history refresh immediately.
4. Open **History** to search, filter, edit, or delete entries.
5. Open **Analytics** for the full chart set.
6. Open **Settings** to reset the sample preview or clear all local data.

### Demo data

On first load, StudySprint seeds 12 fictional sessions so the dashboard is never empty. The first real session removes the samples permanently. A flag in LocalStorage (`meta.demoSeeded`) prevents the preview from returning after a reset or browser restart.

### Data and privacy

- Storage key: `studysprint:state:v1`
- Stored shape: versioned `sessions`, `profile`, `settings`, and `meta` objects
- Nothing is transmitted to a server
- Clearing site data or using **Clear all data** removes everything

## Responsive verification

Automated Chrome checks covered these widths with no horizontal overflow:

| Width | Layout verified |
| --- | --- |
| 320 px | Two-column stats, stacked form fields, 36 px session actions, confidence pips hidden to preserve subject names |
| 375 / 390 / 430 px | Mobile nav, scrollable modal, charts, history toolbar |
| 768 / 834 / 1024 px | Tablet grid, right-aligned header actions, full chart panels |
| 1280 / 1440 / 1920 px | Desktop grid, four chart panels, hero composition |

Additional checks covered reduced motion, malformed LocalStorage recovery, empty storage, cross-tab updates, and a full browser restart.

## Deploy to Vercel

The app is a static site with no build command.

### Option A — Vercel dashboard (recommended)

1. Push this repository to GitHub as a public repo.
2. Sign in at <https://vercel.com> and choose **Add New → Project**.
3. Import the repository.
4. Configure:
   - **Framework preset:** Other
   - **Root directory:** `./`
   - **Build command:** leave empty
   - **Output directory:** `.` (or leave the default)
5. Click **Deploy**. Vercel serves `index.html` from the repository root.
6. Test the generated `*.vercel.app` URL on desktop and mobile, including hash routes (`/#analytics`, `/#history`, `/#settings`).

### Option B — Vercel CLI

```bash
npx vercel@latest
npx vercel@latest --prod
```

Run from the project root and accept the detected static settings. No environment variables are required.

### Notes

- All assets are local except Chart.js, Lucide, and Google Fonts, which load from public CDNs.
- Sessions remain per-browser after deployment because storage is client-side.
- No secrets, API keys, or environment files belong in this repository.

## Screenshots

### Desktop

| Overview | History |
| --- | --- |
| ![Overview desktop](docs/screenshots/overview-desktop.png) | ![History desktop](docs/screenshots/history-desktop.png) |

| Analytics | Settings |
| --- | --- |
| ![Analytics desktop](docs/screenshots/analytics-desktop.png) | ![Settings desktop](docs/screenshots/settings-desktop.png) |

### Tablet

| Overview 834 px | Charts 834 px |
| --- | --- |
| ![Tablet overview](docs/screenshots/overview-834.png) | ![Tablet charts](docs/screenshots/charts-834.png) |

### Mobile

| Overview | Dashboard | Add session |
| --- | --- | --- |
| ![Mobile overview](docs/screenshots/overview-mobile.png) | ![Mobile dashboard](docs/screenshots/dashboard-mobile.png) | ![Mobile add session](docs/screenshots/add-session-mobile.png) |

| History 320 px | History 390 px |
| --- | --- |
| ![History at 320px](docs/screenshots/history-320.png) | ![History at 390px](docs/screenshots/history-mobile.png) |

## Tools and libraries

- **Chart.js** — weekly bars, subject doughnut, trend line, confidence radar.
- **Lucide** — consistent stroke icons rendered from `data-lucide` attributes.
- **Google Fonts** — Sora for display type, Manrope for UI text.
- **Chrome DevTools Protocol** — used for automated functional, responsive, persistence, and screenshot checks.
- **Python `http.server`** — zero-dependency local preview.

## License

Personal project. No license has been declared.
