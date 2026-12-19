-- Alias admin dashboard: moderator-only directory, account actions and durable moderation history.
-- Keep private data in the private schema. The browser receives aliases and moderation metadata only.

create table if not exists private.alias_moderation_audit (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (action in (
    'post_hidden', 'post_removed', 'post_restored',
    'account_suspended', 'account_banned', 'access_restored',
    'report_resolved', 'report_dismissed', 'report_reopened'
  )),
  target_kind text not null check (target_kind in ('post', 'account', 'report')),
  target_id uuid not null,
  target_user_id uuid references auth.users(id) on delete set null,
  target_label text not null default '',
  detail text not null default '',
  created_at timestamptz not null default now()
);

alter table private.alias_moderation_audit enable row level security;
revoke all on private.alias_moderation_audit from public, anon, authenticated;
revoke all on sequence private.alias_moderation_audit_id_seq from public, anon, authenticated;

create index if not exists alias_moderation_audit_created_idx
  on private.alias_moderation_audit (created_at desc);
create index if not exists alias_moderation_audit_target_user_idx
  on private.alias_moderation_audit (target_user_id, created_at desc);

create or replace function private.alias_admin_audit_content_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action text;
  v_kind text;
  v_actor uuid := (select auth.uid());
begin
  if v_actor is null or new.status is not distinct from old.status then
    return new;
  end if;

  v_action := case new.status
    when 'hidden' then 'post_hidden'
    when 'removed' then 'post_removed'
    when 'published' then 'post_restored'
    else null
  end;
  if v_action is null then return new; end if;

  v_kind := case when tg_table_name = 'comments' then 'post' else 'post' end;
  insert into private.alias_moderation_audit
    (actor_id, action, target_kind, target_id, target_user_id, target_label, detail)
  values (
    v_actor,
    v_action,
    v_kind,
    new.id,
    new.author_id,
    coalesce(new.author_nickname, 'Anonymous student'),
    case when tg_table_name = 'comments'
      then 'Comment by ' || coalesce(new.author_nickname, 'Anonymous student')
      else 'Post by ' || coalesce(new.author_nickname, 'Anonymous student')
    end
  );
  return new;
end;
$$;

create or replace function private.alias_admin_audit_report_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action text;
  v_user_id uuid;
  v_actor uuid := (select auth.uid());
begin
  if v_actor is null or new.status is not distinct from old.status then
    return new;
  end if;

  if new.status = 'resolved' then
    v_action := 'report_resolved';
  elsif new.status = 'dismissed' then
    v_action := 'report_dismissed';
  elsif old.status in ('resolved', 'dismissed') and new.status in ('open', 'reviewing') then
    v_action := 'report_reopened';
  else
    return new;
  end if;

  if new.post_id is not null then
    select p.author_id into v_user_id from public.posts p where p.id = new.post_id;
  elsif new.comment_id is not null then
    select c.author_id into v_user_id from public.comments c where c.id = new.comment_id;
  end if;

  insert into private.alias_moderation_audit
    (actor_id, action, target_kind, target_id, target_user_id, target_label, detail)
  values (
    v_actor, v_action, 'report', new.id, v_user_id, new.reason,
    'Report status changed to ' || new.status
  );
  return new;
end;
$$;

create or replace function private.alias_admin_audit_suspension()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_alias text;
  v_action text;
  v_reason text;
  v_until timestamptz;
  v_actor uuid := (select auth.uid());
begin
  if v_actor is null then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  if tg_op = 'DELETE' then
    v_user_id := old.user_id;
    v_reason := old.reason;
    v_action := 'access_restored';
    select p.nickname into v_alias from public.private_profiles p where p.user_id = v_user_id;
    insert into private.alias_moderation_audit
      (actor_id, action, target_kind, target_id, target_user_id, target_label, detail)
    values (v_actor, v_action, 'account', v_user_id, v_user_id,
      coalesce(v_alias, 'Anonymous student'), coalesce(v_reason, 'Account access restored'));
    return old;
  end if;

  if tg_op = 'UPDATE'
    and old.suspended_until is not distinct from new.suspended_until
    and old.reason is not distinct from new.reason then
    return new;
  end if;

  v_user_id := new.user_id;
  v_reason := new.reason;
  v_until := new.suspended_until;
  v_action := case when v_until is null then 'account_banned' else 'account_suspended' end;
  select p.nickname into v_alias from public.private_profiles p where p.user_id = v_user_id;

  insert into private.alias_moderation_audit
    (actor_id, action, target_kind, target_id, target_user_id, target_label, detail)
  values (
    v_actor, v_action, 'account', v_user_id, v_user_id,
    coalesce(v_alias, 'Anonymous student'),
    coalesce(v_reason, case when v_until is null then 'Restricted indefinitely' else 'Temporary suspension' end)
  );
  return new;
end;
$$;

drop trigger if exists alias_admin_audit_posts on public.posts;
create trigger alias_admin_audit_posts
after update of status on public.posts
for each row execute function private.alias_admin_audit_content_status();

drop trigger if exists alias_admin_audit_comments on public.comments;
create trigger alias_admin_audit_comments
after update of status on public.comments
for each row execute function private.alias_admin_audit_content_status();

