-- CoverTrace AI — Migration 002: Three-Workspace Architecture (demo / guest / real)
-- Safe, non-destructive additive migration preserving all existing tables and rows.

-- Extend public.cases with immutable workspace_mode, guest session hash, retention, and archive columns
alter table public.cases
  add column if not exists workspace_mode text not null default 'real'
    check (workspace_mode in ('demo', 'guest', 'real'));

alter table public.cases
  add column if not exists guest_session_hash text;

alter table public.cases
  add column if not exists expires_at timestamptz;

alter table public.cases
  add column if not exists archived_at timestamptz;

alter table public.cases
  add column if not exists retention_policy text not null default 'manual'
    check (retention_policy in ('immediate', '24h', '7d', 'manual'));

alter table public.cases
  add column if not exists acting_on_behalf boolean not null default false;

alter table public.cases
  add column if not exists consent_version text;

alter table public.cases
  add column if not exists consent_acknowledged_at timestamptz;

-- Extend public.profiles with role and phone
alter table public.profiles
  add column if not exists phone text;

alter table public.profiles
  add column if not exists role text not null default 'policyholder'
    check (role in ('policyholder', 'family_member', 'patient_support_volunteer'));

-- Extend public.case_documents with retention expiry
alter table public.case_documents
  add column if not exists expires_at timestamptz;

-- Consent records table (audit trail when acting on behalf of another person)
create table if not exists public.consent_records (
  id uuid primary key default gen_random_uuid(),
  case_id text not null references public.cases(id) on delete cascade,
  actor_user_id text not null,
  relationship_role text not null,
  consent_statement_version text not null,
  acknowledged_at timestamptz not null default now()
);

-- Read-only expiring share links architecture (token stored as SHA-256 hash only)
create table if not exists public.share_links (
  id uuid primary key default gen_random_uuid(),
  case_id text not null references public.cases(id) on delete cascade,
  token_hash text not null unique,
  permission_scope text not null default 'read_only',
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

-- Minimal deletion audit event (never stores document contents or PII)
create table if not exists public.deletion_audit_log (
  id uuid primary key default gen_random_uuid(),
  case_id text not null,
  workspace_mode text not null,
  deleted_by text not null,
  storage_purged boolean not null default true,
  deleted_at timestamptz not null default now()
);

-- Prevent accidental workspace_mode mutation after creation
create or replace function public.prevent_workspace_mode_change()
returns trigger as $$
begin
  if old.workspace_mode is distinct from new.workspace_mode then
    raise exception 'workspace_mode is immutable after case creation';
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_immutable_workspace_mode on public.cases;
create trigger trg_immutable_workspace_mode
  before update on public.cases
  for each row execute function public.prevent_workspace_mode_change();

-- Enable RLS on new tables
alter table public.consent_records enable row level security;
alter table public.share_links enable row level security;
alter table public.deletion_audit_log enable row level security;

create policy "consent_owner_select" on public.consent_records for select using (
  exists (select 1 from public.cases c where c.id = case_id and c.owner_id = auth.uid())
);
create policy "consent_owner_insert" on public.consent_records for insert with check (
  exists (select 1 from public.cases c where c.id = case_id and c.owner_id = auth.uid())
);

create policy "share_owner_manage" on public.share_links for all using (
  exists (select 1 from public.cases c where c.id = case_id and c.owner_id = auth.uid())
);

-- Separate private bucket for temporary guest uploads
insert into storage.buckets (id, name, public)
values ('covertrace-guest-uploads', 'covertrace-guest-uploads', false)
on conflict (id) do nothing;

-- Helpful indexes for ownership isolation, search, and expiry cleanup
create index if not exists idx_cases_mode_owner on public.cases (workspace_mode, owner_id);
create index if not exists idx_cases_guest_hash on public.cases (guest_session_hash) where workspace_mode = 'guest';
create index if not exists idx_cases_expires_at on public.cases (expires_at) where expires_at is not null;
