
-- =========================================
-- GAPFINDER AI DATABASE
-- Supabase PostgreSQL + pgvector
-- Gemini Embeddings: 768 dimensions
-- =========================================

-- 1. Enable vector extension
create extension if not exists vector;

-- =========================================
-- 2. STUDY NOTES TABLE
-- =========================================

create table if not exists public.study_notes (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    filename text not null,
    created_at timestamptz default now()
);

-- =========================================
-- 3. STUDY CHUNKS TABLE
-- =========================================

create table if not exists public.study_chunks (
    id bigserial primary key,
    user_id uuid not null references auth.users(id) on delete cascade,
    note_id uuid not null references public.study_notes(id) on delete cascade,
    content text not null,
    embedding vector(768),
    created_at timestamptz default now()
);

-- =========================================
-- 4. ENABLE ROW LEVEL SECURITY
-- =========================================

alter table public.study_notes enable row level security;
alter table public.study_chunks enable row level security;

-- =========================================
-- 5. STUDY NOTES POLICIES
-- =========================================

drop policy if exists "Users manage their own notes"
on public.study_notes;

create policy "Users manage their own notes"
on public.study_notes
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- =========================================
-- 6. STUDY CHUNKS POLICIES
-- =========================================

drop policy if exists "Users manage their own chunks"
on public.study_chunks;

create policy "Users manage their own chunks"
on public.study_chunks
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- =========================================
-- 7. VECTOR SEARCH FUNCTION
-- =========================================

create or replace function public.match_study_chunks(
    query_embedding vector(768),
    match_count int default 6
)
returns table (
    id bigint,
    content text,
    similarity float
)
language sql
stable
as $$
    select
        study_chunks.id,
        study_chunks.content,
        1 - (
            study_chunks.embedding <=> query_embedding
        ) as similarity
    from public.study_chunks
    where
        study_chunks.user_id = auth.uid()
        and study_chunks.embedding is not null
    order by
        study_chunks.embedding <=> query_embedding
    limit greatest(match_count, 1);
$$;

-- =========================================
-- 8. INDEX FOR VECTOR SEARCH
-- =========================================

create index if not exists study_chunks_embedding_idx
on public.study_chunks
using hnsw (embedding vector_cosine_ops);

-- =========================================
-- 9. INDEX FOR USER LOOKUPS
-- =========================================

create index if not exists study_notes_user_id_idx
on public.study_notes(user_id);

create index if not exists study_chunks_user_id_idx
on public.study_chunks(user_id);

-- =========================================
-- GAPFINDER AI DATABASE READY
-- =========================================
