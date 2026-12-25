-- The blog's owner now needs a second step after the password: a code from an authenticator app, or a
-- device on which that code was entered before and which the owner chose to remember. The policies all
-- ask private.is_owner(), so this holds for the tables, the files and save_post alike.

create table private.trusted_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Of a random key that never leaves the device otherwise
  key_hash bytea not null unique,
  name text not null check (length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  used_at timestamptz not null default now()
);
create index trusted_devices_user_id_idx on private.trusted_devices (user_id);

-- Which sessions belong to such a device. Both kinds of rows go away with the session or the device.
create table private.trusted_sessions (
  session_id uuid primary key references auth.sessions (id) on delete cascade,
  device_id uuid not null references private.trusted_devices (id) on delete cascade
);
create index trusted_sessions_device_id_idx on private.trusted_sessions (device_id);

alter table private.trusted_devices enable row level security;
alter table private.trusted_sessions enable row level security;
revoke all on private.trusted_devices, private.trusted_sessions from public, anon, authenticated;

-- ---------------------------------------------------------------- Who is asking

-- The session of this request. Null once it was signed out, even while its token would still be accepted.
create function private.session_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from auth.sessions where id = (auth.jwt() ->> 'session_id')::uuid and user_id = auth.uid()
$$;

create function private.is_owner_account() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.blog_owners where user_id = auth.uid())
$$;

create function private.entered_code() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal' = 'aal2', false) and private.session_id() is not null
$$;

create or replace function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_owner_account() and (
    private.entered_code()
    or exists (
      select 1 from private.trusted_sessions s join private.trusted_devices d on d.id = s.device_id
      where s.session_id = private.session_id() and d.user_id = auth.uid()
    )
  )
$$;
revoke execute on function private.session_id(), private.is_owner_account(), private.entered_code() from public, anon, authenticated;

-- ---------------------------------------------------------------- What the admin pages call

-- 'owner', 'code' for the owner's account before its second step, or 'none'
drop function public.is_blog_owner();
create function public.blog_access() returns text
language sql stable security definer set search_path = '' as $$
  select case when private.is_owner() then 'owner' when private.is_owner_account() then 'code' else 'none' end
$$;

-- Remembers this device. Only right after a code, so a remembered device can't vouch for another.
create function public.trust_device(key text, name text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  device uuid;
begin
  if not (private.is_owner_account() and private.entered_code()) then
    raise exception 'Enter a code first' using errcode = 'insufficient_privilege';
  end if;
  if trust_device.key is null or trust_device.key !~ '^[0-9a-f]{64}$' then
    raise exception 'Not a device key' using errcode = 'check_violation';
  end if;
  insert into private.trusted_devices (user_id, key_hash, name)
  values (auth.uid(), sha256(convert_to(trust_device.key, 'UTF8')), trust_device.name)
  returning id into device;
  insert into private.trusted_sessions (session_id, device_id) values (private.session_id(), device)
  on conflict (session_id) do update set device_id = excluded.device_id;
end
$$;

-- Lets a remembered device in after the password. False if it isn't remembered (anymore).
create function public.use_trusted_device(key text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  device uuid;
begin
  if not private.is_owner_account() or private.session_id() is null then
    return false;
  end if;
  update private.trusted_devices d set used_at = now()
  where d.user_id = auth.uid() and d.key_hash = sha256(convert_to(use_trusted_device.key, 'UTF8'))
  returning d.id into device;
  if device is null then
    return false;
  end if;
  insert into private.trusted_sessions (session_id, device_id) values (private.session_id(), device)
  on conflict (session_id) do update set device_id = excluded.device_id;
  return true;
end
$$;

create function public.trusted_devices() returns table (id uuid, name text, used_at timestamptz, here boolean)
language sql stable security definer set search_path = '' as $$
  select d.id, d.name, d.used_at, exists (select 1 from private.trusted_sessions s where s.device_id = d.id and s.session_id = private.session_id())
  from private.trusted_devices d
  where private.is_owner() and d.user_id = auth.uid()
  order by d.used_at desc
$$;

-- Also signs that device out, by ending its sessions
create function public.forget_device(device uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_owner() then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  delete from auth.sessions a using private.trusted_sessions s
  where s.device_id = forget_device.device and a.id = s.session_id and a.user_id = auth.uid();
  delete from private.trusted_devices d where d.id = forget_device.device and d.user_id = auth.uid();
end
$$;

revoke execute on function public.blog_access(), public.trust_device(text, text), public.use_trusted_device(text), public.trusted_devices(), public.forget_device(uuid) from public, anon, authenticated, service_role;
grant execute on function public.blog_access(), public.trust_device(text, text), public.use_trusted_device(text), public.trusted_devices(), public.forget_device(uuid) to authenticated;
