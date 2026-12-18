-- Run this in your Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)
-- Sets up per-user authentication profiles, RPG state persistence,
-- and automatic removal of accounts inactive for > 1 month.

-- 1. User profiles table (tracks activity & disabled status)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  player_name text,
  is_disabled boolean not null default false,
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2. Per-user RPG state table
create table if not exists public.app_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.app_states enable row level security;

drop policy if exists "Users can manage own app_states" on public.app_states;
create policy "Users can manage own app_states"
  on public.app_states
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Delete accounts inactive for more than 1 month (cascades to profiles & app_states)
create or replace function public.cleanup_inactive_accounts()
returns integer
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  removed_count integer := 0;
begin
  with deleted as (
    delete from auth.users u
    where coalesce(
      (select p.last_active_at from public.profiles p where p.id = u.id),
      u.last_sign_in_at,
      u.created_at
    ) < now() - interval '1 month'
    returning u.id
  )
  select count(*) into removed_count from deleted;

  return removed_count;
end;
$$;

grant execute on function public.cleanup_inactive_accounts() to anon, authenticated;

-- 4. Clean up >1 month inactive accounts & auto-confirm new users on signup
create or replace function public.handle_before_user_signup()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  perform public.cleanup_inactive_accounts();

  -- Skip email confirmation so newly signed-up users enter the app immediately
  new.email_confirmed_at := coalesce(new.email_confirmed_at, now());

  return new;
end;
$$;

drop trigger if exists enforce_max_users_before_signup on auth.users;
drop trigger if exists cleanup_before_signup on auth.users;
create trigger cleanup_before_signup
  before insert on auth.users
  for each row
  execute function public.handle_before_user_signup();

-- 5. Automatically create a profile row when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  insert into public.profiles (id, email, player_name, last_active_at, created_at)
  values (
    new.id,
    coalesce(new.email, ''),
    nullif(trim(coalesce(new.raw_user_meta_data->>'player_name', '')), ''),
    now(),
    now()
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists create_profile_after_signup on auth.users;
create trigger create_profile_after_signup
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- 6. Authenticated RPC to record user activity and check if account is disabled
create or replace function public.touch_user_activity()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  disabled boolean := false;
begin
  update public.profiles
  set last_active_at = now()
  where id = auth.uid()
  returning is_disabled into disabled;

  return coalesce(disabled, false);
end;
$$;

grant execute on function public.touch_user_activity() to authenticated;

-- Optional: Clean up any old get_signup_status RPC if it exists
drop function if exists public.get_signup_status();
