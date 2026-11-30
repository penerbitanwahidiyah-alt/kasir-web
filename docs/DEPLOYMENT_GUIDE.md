# Deployment Guide – Wahidiyah Store (Phase 7)

## Overview
This guide outlines the end‑to‑end process for deploying the **Wahidiyah Store** platform to production. The stack consists of:
- **Web application** – React + TypeScript, built with Vite, hosted on **Vercel**.
- **Backend** – Supabase (PostgreSQL, Auth, Edge Functions, Storage).
- **Mobile application** – React Native + Expo, built and distributed via **Expo EAS** (Android & iOS).
- **CI/CD** – GitHub Actions (runs tests, lint, builds, and optionally deploys on tag `v*`).

---
## 1. Prerequisites
| Tool | Version | Why |
|------|---------|-----|
| Node.js | >= 20.x | Build web & mobile code.
| npm / yarn | latest | Package manager.
| Supabase CLI | `supabase` (>= 2.0) | Manage migrations, edge functions, and secrets.
| Vercel CLI (`vercel`) | latest | Deploy web app.
| Expo CLI (`expo`) | latest | Manage React‑Native project.
| eas-cli (`eas`) | latest | Build and submit Android/iOS binaries.
| GitHub repository (this repo) | – | Source code & CI pipeline.

Make sure you have **access credentials** for all services:
- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (service role **must stay server‑side**).
- `SUPABASE_ANON_KEY` (public client key) – used by frontend.
- Vercel project token (if using CLI for automated deploy).
- Expo account & EAS Access (for Android/iOS builds).

---
## 2. Supabase Production Setup
1. **Create a new Supabase project** (or reuse an existing one).
2. In the Supabase dashboard, go to **Settings → API** and copy:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
3. **Apply migrations via Web SQL Editor** (run once for the new project):
   - Open **SQL Editor → New Query** in the Supabase Dashboard.
   - Paste the contents of `backend/supabase/manual_full_migration.sql` and click **Run**.
   - This is the **only** schema file. It is idempotent: re-running it (for a new project or to update an existing one) is safe, deletes no data, and replaces old open RLS policies and legacy RPCs with the per-organization/role versions. Every Auth user needs a matching row in `public.profiles` (see the comments at the top of the file).
   - *(Optional)* Run `backend/supabase/seed_test_data.sql` for sample test data.
   This creates tables, RLS policies, and RPCs (`adjust_stock`, `create_transaction`, `dashboard_stats`).
4. **Deploy the `create-user` Edge Function** (lets a super admin add accounts from the **Pengguna** page; creating Auth users needs the service-role key, which must never reach the browser):
   - Dashboard → **Edge Functions → Deploy a new function → Via Editor**, name it exactly `create-user`, paste `backend/supabase/functions/create-user/index.ts`, and **Deploy**. Keep **Verify JWT** enabled.
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are injected into Edge Functions automatically; do not add them as secrets.
   - With the Supabase CLI instead: `supabase functions deploy create-user`.
5. **Enable Row‑Level Security** – `manual_full_migration.sql` already enables RLS and base policies on all tables.
6. **Upload any static assets** (e.g., product images) to Supabase Storage bucket `public`. Use the bucket name `product-images`.
7. **Configure Auth**:
   - Enable **Email‑Password** sign‑in only (no third‑party providers for now).
   - In **Auth → Settings**, set **Site URL** to your Vercel domain (e.g., `https://wahidiyah-store.vercel.app`).
   - Set **Redirect URLs** for password‑reset, email‑verification, etc.

---
## 3. Vercel Deployment (Web)
### 3.1 Project Settings
- **Framework Preset**: `Vite (React)` – Vercel detects automatically.
- **Build Command**: `npm run build --workspace web`
- **Output Directory**: `dist` (`web/vite.config.ts` membangun ke `../dist`, yaitu root repo)
- **Environment Variables** (Project Settings → Environment Variables):
  | Name | Value | Environment |
  |------|-------|-------------|
  | `VITE_SUPABASE_URL` | *your Supabase URL* | Production |
  | `VITE_SUPABASE_ANON_KEY` | *your anon key* | Production |
  | `NEXT_PUBLIC_SUPABASE_URL` | *same as above* | Production |
  | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | *same as above* | Production |

### 3.2 Deploy via CLI (optional)
```bash
# login to Vercel
vercel login
# link the repo (if not already linked)
vercel link
# push production build
vercel --prod
```
Vercel will run the CI step defined in `.github/workflows/ci.yml` (if present) which includes lint, test and build. On success it automatically serves the app.

