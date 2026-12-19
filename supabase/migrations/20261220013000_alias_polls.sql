
-- Alias Polls MVP

-- 1. Polls are attached to existing community posts.
create table if not exists public.post_polls (
  post_id uuid primary key
    references public.posts(id) on delete cascade,
  options text[] not null,
  created_at timestamptz not null default now(),

  constraint post_polls_option_count
    check (cardinality(options) between 2 and 4)
);

-- 2. One vote per account per poll.
create table if not exists public.post_poll_votes (
  poll_id uuid not null
    references public.post_polls(post_id) on delete cascade,
  user_id uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  option_index smallint not null
    check (option_index between 0 and 3),
  created_at timestamptz not null default now(),

  primary key (poll_id, user_id)
);

create index if not exists post_poll_votes_poll_option_idx
  on public.post_poll_votes (poll_id, option_index);

-- 3. Enable Row Level Security.
alter table public.post_polls enable row level security;
alter table public.post_poll_votes enable row level security;

revoke all on public.post_polls
  from public, anon, authenticated;

revoke all on public.post_poll_votes
  from public, anon, authenticated;

-- 4. Anyone can read polls attached to published posts.
create policy "Anyone can read polls on published posts"
on public.post_polls
for select to anon, authenticated
using (
  exists (
    select 1
    from public.posts p
    where p.id = post_polls.post_id
      and p.status = 'published'
  )
);

grant select (post_id, options, created_at)
  on public.post_polls to anon, authenticated;

-- 5. Only invited, active anonymous students can create polls.
create policy "Invited anonymous users can create polls"
on public.post_polls
for insert to authenticated
with check (
  coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false)
  and (select public.alias_has_active_invite())
  and not (select public.alias_user_is_suspended())
  and exists (
    select 1
    from public.posts p
    where p.id = post_polls.post_id
      and p.author_id = (select auth.uid())
      and p.status = 'published'
  )
);

grant insert (post_id, options)
  on public.post_polls to authenticated;

-- 6. Students can only read their own individual vote.
create policy "Users can read their own poll votes"
on public.post_poll_votes
for select to authenticated
using (user_id = (select auth.uid()));

grant select (poll_id, user_id, option_index, created_at)
  on public.post_poll_votes to authenticated;

-- 7. One valid vote per invited anonymous student.
create policy "Invited anonymous users can vote on polls"
on public.post_poll_votes
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false)
  and (select public.alias_has_active_invite())
  and not (select public.alias_user_is_suspended())
  and exists (
    select 1
    from public.post_polls pp
    join public.posts p on p.id = pp.post_id
    where pp.post_id = post_poll_votes.poll_id
      and p.status = 'published'
      and post_poll_votes.option_index >= 0
      and post_poll_votes.option_index < cardinality(pp.options)
  )
);

grant insert (poll_id, option_index)
  on public.post_poll_votes to authenticated;

-- 8. Return aggregate poll results without exposing voter identities.
create or replace function public.get_post_poll_results(
  p_post_ids uuid[]
)
returns table (
  post_id uuid,
  option_index smallint,
  option_text text,
  vote_count bigint,
  my_vote boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    pp.post_id,
    (opt.ordinality - 1)::smallint,
    opt.option_text,
    count(v.user_id)::bigint,
    coalesce(bool_or(v.user_id = (select auth.uid())), false)
  from public.post_polls pp
  join public.posts p
    on p.id = pp.post_id
  cross join lateral
    unnest(pp.options) with ordinality
    as opt(option_text, ordinality)
  left join public.post_poll_votes v
    on v.poll_id = pp.post_id
   and v.option_index = (opt.ordinality - 1)::smallint
  where p.status = 'published'
    and pp.post_id = any(
      coalesce(p_post_ids, '{}'::uuid[])
    )
  group by
    pp.post_id,
    opt.ordinality,
    opt.option_text
  order by
    pp.post_id,
    opt.ordinality;
$$;

revoke all on function public.get_post_poll_results(uuid[])
  from public;

grant execute on function public.get_post_poll_results(uuid[])
  to anon, authenticated;

notify pgrst, 'reload schema';
