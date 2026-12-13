# Hosting FamilyOS Web on Vercel

This repository is pre-configured to deploy the React + Vite + PWA web frontend directly on Vercel while keeping the Android app and Supabase migrations in the same repository.

## 1. Connect Repository in Vercel
1. Open [vercel.com/new](https://vercel.com/new) and import your GitHub repository.
2. Leave **Root Directory** as `.` (Vercel automatically reads `vercel.json` and `.vercelignore` to build only the web app).
3. Add these **Environment Variables** in Vercel Project Settings (Production & Preview):
   - `VITE_SUPABASE_URL` = your Supabase project URL (`https://<ref>.supabase.co`)
   - `VITE_SUPABASE_ANON_KEY` = your Supabase public anon key
4. Click **Deploy**.

## 2. Allow Your Vercel URL in Supabase Auth
1. Open your Supabase Dashboard -> **Authentication** -> **URL Configuration**.
2. Set **Site URL** to your Vercel domain (e.g. `https://familyos.vercel.app`).
3. Add these entries to **Redirect URLs**:
   - `https://<your-project>.vercel.app/**`
   - `https://<your-project>-*.vercel.app/**` (for preview deployments)
   - `familyos://auth-callback` (for the companion Android app)

## 3. Enable Automated GitHub Actions Deploys (Optional)
If you want pushes to `main` and pull requests deployed via `.github/workflows/deploy-vercel.yml`, add these GitHub Repository Secrets:
- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

## 4. Custom Domain Later
When you are ready to switch from `*.vercel.app` to a custom domain:
1. Add the domain in Vercel -> **Settings** -> **Domains**.
2. Add `https://<your-custom-domain>/**` to Supabase Authentication -> **Redirect URLs**.
3. No code changes are required—OAuth callbacks and `/join/<CODE>` invite links automatically use the active domain.
