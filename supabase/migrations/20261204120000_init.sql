-- Ingénova Doc. Document ACL is enforced when a passage is retrieved, not only in the UI.
-- Empty visible_teams / visible_roles means every team / every role. Admins always read.
-- anon has no grants. Ingestion uses the secret key after the route has checked the admin role.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists vector with schema extensions;

-- vector_cosine_ops lives in the extensions schema.
set search_path = public, extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role, supabase_auth_admin;

-- Fold accents so the lexical half of hybrid search matches "exécution" and "execution".
create or replace function public.fold_text(input text)
returns text
language sql
immutable
as $$
  select translate(
    lower(coalesce(input, '')),
    'àâäáéèêëíïîóôöúùûüçœæ',
    'aaaaeeeeiiioooouuucoa'
  )
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null,
  initials text not null,
  role text not null,
  team text not null,
  title text not null,
  constraint profiles_email_unique unique (email),
  constraint profiles_role_check check (role in ('admin', 'ingenieur', 'chef_projet', 'stagiaire')),
  constraint profiles_team_check check (team in ('structure', 'chantier', 'qualite', 'direction')),
  constraint profiles_initials_check check (char_length(initials) between 1 and 4)
);

create table public.collections (
  id uuid primary key,
  name text not null,
  short_name text not null,
  kind text not null,
  sync_label text not null,
  folder text not null,
  constraint collections_kind_check check (kind in ('sharepoint', 'folder', 'notion', 'upload'))
);

create table public.documents (
  id uuid primary key,
  collection_id uuid not null references public.collections (id) on delete restrict,
  code text not null,
  title text not null,
  version_label text not null,
  folder text not null,
  mime text not null,
  page_count integer not null default 0,
  status text not null,
  status_detail text,
  visible_teams text[] not null default '{}',
  visible_roles text[] not null default '{}',
  indexed_at timestamptz,
  constraint documents_code_unique unique (code),
  constraint documents_status_check check (status in ('indexed', 'indexing', 'unreadable', 'error')),
  constraint documents_page_count_check check (page_count >= 0)
);

-- Full extracted text is for re-indexing. Readers never select it: retrieval exposes chunks only.
create table public.document_bodies (
  document_id uuid primary key references public.documents (id) on delete cascade,
  extracted_text text not null
);

create table public.chunks (
  id uuid primary key,
  document_id uuid not null references public.documents (id) on delete cascade,
  page integer not null,
  section text not null,
  content text not null,
  token_count integer not null,
  embedding extensions.vector(384) not null,
  tsv tsvector generated always as (
    to_tsvector('simple', public.fold_text(section || ' ' || content))
  ) stored,
  constraint chunks_page_check check (page >= 1),
  constraint chunks_token_count_check check (token_count >= 0)
);

create table public.conversations (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  created_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  role text not null,
  content text not null,
  citations jsonb not null default '[]'::jsonb,
  meta jsonb,
  feedback text,
  created_at timestamptz not null default now(),
  constraint messages_role_check check (role in ('user', 'assistant')),
  constraint messages_feedback_check check (feedback is null or feedback in ('up', 'down'))
);

create table public.eval_questions (
  id uuid primary key,
  question text not null,
  persona_id uuid not null references public.profiles (id) on delete restrict,
  expected_codes text[] not null,
  expect_refusal boolean not null
);

create table public.eval_runs (
  id uuid primary key,
  ran_at timestamptz not null,
  hit_rate double precision not null,
  refusal_accuracy double precision not null,
  cases jsonb not null,
  constraint eval_runs_hit_rate_check check (hit_rate >= 0 and hit_rate <= 1),
  constraint eval_runs_refusal_check check (refusal_accuracy >= 0 and refusal_accuracy <= 1)
);

