
create table if not exists public.saved_posts (
  user_id uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  post_id uuid not null
    references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),

  primary key (user_id, post_id)
);

create index if not exists saved_posts_post_id_idx
  on public.saved_posts (post_id);

create index if not exists saved_posts_user_created_at_idx
  on public.saved_posts (user_id, created_at desc);

alter table public.saved_posts enable row level security;

revoke all on public.saved_posts from public, anon, authenticated;

-- Students can read only their own bookmarks.
create policy "Invited anonymous users can read their own saved posts"
on public.saved_posts
for select to authenticated
using (
  user_id = (select auth.uid())
  and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false)
  and (select private.alias_has_active_invite())
);

-- Students can bookmark published posts only.
create policy "Invited anonymous users can save published posts"
on public.saved_posts
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false)
  and (select private.alias_has_active_invite())
  and not (select private.alias_user_is_suspended())
  and exists (
    select 1
    from public.posts p
    where p.id = saved_posts.post_id
      and p.status = 'published'
  )
);

-- Students can remove their own bookmarks.
create policy "Invited anonymous users can remove their own saved posts"
on public.saved_posts
for delete to authenticated
using (
  user_id = (select auth.uid())
  and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false)
  and (select private.alias_has_active_invite())
);

-- Expose only the columns needed by the application.
grant select (post_id, created_at)
  on public.saved_posts to authenticated;

grant insert (post_id)
  on public.saved_posts to authenticated;

grant delete
  on public.saved_posts to authenticated;

notify pgrst, 'reload schema';