---
## 4. Expo EAS Build (Mobile)
### 4.1 Expo Configuration (`app.json` / `app.config.js`)
Make sure `app.json` contains the correct `extra` fields so the app can read the Supabase public keys:
```json
{
  "expo": {
    "name": "Wahidiyah Store",
    "slug": "wahidiyah-store",
    "version": "1.0.0",
    "orientation": "portrait",
    "ios": { "bundleIdentifier": "com.yourcompany.wahidiyah" },
    "android": { "package": "com.yourcompany.wahidiyah" },
    "extra": {
      "SUPABASE_URL": "${env:SUPABASE_URL}",
      "SUPABASE_ANON_KEY": "${env:SUPABASE_ANON_KEY}"
    }
  }
}
```
### 4.2 EAS Build Profile (`eas.json`)
```json
{
  "cli": { "version": ">= 3.0.0" },
  "build": {
    "production": {
      "distribution": "store",
      "android": { "gradleCommand": ":app:assembleRelease" },
      "ios": { "simulator": false }
    }
  }
}
```
### 4.3 Build Commands
```bash
# Install eas-cli if not already installed
eas login
# Set environment variables in EAS dashboard (or via CLI)
eas secret:create --scope project SUPABASE_URL <your-url>
eas secret:create --scope project SUPABASE_ANON_KEY <your-anon-key>
# Build Android AAB
eas build --platform android --profile production
# Build iOS IPA
eas build --platform ios --profile production
```
After the build finishes, download the artifacts and upload them to Google Play Console (internal testing) and App Store Connect (TestFlight). Follow each store’s guidelines for signing certificates and provisioning profiles.

---
## 5. CI/CD – GitHub Actions
Create `.github/workflows/deploy.yml` (already referenced in the repo). The workflow should:
1. **Run tests** (unit + Cypress) on every push.
2. **On tag `v*`** (semantic version tag), automatically:
   - Deploy web to Vercel (`vercel --prod`).
   - Trigger Expo EAS production builds (`eas build ...`).
   *(Apply any new SQL migrations manually in Supabase Web SQL Editor.)*
3. **Notify** the team via Slack or email on success/failure.

**Sample snippet** (already present, just ensure the secrets are defined in the repository settings):
```yaml
jobs:
  deploy:
    runs-on: ubuntu-latest
    if: startsWith(github.ref, 'refs/tags/v')
    steps:
      - uses: actions/checkout@v3
      - name: Setup Node
        uses: actions/setup-node@v3
        with:
          node-version: '20'
      - name: Install dependencies
        run: npm ci
      - name: Deploy to Vercel
        env:
          VERCEL_TOKEN: ${{ secrets.VERCEL_TOKEN }}
        run: |
          npm i -g vercel
          vercel --prod --token $VERCEL_TOKEN
      - name: Build Expo binaries
        env:
          EXPO_TOKEN: ${{ secrets.EXPO_TOKEN }}
          SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
          SUPABASE_ANON_KEY: ${{ secrets.SUPABASE_ANON_KEY }}
        run: |
          npm i -g eas-cli
          eas login --token $EXPO_TOKEN
          eas build --platform android --profile production --non-interactive
          eas build --platform ios --profile production --non-interactive
``` 

---
## 6. Post‑Deployment Verification
1. **Health check** – open the Vercel URL, verify the dashboard loads, login works.
2. **RLS sanity test** – using Supabase dashboard, query `select * from products` as `admin_btwp`. Should return only BTWP rows.
3. **POS flow** – perform a test transaction via the live web UI, confirm stock deduction and transaction appears in `/transactions`.
4. **Mobile public dashboard** – open the Expo build on a device (no login), ensure only data toggled by Super Admin is visible.
5. **Backup** – enable automatic daily backups in Supabase > Settings > Database > Backups.
6. **Monitoring** – set up alerts for:
   - Supabase API error rate (> 1 %);
   - Vercel response latency (> 500 ms);
   - Expo build failures.

---
## 7. Rollback Procedure
- **Web**: Vercel retains previous deployments; click *Rollback* in the Deployments view.
- **Supabase**: Use **Database → Backups** in the Supabase Dashboard to restore from a backup snapshot.
- **Mobile**: Publish a new build with the previous version number (e.g., `1.0.1`) and roll out via Play Store / App Store.

---
## 8. Checklist Before “Go Live”
- [ ] All environment variables set in Vercel, Supabase, and EAS (no secret in repo).
- [ ] RLS policies reviewed and tested for each role.
- [ ] Public‑mobile data toggles configured as intended.
- [ ] SSL enforced (Vercel does this automatically).
- [ ] GDPR‑compatible privacy policy linked from the web footer.
- [ ] Monitoring & alerting configured.
- [ ] Documentation (`README.md`, `USER_GUIDE.md`, `DEPLOYMENT_GUIDE.md`) updated with production URLs.

---
**End of Deployment Guide**
