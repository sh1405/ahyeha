-- =====================================================================
-- منصة «أحيها» — قاعدة البيانات المشتركة
-- شغّليه مرة واحدة من Supabase ← SQL Editor ← New query ← Run
-- آمن لإعادة التشغيل (لا يحذف بيانات موجودة)
-- =====================================================================

-- 1) دالة التحقق من الإدارة (إيميل الإدارة فقط)
create or replace function public.ah_is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from auth.users
    where id = auth.uid()
      and lower(email) = 'foooz1448@gmail.com'
      and email_confirmed_at is not null
  );
$$;

-- 2) ملفات الأعضاء (تُنشأ تلقائيًا عند التسجيل)
create table if not exists public.ah_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text,
  hide_public boolean default false,
  created_at timestamptz default now()
);

create or replace function public.ah_handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.ah_profiles (id, email, name, hide_public)
  values (new.id, lower(new.email),
          coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)),
          coalesce((new.raw_user_meta_data->>'hide_public')::boolean, false))
  on conflict (id) do nothing;
  return new;
end; $$;

drop trigger if exists ah_on_auth_user_created on auth.users;
create trigger ah_on_auth_user_created after insert on auth.users
  for each row execute function public.ah_handle_new_user();

-- ملفات للحسابات الموجودة سابقًا
insert into public.ah_profiles (id, email, name)
select id, lower(email), coalesce(raw_user_meta_data->>'name', split_part(email,'@',1))
from auth.users on conflict (id) do nothing;

-- 3) السنن المرسلة (قيد المراجعة / بانتظار تعديل / معتمدة / مرفوضة / محذوفة)
create table if not exists public.ah_submissions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null default auth.uid(),
  owner_email text,
  title text not null,
  source text not null,
  hadith text not null,
  how_to text not null,
  condition text,
  creator text,
  country text,
  hide_name boolean default false,
  status text not null default 'pending'
    check (status in ('pending','needs_edit','approved','rejected','deleted')),
  previous_status text,
  admin_note text,
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 4) حلقات السلاسل (تغذي السلسلة وخريطة العالم)
create table if not exists public.ah_chain_nodes (
  id uuid primary key default gen_random_uuid(),
  sunnah_id text not null,
  parent_id uuid references public.ah_chain_nodes(id) on delete set null,
  owner_id uuid references auth.users(id) on delete set null default auth.uid(),
  name text,
  hide_name boolean default false,
  country text,
  is_root boolean default false,
  created_at timestamptz default now()
);
create index if not exists ah_chain_nodes_sunnah_idx on public.ah_chain_nodes(sunnah_id);

-- 5) الرسائل بين الإدارة والعضو
create table if not exists public.ah_messages (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references auth.users(id) on delete cascade, -- null = رسالة لجميع الأعضاء
  submission_id uuid references public.ah_submissions(id) on delete cascade,
  sender text not null check (sender in ('admin','member')),
  subject text,
  body text not null,
  read_by_member boolean default false,
  read_by_admin boolean default false,
  created_at timestamptz default now()
);

-- 6) سلاسل الصدقة الجارية
create table if not exists public.ah_legacy (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null default auth.uid(),
  loved_one text not null,
  sunnah text not null,
  count int default 1,
  created_at timestamptz default now()
);

-- 7) عدّاد السنن قيد المراجعة للزوار (رقم فقط)
create or replace function public.ah_pending_count()
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from public.ah_submissions where status = 'pending';
$$;

-- 8) الصلاحيات (RLS)
alter table public.ah_profiles    enable row level security;
alter table public.ah_submissions enable row level security;
alter table public.ah_chain_nodes enable row level security;
alter table public.ah_messages    enable row level security;
alter table public.ah_legacy      enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.ah_submissions, public.ah_chain_nodes, public.ah_legacy to anon;
grant select, insert, update, delete on public.ah_profiles, public.ah_submissions,
  public.ah_chain_nodes, public.ah_messages, public.ah_legacy to authenticated;
