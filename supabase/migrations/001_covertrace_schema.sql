-- CoverTrace AI — Versioned Supabase Schema Migration (001)
-- Safe, non-destructive creation with Row Level Security (RLS) enabled on every table.
-- Private storage buckets: covertrace-documents, covertrace-exports.

create extension if not exists "pgcrypto";

-- 1. User profiles & language preference
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  preferred_language text not null default 'en' check (preferred_language in ('en', 'hi', 'mr')),
  theme text not null default 'light',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Cases
create table if not exists public.cases (
  id text primary key,
  owner_id uuid references auth.users(id) on delete cascade,
  title text not null,
  case_type text not null,
  case_status text not null default 'draft',
  insurer_name text,
  hospital_name text,
  claim_reference text,
  policyholder_alias text,
  is_sample boolean not null default false,
  runtime_mode text not null default 'pending',
  review_status text not null default 'pending',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Case documents (private storage path references)
create table if not exists public.case_documents (
  id text primary key,
  case_id text not null references public.cases(id) on delete cascade,
  owner_id uuid references auth.users(id) on delete cascade,
  original_filename text not null,
  storage_path text not null,
  mime_type text not null default 'application/pdf',
  file_size bigint not null default 0,
  page_count integer not null default 0,
  document_type text not null default 'unknown',
  classification_confidence text not null default 'low',
  classification_indicators jsonb not null default '[]'::jsonb,
  classification_indicator_count integer not null default 0,
  extraction_status text not null default 'extracted',
  warnings jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 4. Extracted facts with source provenance
create table if not exists public.case_facts (
  id text primary key,
  case_id text not null references public.cases(id) on delete cascade,
  field_key text not null,
  value_json jsonb,
  source_document_id text,
  source_page integer,
  source_excerpt text,
  verification_status text not null default 'ai_extracted',
  confidence text not null default 'medium',
  unique (case_id, field_key)
);

-- 5. Audit runs & agent events (no private chain-of-thought stored)
create table if not exists public.audit_runs (
  id uuid primary key default gen_random_uuid(),
  case_id text not null references public.cases(id) on delete cascade,
  status text not null,
  model_identifier text,
  runtime_mode text not null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  error_code text
);

create table if not exists public.agent_events (
  id text primary key,
  audit_run_id uuid references public.audit_runs(id) on delete cascade,
  case_id text not null references public.cases(id) on delete cascade,
  sequence_number integer not null,
  tool_name text not null,
  status text not null,
  safe_action_summary text not null default '',
  duration_ms integer,
  created_at timestamptz not null default now()
);

-- 6. Audit findings
create table if not exists public.findings (
  id text not null,
  case_id text not null references public.cases(id) on delete cascade,
  title text not null,
  category text not null,
  status text not null,
  amount_inr numeric(14, 2),
  explanation text not null,
  supporting_evidence jsonb not null default '[]'::jsonb,
  counter_evidence jsonb not null default '[]'::jsonb,
  confidence_category text not null default 'medium',
  recommended_action text,
  reviewed boolean not null default false,
  primary key (case_id, id)
);

-- 7. CoverTrace Connect — People profiles
create table if not exists public.case_people (
  id text primary key,
  case_id text not null references public.cases(id) on delete cascade,
  display_name text not null,
  role text not null,
  preferred_language text not null check (preferred_language in ('en', 'hi', 'mr')),
  communication_purpose text not null,
  preferred_tone text not null,
  optional_gender text,
  optional_pronouns text,
  optional_honorific text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. CoverTrace Connect — Communication drafts
create table if not exists public.communication_drafts (
  id text primary key,
  case_id text not null references public.cases(id) on delete cascade,
  person_id text not null references public.case_people(id) on delete cascade,
  language text not null check (language in ('en', 'hi', 'mr')),
  purpose text not null,
  tone text not null,
  subject text not null,
  body text not null,
  linked_finding_ids jsonb not null default '[]'::jsonb,
  validation_status text not null default 'verified',
  review_status text not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security on every table
alter table public.profiles enable row level security;
alter table public.cases enable row level security;
alter table public.case_documents enable row level security;
alter table public.case_facts enable row level security;
alter table public.audit_runs enable row level security;
alter table public.agent_events enable row level security;
alter table public.findings enable row level security;
alter table public.case_people enable row level security;
alter table public.communication_drafts enable row level security;

-- RLS Policies (strict ownership; only synthetic sample cases are publicly readable)
create policy "profiles_self_select" on public.profiles for select using (auth.uid() = id);
create policy "profiles_self_upsert" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles_self_update" on public.profiles for update using (auth.uid() = id);

create policy "cases_owner_or_sample_select" on public.cases for select using (owner_id = auth.uid() or is_sample = true);
create policy "cases_owner_insert" on public.cases for insert with check (owner_id = auth.uid());
create policy "cases_owner_update" on public.cases for update using (owner_id = auth.uid());
create policy "cases_owner_delete" on public.cases for delete using (owner_id = auth.uid());

create policy "docs_owner_or_sample" on public.case_documents for select using (
  exists (select 1 from public.cases c where c.id = case_id and (c.owner_id = auth.uid() or c.is_sample = true))
);
create policy "docs_owner_write" on public.case_documents for all using (
  exists (select 1 from public.cases c where c.id = case_id and c.owner_id = auth.uid())
);

create policy "facts_owner_or_sample" on public.case_facts for select using (
  exists (select 1 from public.cases c where c.id = case_id and (c.owner_id = auth.uid() or c.is_sample = true))
);
create policy "facts_owner_write" on public.case_facts for all using (
  exists (select 1 from public.cases c where c.id = case_id and c.owner_id = auth.uid())
);

create policy "findings_owner_or_sample" on public.findings for select using (
  exists (select 1 from public.cases c where c.id = case_id and (c.owner_id = auth.uid() or c.is_sample = true))
);
create policy "people_owner_or_sample" on public.case_people for select using (
  exists (select 1 from public.cases c where c.id = case_id and (c.owner_id = auth.uid() or c.is_sample = true))
);
create policy "drafts_owner_or_sample" on public.communication_drafts for select using (
  exists (select 1 from public.cases c where c.id = case_id and (c.owner_id = auth.uid() or c.is_sample = true))
);

-- Private storage buckets (access via signed URLs or server-side secret key only)
insert into storage.buckets (id, name, public)
values ('covertrace-documents', 'covertrace-documents', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('covertrace-exports', 'covertrace-exports', false)
on conflict (id) do nothing;
