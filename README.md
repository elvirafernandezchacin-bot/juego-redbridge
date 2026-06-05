# El Botiquín de la Suerte — Redbridge

A mobile-first, premium-feeling event activation game for Redbridge.
Participants register, choose one of six medical kits, and discover whether
they won a Redbridge prize. All submissions are persisted server-side.

Deploys to **Netlify** out of the box.

---

## Table of contents
1. [Project structure](#project-structure)
2. [Running locally](#running-locally)
3. [Deploying to Netlify](#deploying-to-netlify)
4. [Backend / storage](#backend--storage)
5. [Environment variables](#environment-variables)
6. [Changing the win probability](#changing-the-win-probability)
7. [Admin panel](#admin-panel)
8. [Exporting participant data](#exporting-participant-data)

---

## Project structure

```
RB/
├── public/                       # Static front-end (served by Netlify)
│   ├── index.html                # Game (welcome → form → kits → result)
│   ├── admin.html                # Admin dashboard
│   └── assets/
│       ├── styles.css            # Brand styles, animations
│       ├── app.js                # Game flow + backend calls
│       └── logos/                # Official Redbridge logos
│           ├── REDBRIDGE.png     # Full color (use on white/light)
│           ├── RB_Blanco.png     # White (use on red/dark)
│           └── RB_Negro.png      # Black
├── netlify/
│   └── functions/
│       ├── _storage.js           # Storage abstraction (Blobs or Supabase)
│       ├── participate.js        # POST: submit participation
│       └── admin-list.js         # GET: list participants (admin only)
├── Logos/                        # Original logo source files
├── netlify.toml                  # Netlify build/redirect/header config
├── package.json
├── supabase-schema.sql           # Optional: SQL for Supabase backend
├── .env.example                  # Copy to .env locally
└── README.md
```

---

## Running locally

Requirements: **Node 18+** and the **Netlify CLI**.

```bash
# 1. Install dependencies
npm install

# 2. Copy environment variables (and set ADMIN_PASSWORD)
cp .env.example .env

# 3. Start the dev server (front-end + serverless functions)
npx netlify dev
```

Open `http://localhost:8888` for the game.
Open `http://localhost:8888/admin` for the admin panel.

> The first time, the CLI may ask to "Link this site to Netlify". You can
> skip linking — `netlify dev` runs functions and serves the site locally
> without a remote site. Netlify Blobs storage in local dev is emulated
> on disk under `.netlify/blobs-serve/`.

---

## Deploying to Netlify

### Option A — Drag & drop (fastest)
1. Run `npm install` once locally so dependencies are bundled.
2. Zip the project folder.
3. Go to [app.netlify.com](https://app.netlify.com) → **Add new site → Deploy manually** → drop the folder/zip.
4. After the first deploy, go to **Site settings → Environment variables** and add at least:
   - `ADMIN_PASSWORD` — required.
5. Trigger a redeploy (**Deploys → Trigger deploy → Clear cache and deploy site**).

### Option B — Git-based (recommended for the event)
1. Push the project to a GitHub repository.
2. In Netlify: **Add new site → Import from Git** → choose the repo.
3. Netlify will read `netlify.toml` and configure everything automatically.
4. Set environment variables in **Site settings → Environment variables**.
5. The QR code at the event should point to your Netlify URL (e.g. `https://botiquin.redbridge.com.ar`).

### Option C — CLI
```bash
npx netlify login
npx netlify init        # link the project to a site
npm run deploy          # deploys to production
```

---

## Backend / storage

The app supports two persistence backends through a single abstraction
(`netlify/functions/_storage.js`):

### 1. Netlify Blobs (default — zero setup)
- Used automatically when no Supabase vars are set.
- Persists between deploys, scoped to your Netlify site.
- Ideal for an event activation that needs to "just work" after deploy.
- No external database to manage.

### 2. Supabase (optional — recommended for analytics)
Use this if you want the data in a real Postgres database you can query later.

1. Create a new Supabase project at [supabase.com](https://supabase.com).
2. In the SQL editor, run the contents of [`supabase-schema.sql`](supabase-schema.sql).
3. Grab the **project URL** and the **service-role key** from
   *Project settings → API*.
4. In Netlify, add two environment variables:
   - `SUPABASE_URL=https://YOUR_PROJECT.supabase.co`
   - `SUPABASE_SERVICE_KEY=...service-role key...`
5. Redeploy. The functions now read/write Supabase instead of Blobs.

> The service-role key is used **only from server-side functions** and is
> never exposed to the browser. RLS stays enabled on the table.

Whatever backend is active, every submission is saved with:
`full name, email, phone, country, selected kit number,
win/lose result, winner code (if any), date/time, IP, user-agent`.

---

## Environment variables

| Variable               | Required | Purpose                                       |
|------------------------|----------|-----------------------------------------------|
| `ADMIN_PASSWORD`       | yes      | Password to access the `/admin` panel         |
| `SUPABASE_URL`         | optional | If set with the key below, switches to Supabase |
| `SUPABASE_SERVICE_KEY` | optional | Service-role key for Supabase                 |

Set them in **Site settings → Environment variables** on Netlify, and locally
in a `.env` file (copy `.env.example`).

---

## Changing the win probability

Open `netlify/functions/participate.js` and edit the constant near the top:

```js
// 20% of participants win — change this number to tune the prize rate.
const WIN_PROBABILITY = 0.20;
```

- `0.20` = 20% winners
- `0.10` = 10% winners
- `0.50` = 50% winners

Commit + redeploy (or just push if Git-based). The change applies
immediately on the next participation; existing records are unchanged.

> The probability is enforced **server-side** so it can't be tampered with
> from the browser. The constant in `public/assets/app.js` is only used as
> a fallback if the backend is unreachable.

---

## Admin panel

The admin panel is hidden by design — there is no visible link to it.

**How to open it during the event:**
1. From the welcome screen, **tap the Redbridge logo 5 times** within
   1.5 seconds.
2. A password prompt appears.
3. Enter the value of `ADMIN_PASSWORD`.
4. You're redirected to `/admin` with a dashboard of all participants:
   - Total participants, total winners, prize rate
   - Name, email, phone, company, country
   - Selected kit number
   - Win/lose status with winner code
   - Date and time
   - **Download CSV** button

You can also navigate directly to `/admin` — you'll be prompted to enter
the password before any data is loaded.

---

## Exporting participant data

From the admin panel, click **Descargar CSV**. The export includes:

`Fecha, Nombre, Email, Telefono, Pais, Kit, Resultado, Codigo, IP`

The file opens cleanly in Excel and Google Sheets (UTF-8 BOM included for
accent characters).

If you're using Supabase, you can also export from the Supabase UI
(*Table editor → participants → Export → CSV*).

---

## A few notes

- **Anti-repeat**: enforced both client-side (`localStorage`) and
  server-side (uniqueness on email + phone). The server-side check is the
  authoritative one.
- **Logos**: the project uses the official PNG logos from `/Logos`,
  copied into `public/assets/logos/`. The full-color logo is used on
  white backgrounds; the white logo (`RB_Blanco.png`) is used on the red
  winner screen. The logos are never recolored, stretched, or modified.
- **Offline tolerance**: if the participant has registered but the
  backend call fails (poor venue Wi-Fi), the app still shows a result so
  the experience doesn't break. The flag `offline: true` is returned in
  that case for transparency.
- **Accessibility**: all interactive elements are real `<button>`/`<input>`
  with labels and keyboard support; the modal traps Enter to submit.

---

© Redbridge. Activación interna.
