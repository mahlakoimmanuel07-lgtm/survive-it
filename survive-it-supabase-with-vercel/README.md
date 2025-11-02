# Survive It — Supabase Cloud Starter

A production-ready starter for your quiz platform with:
- **Supabase Auth** (magic links)
- **Realtime** attempts monitor
- **Teacher controls** (question bank, quiz builder, assignments)
- **Student flow** (class code join, timer, autosave via RPC)
- **Importer** (paste/parse Word/PDF text → bank)
- **Exports** (grades CSV)
- **Tailwind** UI

## 1) Setup Supabase

1. Create a new project at https://supabase.com
2. Copy your **Project URL** and **anon key**.

3. In **SQL Editor** → run `db/schema.sql` then `db/policies.sql`.

4. In **Database** → **Replication** → enable Realtime on tables:
   - `attempts`, `attempt_items` (and optionally `assignments`)

5. In **Auth** → Settings:
   - Enable **Email** magic links (no password)
   - (Optional) Restrict domains.

6. In **Table Editor** → set teacher roles:
   - `profiles.role = 'teacher'` for teacher accounts.

## 2) Local development

```bash
npm i
cp .env.example .env
# Fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

- Teacher portal: http://localhost:5173/teacher  
- Student portal: http://localhost:5173/student  
- Admin: http://localhost:5173/admin

## 3) Deploy to Vercel

1. **Import** this repo into Vercel.
2. Set Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Deploy. Your links will be:
   - Teacher: `https://YOUR-PROJECT.vercel.app/teacher`
   - Student: `https://YOUR-PROJECT.vercel.app/student`

## Notes
- Word/PDF conversion here is via **pasted text heuristic**. For true `.docx/.pdf`, attach a small server (Cloud Function) with Pandoc + Tesseract and call it from the Import Wizard.


---

## One-click-ish Deploy (Vercel UI)
1. Create a Supabase project and copy the **Project URL** and **Anon key**.
2. In Supabase **SQL Editor**, run:
   - `db/schema.sql`
   - `db/policies.sql`
   - Enable Realtime on `attempts` and `attempt_items`.
3. On Vercel, create a new project and import this repo (or drag-and-drop the folder).
4. Set Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Deploy → Your app will be live with routes:
   - `/teacher`
   - `/student`
   - `/admin`

## GitHub Actions Deploy
1. Push this project to a GitHub repo, default branch `main`.
2. In repo **Settings → Secrets and variables → Actions**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VERCEL_TOKEN` (from your Vercel account tokens)
   - `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` (shown in your project settings)
3. Push to `main` or trigger the workflow manually. It will build and deploy to Vercel.

## Local Vercel CLI
```bash
npm i -g vercel
vercel login
vercel link        # create a project
vercel env add VITE_SUPABASE_URL production
vercel env add VITE_SUPABASE_ANON_KEY production
vercel --prod
```