create table public.audit_events (
  id uuid primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  actor_name text not null,
  action text not null,
  detail text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

create index documents_collection_id_idx on public.documents (collection_id);
create index documents_status_idx on public.documents (status);
create index chunks_document_id_idx on public.chunks (document_id);
create index chunks_tsv_idx on public.chunks using gin (tsv);
create index chunks_embedding_idx on public.chunks using hnsw (embedding vector_cosine_ops);
create index conversations_user_id_idx on public.conversations (user_id, created_at desc);
create index messages_conversation_id_idx on public.messages (conversation_id, created_at);
create index audit_events_created_at_idx on public.audit_events (created_at desc);

-- ---------------------------------------------------------------------------
-- Identity and ACL helpers. security definer so policies can read profiles
-- and documents without recursing through their own RLS.
-- ---------------------------------------------------------------------------

create or replace function private.current_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = (select auth.uid())
$$;

create or replace function private.can_read_document(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.documents d
    join public.profiles p on p.id = (select auth.uid())
    where d.id = target
      and (
        p.role = 'admin'
        or (
          (cardinality(d.visible_teams) = 0 or p.team = any (d.visible_teams))
          and (cardinality(d.visible_roles) = 0 or p.role = any (d.visible_roles))
        )
      )
  )
$$;

revoke all on function private.current_role() from public, anon;
revoke all on function private.can_read_document(uuid) from public, anon;
grant execute on function private.current_role() to authenticated, service_role;
grant execute on function private.can_read_document(uuid) to authenticated, service_role;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, initials, role, team, title)
  values (
    new.id,
    new.email,
    coalesce(new.raw_app_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_app_meta_data ->> 'initials', '??'),
    coalesce(new.raw_app_meta_data ->> 'role', 'stagiaire'),
    coalesce(new.raw_app_meta_data ->> 'team', 'structure'),
    coalesce(new.raw_app_meta_data ->> 'title', 'Collaborateur')
  );
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;
grant execute on function private.handle_new_user() to supabase_auth_admin;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Hybrid retrieval. security invoker: RLS on chunks and documents still applies,
-- and can_read_document repeats the same rule inside the query.
create or replace function public.match_chunks(
  query_embedding extensions.vector(384),
  query_text text,
  match_count integer default 24
)
returns table (
  id uuid,
  document_id uuid,
  page integer,
  section text,
  content text,
  vector_score double precision,
  fts_score double precision,
  code text,
  title text,
  page_count integer,
  folder text,
  version_label text,
  visible_teams text[],
  visible_roles text[]
)
language sql
stable
set search_path = public, extensions
as $$
  with accessible as (
    select
      c.id, c.document_id, c.page, c.section, c.content, c.embedding, c.tsv,
      d.code, d.title, d.page_count, d.folder, d.version_label, d.visible_teams, d.visible_roles
    from public.chunks c
    join public.documents d on d.id = c.document_id
    where d.status = 'indexed'
      and private.can_read_document(d.id)
  ),
  scored as (
    select
      a.*,
      greatest(0, 1 - (a.embedding <=> query_embedding)) as vector_score,
      ts_rank_cd(a.tsv, plainto_tsquery('simple', public.fold_text(query_text))) as fts_raw
    from accessible a
  ),
  norm as (
    select greatest(coalesce(max(fts_raw), 0), 0) as max_fts from scored
  )
  select
    s.id,
    s.document_id,
    s.page,
    s.section,
    s.content,
    s.vector_score,
    case when norm.max_fts > 0 then s.fts_raw / norm.max_fts else 0 end as fts_score,
    s.code,
    s.title,
    s.page_count,
    s.folder,
    s.version_label,
    s.visible_teams,
    s.visible_roles
  from scored s
  cross join norm
  order by (
    0.65 * s.vector_score
    + 0.35 * (case when norm.max_fts > 0 then s.fts_raw / norm.max_fts else 0 end)
  ) desc
  limit greatest(1, least(match_count, 50))
$$;

revoke all on function public.match_chunks(extensions.vector, text, integer) from public, anon;
grant execute on function public.match_chunks(extensions.vector, text, integer) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

revoke all on table
  public.profiles,
  public.collections,
  public.documents,
  public.document_bodies,
  public.chunks,
  public.conversations,
  public.messages,
  public.eval_questions,
  public.eval_runs,
  public.audit_events
from public, anon;

grant select on table
  public.profiles,
  public.collections,
  public.documents,
  public.chunks,
  public.eval_questions
to authenticated;

grant select, insert, update, delete on table public.conversations to authenticated;
grant select, insert, update on table public.messages to authenticated;
grant select, insert on table public.eval_runs to authenticated;
grant select, insert on table public.audit_events to authenticated;

grant all on table
  public.profiles,
  public.collections,
  public.documents,
  public.document_bodies,
  public.chunks,
  public.conversations,
  public.messages,
  public.eval_questions,
  public.eval_runs,
  public.audit_events
to service_role;

alter table public.profiles enable row level security;
alter table public.collections enable row level security;
alter table public.documents enable row level security;
alter table public.document_bodies enable row level security;
alter table public.chunks enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.eval_questions enable row level security;
alter table public.eval_runs enable row level security;
alter table public.audit_events enable row level security;

alter table public.profiles force row level security;
alter table public.collections force row level security;
alter table public.documents force row level security;
alter table public.document_bodies force row level security;
alter table public.chunks force row level security;
alter table public.conversations force row level security;
alter table public.messages force row level security;
alter table public.eval_questions force row level security;
alter table public.eval_runs force row level security;
alter table public.audit_events force row level security;

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------

create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or (select private.current_role()) = 'admin'
  );

create policy collections_select on public.collections
  for select to authenticated
  using (
    (select private.current_role()) = 'admin'
    or exists (
      select 1
      from public.documents d
      where d.collection_id = collections.id
        and (select private.can_read_document(d.id))
    )
  );

create policy documents_select on public.documents
  for select to authenticated
  using ((select private.can_read_document(id)));

create policy chunks_select on public.chunks
  for select to authenticated
  using ((select private.can_read_document(document_id)));

create policy conversations_select on public.conversations
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy conversations_insert on public.conversations
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy conversations_update on public.conversations
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy conversations_delete on public.conversations
  for delete to authenticated
  using (user_id = (select auth.uid()));

create policy messages_select on public.messages
  for select to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.user_id = (select auth.uid())
    )
  );

create policy messages_insert on public.messages
  for insert to authenticated
  with check (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.user_id = (select auth.uid())
    )
  );

create policy messages_update on public.messages
  for update to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.user_id = (select auth.uid())
    )
  );

create policy eval_questions_select on public.eval_questions
  for select to authenticated
  using ((select private.current_role()) = 'admin');

create policy eval_runs_select on public.eval_runs
  for select to authenticated
  using ((select private.current_role()) = 'admin');

create policy eval_runs_insert on public.eval_runs
  for insert to authenticated
  with check ((select private.current_role()) = 'admin');

create policy audit_select on public.audit_events
  for select to authenticated
  using ((select private.current_role()) = 'admin');

create policy audit_insert on public.audit_events
  for insert to authenticated
  with check (actor_id is null or actor_id = (select auth.uid()));