drop trigger if exists alias_admin_audit_reports on public.reports;
create trigger alias_admin_audit_reports
after update of status on public.reports
for each row execute function private.alias_admin_audit_report_status();

drop trigger if exists alias_admin_audit_suspensions on private.alias_suspensions;
create trigger alias_admin_audit_suspensions
after insert or update or delete on private.alias_suspensions
for each row execute function private.alias_admin_audit_suspension();

create or replace function private.alias_admin_manage_account(
  p_user_id uuid,
  p_action text,
  p_days integer default 7,
  p_reason text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from private.alias_moderators m where m.user_id = (select auth.uid())
  ) then
    raise exception 'Moderator access required.';
  end if;
  if p_user_id is null or p_user_id = (select auth.uid()) then
    raise exception 'A moderator cannot restrict their own account.';
  end if;
  if not exists (select 1 from public.private_profiles p where p.user_id = p_user_id) then
    raise exception 'Alias account not found.';
  end if;

  if p_action = 'restore' then
    delete from private.alias_suspensions where user_id = p_user_id;
    return found;
  elsif p_action = 'suspend' then
    if p_days is null or p_days < 1 or p_days > 365 then
      raise exception 'Suspension duration must be between 1 and 365 days.';
    end if;
    insert into private.alias_suspensions (user_id, reason, suspended_until, created_by)
    values (
      p_user_id,
      coalesce(nullif(btrim(p_reason), ''), 'Suspended by a moderator'),
      now() + make_interval(days => p_days),
      (select auth.uid())
    )
    on conflict (user_id) do update
      set reason = excluded.reason,
          suspended_until = excluded.suspended_until,
          created_by = excluded.created_by,
          created_at = now();
    return true;
  elsif p_action = 'ban' then
    insert into private.alias_suspensions (user_id, reason, suspended_until, created_by)
    values (
      p_user_id,
      coalesce(nullif(btrim(p_reason), ''), 'Restricted indefinitely by a moderator'),
      null,
      (select auth.uid())
    )
    on conflict (user_id) do update
      set reason = excluded.reason,
          suspended_until = null,
          created_by = excluded.created_by,
          created_at = now();
    return true;
  else
    raise exception 'Unsupported account action.';
  end if;
end;
$$;

create or replace function private.alias_admin_get_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_users jsonb;
  v_posts jsonb;
  v_comments jsonb;
  v_reports jsonb;
  v_history jsonb;
  v_totals jsonb;