grant execute on function public.ah_is_admin(), public.ah_pending_count() to anon, authenticated;

-- الملفات
drop policy if exists ah_profiles_select on public.ah_profiles;
create policy ah_profiles_select on public.ah_profiles for select
  using (id = auth.uid() or public.ah_is_admin());
drop policy if exists ah_profiles_update on public.ah_profiles;
create policy ah_profiles_update on public.ah_profiles for update
  using (id = auth.uid()) with check (id = auth.uid());

-- السنن: الكل يرى المعتمد، العضو يرى سننه، الإدارة ترى كل شيء
drop policy if exists ah_sub_select on public.ah_submissions;
create policy ah_sub_select on public.ah_submissions for select
  using (status = 'approved' or owner_id = auth.uid() or public.ah_is_admin());
drop policy if exists ah_sub_insert on public.ah_submissions;
create policy ah_sub_insert on public.ah_submissions for insert to authenticated
  with check (owner_id = auth.uid() and status = 'pending');
drop policy if exists ah_sub_member_update on public.ah_submissions;
create policy ah_sub_member_update on public.ah_submissions for update to authenticated
  using (owner_id = auth.uid() and status in ('pending','needs_edit'))
  with check (owner_id = auth.uid() and status = 'pending');
drop policy if exists ah_sub_admin_update on public.ah_submissions;
create policy ah_sub_admin_update on public.ah_submissions for update to authenticated
  using (public.ah_is_admin()) with check (public.ah_is_admin());
drop policy if exists ah_sub_admin_delete on public.ah_submissions;
create policy ah_sub_admin_delete on public.ah_submissions for delete to authenticated
  using (public.ah_is_admin());

-- الحلقات: عامة للقراءة، العضو يضيف حلقته، الإدارة تضيف وتحذف
drop policy if exists ah_nodes_select on public.ah_chain_nodes;
create policy ah_nodes_select on public.ah_chain_nodes for select using (true);
drop policy if exists ah_nodes_insert on public.ah_chain_nodes;
create policy ah_nodes_insert on public.ah_chain_nodes for insert to authenticated
  with check (owner_id = auth.uid() or public.ah_is_admin());
drop policy if exists ah_nodes_admin_delete on public.ah_chain_nodes;
create policy ah_nodes_admin_delete on public.ah_chain_nodes for delete to authenticated
  using (public.ah_is_admin());

-- الرسائل: بين العضو والإدارة فقط
drop policy if exists ah_msg_select on public.ah_messages;
create policy ah_msg_select on public.ah_messages for select to authenticated
  using (member_id = auth.uid() or member_id is null or public.ah_is_admin());
drop policy if exists ah_msg_insert on public.ah_messages;
create policy ah_msg_insert on public.ah_messages for insert to authenticated
  with check (public.ah_is_admin() or (sender = 'member' and member_id = auth.uid()));
drop policy if exists ah_msg_update on public.ah_messages;
create policy ah_msg_update on public.ah_messages for update to authenticated
  using (member_id = auth.uid() or public.ah_is_admin());

-- الصدقة الجارية
drop policy if exists ah_legacy_select on public.ah_legacy;
create policy ah_legacy_select on public.ah_legacy for select using (true);
drop policy if exists ah_legacy_insert on public.ah_legacy;
create policy ah_legacy_insert on public.ah_legacy for insert to authenticated
  with check (owner_id = auth.uid());
drop policy if exists ah_legacy_admin_delete on public.ah_legacy;
create policy ah_legacy_admin_delete on public.ah_legacy for delete to authenticated
  using (public.ah_is_admin());

-- 9) التحديث الفوري في كل الأجهزة
do $$
declare t text;
begin
  foreach t in array array['ah_submissions','ah_chain_nodes','ah_messages','ah_legacy'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
