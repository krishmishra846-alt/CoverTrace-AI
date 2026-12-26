-- CoverTrace AI — Migration 003: Mandatory AAL2 MFA RLS & Gemini Usage/Rate-Limit Tables
-- Non-destructive additive security migration.

-- 1. Enforce AAL2 as a RESTRICTIVE policy on all Real Workspace private data tables.
-- Note: Demo cases (is_sample = true AND workspace_mode = 'demo') remain readable without AAL2.
-- PostgreSQL evaluates RESTRICTIVE policies with AND alongside existing PERMISSIVE policies.

create policy "cases_require_aal2_for_real"
  on public.cases
  as restrictive
  for all
  using (
    (workspace_mode = 'demo' and is_sample = true)
    or (
      workspace_mode = 'real'
      and owner_id = auth.uid()
      and (select auth.jwt()->>'aal') = 'aal2'
    )
  )
  with check (
    workspace_mode = 'real'
    and owner_id = auth.uid()
    and (select auth.jwt()->>'aal') = 'aal2'
  );

create policy "docs_require_aal2_for_real"
  on public.case_documents
  as restrictive
  for all
  using (
    exists (
      select 1 from public.cases c
      where c.id = case_id
        and (
          (c.workspace_mode = 'demo' and c.is_sample = true)
          or (c.workspace_mode = 'real' and c.owner_id = auth.uid() and (select auth.jwt()->>'aal') = 'aal2')
        )
    )
  )
  with check (
    exists (
      select 1 from public.cases c
      where c.id = case_id
        and c.workspace_mode = 'real'
        and c.owner_id = auth.uid()
        and (select auth.jwt()->>'aal') = 'aal2'
    )
  );

create policy "facts_require_aal2_for_real"
  on public.case_facts
  as restrictive
  for all
  using (
    exists (
      select 1 from public.cases c
      where c.id = case_id
        and (
          (c.workspace_mode = 'demo' and c.is_sample = true)
          or (c.workspace_mode = 'real' and c.owner_id = auth.uid() and (select auth.jwt()->>'aal') = 'aal2')
        )
    )
  )
  with check (
    exists (
      select 1 from public.cases c
      where c.id = case_id
        and c.workspace_mode = 'real'
        and c.owner_id = auth.uid()
        and (select auth.jwt()->>'aal') = 'aal2'
    )
  );

create policy "findings_require_aal2_for_real"
  on public.findings
  as restrictive
  for all
  using (
    exists (
      select 1 from public.cases c
      where c.id = case_id
        and (
          (c.workspace_mode = 'demo' and c.is_sample = true)
          or (c.workspace_mode = 'real' and c.owner_id = auth.uid() and (select auth.jwt()->>'aal') = 'aal2')
        )
    )
  );

create policy "people_require_aal2_for_real"
  on public.case_people
  as restrictive
  for all
  using (
    exists (
      select 1 from public.cases c
      where c.id = case_id
        and (
          (c.workspace_mode = 'demo' and c.is_sample = true)
          or (c.workspace_mode = 'real' and c.owner_id = auth.uid() and (select auth.jwt()->>'aal') = 'aal2')
        )
    )
  );

create policy "drafts_require_aal2_for_real"
  on public.communication_drafts
  as restrictive
  for all
  using (
    exists (
      select 1 from public.cases c
      where c.id = case_id
        and (
          (c.workspace_mode = 'demo' and c.is_sample = true)
          or (c.workspace_mode = 'real' and c.owner_id = auth.uid() and (select auth.jwt()->>'aal') = 'aal2')
        )
    )
  );

create policy "consent_require_aal2_for_real"
  on public.consent_records
  as restrictive
  for all
  using (
    exists (
      select 1 from public.cases c
      where c.id = case_id
        and c.owner_id = auth.uid()
        and (select auth.jwt()->>'aal') = 'aal2'
    )
  );

create policy "share_require_aal2_for_real"
  on public.share_links
  as restrictive
  for all
  using (
    exists (
      select 1 from public.cases c
      where c.id = case_id
        and c.owner_id = auth.uid()
        and (select auth.jwt()->>'aal') = 'aal2'
    )
  );

-- Storage RLS for private user documents bucket (owner folder + AAL2 required)
drop policy if exists "storage_real_docs_aal2" on storage.objects;
create policy "storage_real_docs_aal2"
  on storage.objects
  for all
  to authenticated
  using (
    bucket_id in ('covertrace-documents', 'covertrace-exports')
    and (storage.foldername(name))[1] = auth.uid()::text
    and (select auth.jwt()->>'aal') = 'aal2'
  )
  with check (
    bucket_id in ('covertrace-documents', 'covertrace-exports')
    and (storage.foldername(name))[1] = auth.uid()::text
    and (select auth.jwt()->>'aal') = 'aal2'
  );

-- 2. Sanitized Gemini usage & audit trail (NEVER stores API key, prompts, document text, or secrets)
create table if not exists public.gemini_usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id text,
  workspace_mode text not null check (workspace_mode in ('demo', 'guest', 'real')),
  case_id text,
  audit_run_id text,
  model_identifier text not null,
  request_type text not null,
  estimated_input_tokens integer not null default 0,
  actual_input_tokens integer not null default 0,
  actual_output_tokens integer not null default 0,
  response_status text not null,
  provider_error_code text,
  request_duration_ms integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.gemini_usage_events enable row level security;
create policy "usage_own_select_aal2" on public.gemini_usage_events
  for select using (
    user_id = auth.uid()::text
    and (select auth.jwt()->>'aal') = 'aal2'
  );

-- 3. Atomic PostgreSQL rate-limit bucket table + RPC for distributed limiting without Redis
create table if not exists public.rate_limit_buckets (
  bucket_key text primary key,
  count integer not null default 0,
  window_reset_at timestamptz not null
);

alter table public.rate_limit_buckets enable row level security;

create or replace function public.consume_rate_limit(
  p_bucket_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table(allowed boolean, current_count integer, retry_after_seconds integer)
language plpgsql
security definer
as $$
declare
  v_now timestamptz := now();
  v_reset timestamptz := v_now + make_interval(secs => p_window_seconds);
  v_count integer;
  v_bucket_reset timestamptz;
begin
  insert into public.rate_limit_buckets (bucket_key, count, window_reset_at)
  values (p_bucket_key, 1, v_reset)
  on conflict (bucket_key) do update
    set count = case
      when public.rate_limit_buckets.window_reset_at <= v_now then 1
      else public.rate_limit_buckets.count + 1
    end,
    window_reset_at = case
      when public.rate_limit_buckets.window_reset_at <= v_now then v_reset
      else public.rate_limit_buckets.window_reset_at
    end
  returning public.rate_limit_buckets.count, public.rate_limit_buckets.window_reset_at
  into v_count, v_bucket_reset;

  if v_count > p_limit then
    return query select false, v_count, greatest(1, ceil(extract(epoch from (v_bucket_reset - v_now)))::integer);
  else
    return query select true, v_count, 0;
  end if;
end;
$$;
