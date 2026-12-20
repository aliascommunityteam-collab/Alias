-- Alias profile pictures: private storage, accessible only to invited Alias members.

create table if not exists public.profile_avatars (
  user_id uuid primary key references auth.users(id) on delete cascade,
  avatar_path text not null,
  updated_at timestamptz not null default now(),
  constraint profile_avatars_path_belongs_to_user check (
    avatar_path ~ ('^' || user_id::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$')
  )
);

alter table public.profile_avatars enable row level security;
revoke all on public.profile_avatars from public, anon, authenticated;
grant select, insert, update, delete on public.profile_avatars to authenticated;

drop policy if exists "Invited members can view profile avatars" on public.profile_avatars;
create policy "Invited members can view profile avatars"
on public.profile_avatars for select to authenticated
using (
  public.alias_has_active_invite()
  and coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false)
  and exists (
    select 1 from public.private_profiles pp
    where pp.user_id = (select auth.uid())
  )
);

drop policy if exists "Users can insert their own profile avatar" on public.profile_avatars;
create policy "Users can insert their own profile avatar"
on public.profile_avatars for insert to authenticated
with check (
  user_id = (select auth.uid())
  and public.alias_has_active_invite()
  and coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false)
  and exists (
    select 1 from public.private_profiles pp
    where pp.user_id = (select auth.uid())
  )
);

drop policy if exists "Users can update their own profile avatar" on public.profile_avatars;
create policy "Users can update their own profile avatar"
on public.profile_avatars for update to authenticated
using (
  user_id = (select auth.uid())
  and public.alias_has_active_invite()
  and coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false)
  and exists (
    select 1 from public.private_profiles pp
    where pp.user_id = (select auth.uid())
  )
)
with check (
  user_id = (select auth.uid())
  and public.alias_has_active_invite()
  and coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false)
  and exists (
    select 1 from public.private_profiles pp
    where pp.user_id = (select auth.uid())
  )
);

drop policy if exists "Users can delete their own profile avatar" on public.profile_avatars;
create policy "Users can delete their own profile avatar"
on public.profile_avatars for delete to authenticated
using (
  user_id = (select auth.uid())
  and public.alias_has_active_invite()
  and coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false)
  and exists (
    select 1 from public.private_profiles pp
    where pp.user_id = (select auth.uid())
  )
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  false,
  307200,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Invited members can view Alias avatars" on storage.objects;
create policy "Invited members can view Alias avatars"
on storage.objects for select to authenticated
using (
  bucket_id = 'avatars'
  and public.alias_has_active_invite()
  and coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false)
  and exists (
    select 1 from public.private_profiles pp
    where pp.user_id = (select auth.uid())
  )
);

drop policy if exists "Users can upload their own Alias avatar" on storage.objects;
create policy "Users can upload their own Alias avatar"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and public.alias_has_active_invite()
  and coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false)
  and exists (
    select 1 from public.private_profiles pp
    where pp.user_id = (select auth.uid())
  )
);

drop policy if exists "Users can replace their own Alias avatar" on storage.objects;
create policy "Users can replace their own Alias avatar"
on storage.objects for update to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and public.alias_has_active_invite()
  and coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false)
  and exists (
    select 1 from public.private_profiles pp
    where pp.user_id = (select auth.uid())
  )
)
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and public.alias_has_active_invite()
  and coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false)
  and exists (
    select 1 from public.private_profiles pp
    where pp.user_id = (select auth.uid())
  )
);

drop policy if exists "Users can delete their own Alias avatar" on storage.objects;
create policy "Users can delete their own Alias avatar"
on storage.objects for delete to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and public.alias_has_active_invite()
  and coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false)
  and exists (
    select 1 from public.private_profiles pp
    where pp.user_id = (select auth.uid())
  )
);

notify pgrst, 'reload schema';