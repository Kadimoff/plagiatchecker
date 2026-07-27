# Text Plagiarism Detection System

Production-ready plagiarism detection app with a split architecture:

- **Frontend:** Next.js, TypeScript, Tailwind CSS
- **Backend:** FastAPI
- **Database:** PostgreSQL
- **Storage:** local filesystem in development, persistent Render disk in production
- **Detection:** TF-IDF plus optional semantic similarity
- **Reports:** downloadable Unicode PDF reports

## Repository Structure

```text
app/                 Next.js App Router pages
components/          Reusable frontend components
lib/                 Frontend API client and shared types
backend/             FastAPI API, storage, reporting, and auth
backend/fonts/       Bundled DejaVuSans font for Unicode PDFs
python_service/      Plagiarism detection engine
supabase/schema.sql  PostgreSQL schema and idempotent migrations
samples/             Example documents
```

## Quick Start with Docker

```bash
docker compose up -d --build
```

Open:

- App: http://localhost:3000
- API health: http://localhost:8000/health

The backend applies `supabase/schema.sql` automatically before it starts.
Uploaded files are written below `STORAGE_DIR` in `uploads/{source,suspicious}`;
generated PDFs are stored in `reports/{check_id}`.

## Production Deployment: GitHub → Render + Vercel

The repository includes:

- `render.yaml` for a free FastAPI service and free managed PostgreSQL
- `vercel.json` for the Next.js frontend
- `.github/workflows/ci.yml` for frontend build and backend API smoke tests

1. Push the repository to GitHub.
2. In Render, create a **Blueprint** from the repository. Render provisions the
   backend, database, and disk from `render.yaml`.
3. During Blueprint setup, enter:
   - `FRONTEND_ORIGIN`: final Vercel URL, such as
     `https://your-app.vercel.app`
   - `ADMIN_API_KEY`: a long random value; never commit it
4. Confirm that the Render backend responds at `/health`.
5. Import the same GitHub repository in Vercel and set:
   - `NEXT_PUBLIC_API_BASE_URL=https://your-render-service.onrender.com`
6. Deploy Vercel. If its final URL differs from step 3, update
   `FRONTEND_ORIGIN` in Render and redeploy the backend.
7. Enter the same admin key on the app's **Corpus** page when adding or deleting
   source documents. The browser keeps it only for the current tab.

The included Render setup uses only Free instances. Free web services have an
ephemeral filesystem, so uploaded originals can disappear after a restart;
their extracted text remains in PostgreSQL and checks continue to work. Missing
PDF files are regenerated from database results when requested.

Free Render PostgreSQL is limited to 1 GB and expires 30 days after creation.
Free web services can also spin down while idle, so the first request after a
pause can take longer. This setup is suitable for a demo or hobby deployment,
not durable production data.

`NEXT_PUBLIC_API_BASE_URL` is embedded at frontend build time. Redeploy Vercel
after changing it.

## Security Model

Public users can upload a suspicious document and run checks. Source corpus
upload and deletion require `X-Admin-Key` matching `ADMIN_API_KEY`. Local
development is automatically treated as admin. Production never grants admin
rights merely because `AUTH_REQUIRED=false`.

For a JWT-protected deployment, set `AUTH_REQUIRED=true`, configure
`JWT_SECRET`, and send an HS256 bearer token. This is optional and is not used
by the default Vercel deployment.

## API Endpoints

- `GET /health`
- `POST /documents/suspicious`
- `GET /documents/source`
- `POST /documents/source`
- `DELETE /documents/source/{document_id}`
- `POST /checks/run`
- `GET /checks/results/{check_id}`
- `GET /dashboard`
- `GET /evaluation`
- `POST /reports/generate`
- `GET /reports/file/{check_id}`

## Semantic Mode

`ENABLE_SBERT=true` activates Sentence-BERT (`all-MiniLM-L6-v2`) and FAISS.
Those optional packages are listed in `backend/requirements.txt`; the model is
downloaded on its first use.

The lightweight production image uses `backend/requirements-core.txt` and
defaults `ENABLE_SBERT=false`. Semantic and hybrid checks then use the
deterministic fallback. Build a larger custom image from the full requirements
if native Sentence-BERT/FAISS is required.

## Local Development without Docker

Start PostgreSQL, copy `backend/.env.example` to `backend/.env`, update its
values for the local database, and run:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements-core.txt
python -m backend.migrate
uvicorn backend.main:app --reload --port 8000
```

In another terminal:

```bash
npm ci
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000 npm run dev
```

## PDF Reports

Reports use the bundled DejaVuSans font so Azerbaijani, Cyrillic, and other
Unicode text renders correctly. Report text is XML-escaped before rendering.