begin
  if not exists (
    select 1 from private.alias_moderators m where m.user_id = (select auth.uid())
  ) then
    raise exception 'Moderator access required.';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', q.user_id::text,
    'alias', q.nickname,
    'joinedAt', q.joined_at,
    'lastActiveAt', q.last_sign_in_at,
    'status', case
      when q.suspended_at is null or (q.suspended_until is not null and q.suspended_until <= now()) then 'active'
      when q.suspended_until is null then 'banned'
      else 'suspended'
    end,
    'sanction', case when q.suspended_at is null then null else jsonb_build_object(
      'reason', q.suspension_reason,
      'at', q.suspended_at,
      'until', q.suspended_until
    ) end,
    'strikes', q.strikes
  ) order by q.joined_at desc), '[]'::jsonb)
  into v_users
  from (
    select
      pp.user_id,
      pp.nickname,
      au.created_at as joined_at,
      au.last_sign_in_at,
      s.created_at as suspended_at,
      s.reason as suspension_reason,
      s.suspended_until,
      (select count(*)::integer
       from private.alias_moderation_audit a
       where a.target_user_id = pp.user_id
         and a.action in ('account_suspended', 'account_banned')) as strikes
    from public.private_profiles pp
    join auth.users au on au.id = pp.user_id
    left join private.alias_suspensions s on s.user_id = pp.user_id
    order by au.created_at desc
    limit 1000
  ) q;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', q.id::text,
    'authorId', q.author_id::text,
    'category', q.category_key,
    'body', q.content,
    'attachment', case when q.gif_id is null then null else 'gif' end,
    'status', case q.status when 'published' then 'active' else q.status end,
    'createdAt', q.created_at,
    'likes', q.likes,
    'replies', q.replies
  ) order by q.created_at desc), '[]'::jsonb)
  into v_posts
  from (
    select
      p.id,
      p.author_id,
      case p.category
        when 'Confession' then 'confessions'
        when 'Story' then 'general'
        when 'School life' then 'campus'
        else 'questions'
      end as category_key,
      p.content,
      p.gif_id,
      p.status,
      p.created_at,
      (select count(*)::integer from public.likes l where l.post_id = p.id and l.reaction = 'like') as likes,
      (select count(*)::integer from public.comments c where c.post_id = p.id and c.status = 'published') as replies
    from public.posts p
    order by p.created_at desc
    limit 1000
  ) q;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', q.id::text,
    'authorId', q.author_id::text,
    'category', q.category_key,
    'body', q.content,
    'attachment', null,
    'status', case q.status when 'published' then 'active' else q.status end,
    'createdAt', q.created_at,
    'likes', 0,
    'replies', 0,
    'targetType', 'comment',
    'parentPostId', q.post_id::text
  ) order by q.created_at desc), '[]'::jsonb)
  into v_comments
  from (
    select
      c.id,
      c.author_id,
      c.post_id,
      c.content,
      c.status,
      c.created_at,
      case p.category
        when 'Confession' then 'confessions'
        when 'Story' then 'general'
        when 'School life' then 'campus'
        else 'questions'
      end as category_key
    from public.comments c
    join public.posts p on p.id = c.post_id
    where exists (select 1 from public.reports r where r.comment_id = c.id)
    order by c.created_at desc
    limit 1000
  ) q;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', q.id::text,
    'postId', q.parent_post_id::text,
    'targetId', q.target_id::text,
    'targetAuthorId', q.target_author_id::text,
    'targetType', q.target_type,
    'category', q.category_key,
    'reason', q.reason_text,
    'count', q.report_count,
    'createdAt', q.created_at,
    'status', q.status
  ) order by q.created_at desc), '[]'::jsonb)
  into v_reports
  from (
    select
      r.id,
      coalesce(r.post_id, c.post_id) as parent_post_id,
      coalesce(r.post_id, r.comment_id) as target_id,
      coalesce(c.author_id, p.author_id) as target_author_id,
      case when r.comment_id is null then 'post' else 'comment' end as target_type,
      case r.reason
        when 'spam' then 'spam'
        when 'threats' then 'threats'
        when 'inappropriate_content' then 'inappropriate'
        when 'bullying_harassment' then 'harassment'
        when 'personal_information' then 'personal_information'
        else 'other'
      end as category_key,
      coalesce(nullif(btrim(r.details), ''), case r.reason
        when 'spam' then 'Spam'
        when 'threats' then 'Threats or safety concern'
        when 'inappropriate_content' then 'Inappropriate content'
        when 'bullying_harassment' then 'Bullying or harassment'
        when 'personal_information' then 'Personal information'
        else 'Other'
      end) as reason_text,
      (select count(*)::integer
       from public.reports r2
       where r2.post_id is not distinct from r.post_id
         and r2.comment_id is not distinct from r.comment_id) as report_count,
      r.created_at,
      r.status
    from public.reports r
    left join public.comments c on c.id = r.comment_id
    left join public.posts p on p.id = coalesce(r.post_id, c.post_id)
    order by r.created_at desc
    limit 1000
  ) q;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', q.id::text,
    'at', q.created_at,
    'type', q.action,
    'actor', 'Moderator',
    'targetKind', q.target_kind,
    'targetId', q.target_id::text,
    'targetUserId', q.target_user_id::text,
    'detail', case when q.target_label = '' then q.detail else q.detail || ' · ' || q.target_label end
  ) order by q.created_at desc), '[]'::jsonb)
  into v_history
  from (
    select id, created_at, action, target_kind, target_id, target_user_id, target_label, detail
    from private.alias_moderation_audit
    order by created_at desc
    limit 1000
  ) q;

  select jsonb_build_object(
    'users', (select count(*)::integer from public.private_profiles),
    'posts', (select count(*)::integer from public.posts),
    'usersThisWeek', (select count(*)::integer from public.private_profiles where created_at >= now() - interval '7 days'),
    'postsThisWeek', (select count(*)::integer from public.posts where created_at >= now() - interval '7 days'),
    'suspendedUsers', (
      select count(*)::integer from private.alias_suspensions s
      where s.suspended_until is null or s.suspended_until > now()
    )
  ) into v_totals;

  return jsonb_build_object(
    'totals', v_totals,
    'users', v_users,
    'posts', v_posts,
    'comments', v_comments,
    'reports', v_reports,
    'history', v_history
  );
end;
$$;

revoke all on function private.alias_admin_audit_content_status() from public, anon, authenticated;
revoke all on function private.alias_admin_audit_report_status() from public, anon, authenticated;
revoke all on function private.alias_admin_audit_suspension() from public, anon, authenticated;
revoke all on function private.alias_admin_manage_account(uuid, text, integer, text) from public, anon, authenticated;
revoke all on function private.alias_admin_get_dashboard() from public, anon, authenticated;
grant execute on function private.alias_admin_manage_account(uuid, text, integer, text) to authenticated;
grant execute on function private.alias_admin_get_dashboard() to authenticated;
grant usage on schema private to authenticated;

create or replace function public.alias_admin_manage_account(
  p_user_id uuid,
  p_action text,
  p_days integer default 7,
  p_reason text default null
)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  select private.alias_admin_manage_account(p_user_id, p_action, p_days, p_reason);
$$;

create or replace function public.alias_admin_get_dashboard()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.alias_admin_get_dashboard();
$$;

revoke all on function public.alias_admin_manage_account(uuid, text, integer, text) from public, anon, authenticated;
revoke all on function public.alias_admin_get_dashboard() from public, anon, authenticated;
grant execute on function public.alias_admin_manage_account(uuid, text, integer, text) to authenticated;
grant execute on function public.alias_admin_get_dashboard() to authenticated;

notify pgrst, 'reload schema';
