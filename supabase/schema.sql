create extension if not exists pgcrypto;

create table if not exists public.plagiarism_documents (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  kind text not null check (kind in ('source', 'suspicious')),
  filename text not null,
  content_type text,
  size_bytes integer not null check (size_bytes > 0),
  storage_path text not null,
  text_preview text not null,
  extracted_text text not null,
  created_at timestamptz not null default now()
);

create index if not exists plagiarism_documents_kind_created_idx
  on public.plagiarism_documents (kind, created_at desc);

create index if not exists plagiarism_documents_user_created_idx
  on public.plagiarism_documents (user_id, created_at desc);

create table if not exists public.plagiarism_checks (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  suspicious_document_id uuid not null references public.plagiarism_documents(id) on delete cascade,
  suspicious_filename text not null,
  mode text not null check (mode in ('classical', 'semantic', 'hybrid')),
  overall_score numeric not null check (overall_score >= 0 and overall_score <= 1),
  runtime_ms integer not null check (runtime_ms >= 0),
  method text not null,
  suspicious_preview text not null,
  created_at timestamptz not null default now()
);

create index if not exists plagiarism_checks_user_created_idx
  on public.plagiarism_checks (user_id, created_at desc);

create table if not exists public.plagiarism_matches (
  id uuid primary key default gen_random_uuid(),
  check_id uuid not null references public.plagiarism_checks(id) on delete cascade,
  source_document_id uuid not null references public.plagiarism_documents(id) on delete cascade,
  source_filename text not null,
  tfidf_score numeric not null check (tfidf_score >= 0 and tfidf_score <= 1),
  semantic_score numeric not null check (semantic_score >= 0 and semantic_score <= 1),
  final_score numeric not null check (final_score >= 0 and final_score <= 1),
  passages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists plagiarism_matches_check_score_idx
  on public.plagiarism_matches (check_id, final_score desc);

create table if not exists public.plagiarism_reports (
  id uuid primary key default gen_random_uuid(),
  check_id uuid not null references public.plagiarism_checks(id) on delete cascade,
  storage_path text not null,
  signed_url text not null,
  created_at timestamptz not null default now()
);

create index if not exists plagiarism_reports_check_created_idx
  on public.plagiarism_reports (check_id, created_at desc);

alter table public.plagiarism_documents enable row level security;
alter table public.plagiarism_checks enable row level security;
alter table public.plagiarism_matches enable row level security;
alter table public.plagiarism_reports enable row level security;

-- The FastAPI backend uses the Supabase service-role key and enforces access
-- in application code. Direct browser access to these tables should stay off.
drop policy if exists "deny direct plagiarism_documents access" on public.plagiarism_documents;
create policy "deny direct plagiarism_documents access"
  on public.plagiarism_documents for all using (false) with check (false);

drop policy if exists "deny direct plagiarism_checks access" on public.plagiarism_checks;
create policy "deny direct plagiarism_checks access"
  on public.plagiarism_checks for all using (false) with check (false);

drop policy if exists "deny direct plagiarism_matches access" on public.plagiarism_matches;
create policy "deny direct plagiarism_matches access"
  on public.plagiarism_matches for all using (false) with check (false);

drop policy if exists "deny direct plagiarism_reports access" on public.plagiarism_reports;
create policy "deny direct plagiarism_reports access"
  on public.plagiarism_reports for all using (false) with check (false);
