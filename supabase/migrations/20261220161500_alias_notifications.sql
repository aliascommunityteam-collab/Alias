-- Alias notifications: engagement and moderation/account events.
-- Notifications are written only by trusted database triggers and readable only by their recipient.

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in (
    'post_like', 'post_comment',
    'post_hidden', 'post_removed', 'post_restored',
    'comment_hidden', 'comment_removed', 'comment_restored',
    'account_suspended', 'account_banned', 'account_restored'
  )),
  title text not null,
  body text not null,
  post_id uuid references public.posts(id) on delete set null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists notifications_recipient_created_idx
  on public.notifications (recipient_id, created_at desc);
create index if not exists notifications_unread_idx
  on public.notifications (recipient_id, created_at desc)
  where read_at is null;

alter table public.notifications enable row level security;
revoke all on public.notifications from public, anon, authenticated;
grant select (id, type, title, body, post_id, created_at, read_at)
  on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

drop policy if exists "Users can read their own notifications" on public.notifications;
create policy "Users can read their own notifications"
on public.notifications for select to authenticated
using (recipient_id = (select auth.uid()));

drop policy if exists "Users can mark their own notifications as read" on public.notifications;
create policy "Users can mark their own notifications as read"
on public.notifications for update to authenticated
using (recipient_id = (select auth.uid()))
with check (recipient_id = (select auth.uid()));

create or replace function private.alias_notify_post_like()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient_id uuid;
  v_nickname text;
begin
  if new.reaction is distinct from 'like' then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.reaction = 'like' then
    return new;
  end if;

  select p.author_id into v_recipient_id
  from public.posts p
  where p.id = new.post_id and p.status = 'published';

  if v_recipient_id is null or v_recipient_id = new.author_id then
    return new;
  end if;

  select pp.nickname into v_nickname
  from public.private_profiles pp
  where pp.user_id = new.author_id;

  insert into public.notifications (recipient_id, type, title, body, post_id)
  values (
    v_recipient_id,
    'post_like',
    'New like',
    coalesce(v_nickname, 'Someone') || ' liked your post.',
    new.post_id
  );

  return new;
end;
$$;

create or replace function private.alias_notify_post_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient_id uuid;
  v_nickname text;
begin
  select p.author_id into v_recipient_id
  from public.posts p
  where p.id = new.post_id and p.status = 'published';

  if v_recipient_id is null or v_recipient_id = new.author_id then
    return new;
  end if;

  select pp.nickname into v_nickname
  from public.private_profiles pp
  where pp.user_id = new.author_id;

  insert into public.notifications (recipient_id, type, title, body, post_id)
  values (
    v_recipient_id,
    'post_comment',
    'New comment',
    coalesce(v_nickname, 'Someone') || ' commented on your post: ' || left(btrim(new.content), 140),
    new.post_id
  );

  return new;
end;
$$;

create or replace function private.alias_notify_content_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type text;
  v_title text;
  v_body text;
  v_post_id uuid;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  if tg_table_name = 'posts' then
    v_post_id := new.id;
    if new.status = 'hidden' then
      v_type := 'post_hidden';
      v_title := 'Your post was hidden';
      v_body := 'A moderator hid your post. Please review the community rules.';
    elsif new.status = 'removed' then
      v_type := 'post_removed';
      v_title := 'Your post was removed';
      v_body := 'A moderator removed your post. Please review the community rules.';
    elsif new.status = 'published' then
      v_type := 'post_restored';
      v_title := 'Your post was restored';
      v_body := 'Your post is visible in the community feed again.';
    else
      return new;
    end if;
  elsif tg_table_name = 'comments' then
    v_post_id := new.post_id;
    if new.status = 'hidden' then
      v_type := 'comment_hidden';
      v_title := 'Your comment was hidden';
      v_body := 'A moderator hid your comment. Please review the community rules.';
    elsif new.status = 'removed' then
      v_type := 'comment_removed';
      v_title := 'Your comment was removed';
      v_body := 'A moderator removed your comment. Please review the community rules.';
    elsif new.status = 'published' then
      v_type := 'comment_restored';
      v_title := 'Your comment was restored';
      v_body := 'Your comment is visible again.';
    else
      return new;
    end if;
  else
    return new;
  end if;

  if new.author_id is not null then
    insert into public.notifications (recipient_id, type, title, body, post_id)
    values (new.author_id, v_type, v_title, v_body, v_post_id);
  end if;

  return new;
end;
$$;

create or replace function private.alias_notify_account_moderation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type text;
  v_title text;
  v_body text;
begin
  if new.target_user_id is null then
    return new;
  end if;

  if new.action = 'account_suspended' then
    v_type := 'account_suspended';
    v_title := 'Your account was suspended';
    v_body := 'Your account has been temporarily suspended. Reason: ' || coalesce(nullif(new.detail, ''), 'Please review the community rules.');
  elsif new.action = 'account_banned' then
    v_type := 'account_banned';
    v_title := 'Your account was banned';
    v_body := 'Your account has been restricted indefinitely. Reason: ' || coalesce(nullif(new.detail, ''), 'Please review the community rules.');
  elsif new.action = 'access_restored' then
    v_type := 'account_restored';
    v_title := 'Your account access was restored';
    v_body := 'Your account restrictions have been lifted. You can participate in Alias again.';
  else
    return new;
  end if;

  insert into public.notifications (recipient_id, type, title, body)
  values (new.target_user_id, v_type, v_title, v_body);

  return new;
end;
$$;

revoke all on function private.alias_notify_post_like() from public, anon, authenticated;
revoke all on function private.alias_notify_post_comment() from public, anon, authenticated;
revoke all on function private.alias_notify_content_status() from public, anon, authenticated;
revoke all on function private.alias_notify_account_moderation() from public, anon, authenticated;

drop trigger if exists alias_notify_post_like on public.likes;
create trigger alias_notify_post_like
after insert or update of reaction on public.likes
for each row execute function private.alias_notify_post_like();

drop trigger if exists alias_notify_post_comment on public.comments;
create trigger alias_notify_post_comment
after insert on public.comments
for each row execute function private.alias_notify_post_comment();

drop trigger if exists alias_notify_posts_status on public.posts;
create trigger alias_notify_posts_status
after update of status on public.posts
for each row execute function private.alias_notify_content_status();

drop trigger if exists alias_notify_comments_status on public.comments;
create trigger alias_notify_comments_status
after update of status on public.comments
for each row execute function private.alias_notify_content_status();

drop trigger if exists alias_notify_account_moderation on private.alias_moderation_audit;
create trigger alias_notify_account_moderation
after insert on private.alias_moderation_audit
for each row execute function private.alias_notify_account_moderation();

notify pgrst, 'reload schema';