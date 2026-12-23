-- Usernames, picked before the first forging and shown on The Endless Trial's leaderboard. There are
-- no accounts: a random key stays in the visitor's browser and proves that a name is theirs. Nobody
-- can read these tables. A name whose key is gone, because its site data was cleared, stays taken.

create schema if not exists private;
revoke all on schema private from public;

create table private.players (
  id uuid primary key default gen_random_uuid(),
  -- As typed. The index below makes it unique whatever its capitals.
  name text not null check (name ~ '^[A-Za-z][A-Za-z0-9_]{2,15}$'),
  key_hash bytea not null unique,
  created_at timestamptz not null default now()
);
create unique index players_name_idx on private.players (lower(name));
alter table private.players enable row level security;
revoke all on private.players from public, anon, authenticated;

-- ---------------------------------------------------------------- Rate limit

-- Tells visitors apart for a day without keeping their address: `who` is a hash of it with the day's salt
create table private.name_salts (
  day date primary key,
  salt uuid not null default gen_random_uuid()
);
create table private.name_claims (
  id bigint generated always as identity primary key,
  who bytea not null,
  created_at timestamptz not null default now()
);
create index name_claims_created_at_idx on private.name_claims (created_at);
alter table private.name_salts enable row level security;
alter table private.name_claims enable row level security;
revoke all on private.name_salts, private.name_claims from public, anon, authenticated;

-- ---------------------------------------------------------------- Functions

-- For other functions, such as the one that posts a score
create function private.holds_name(name text, key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.players p
    where lower(p.name) = lower(holds_name.name) and p.key_hash = sha256(convert_to(holds_name.key, 'UTF8'))
  )
$$;
revoke execute on function private.holds_name(text, text) from public, anon, authenticated;

-- Answers 'ok', 'taken', 'invalid' or 'too-many'. Claiming one's own name again is 'ok'.
create function public.claim_name(name text, key text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  headers json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  address text := coalesce(headers ->> 'cf-connecting-ip', split_part(headers ->> 'x-forwarded-for', ',', 1), 'unknown');
  visitor bytea;
  mine integer;
  everyone integer;
begin
  -- The site checks the same rules first, in src/lib/playerName.ts
  if claim_name.name is null or claim_name.key is null
    or claim_name.name !~ '^[A-Za-z][A-Za-z0-9_]{2,15}$' or claim_name.key !~ '^[0-9a-f]{32}$'
    or translate(lower(claim_name.name), '013457_', 'oieast') ~ 'fuck|shit|cunt|bitch|nigg|fagg|whore|slut|retard|nazi|hitler|porn|penis|vagina|admin|moderator'
  then
    return 'invalid';
  end if;
  if private.holds_name(claim_name.name, claim_name.key) then
    return 'ok';
  end if;

  -- One at a time, so attempts made together can't slip past the count
  perform pg_advisory_xact_lock(hashtext('claim_name'));
  delete from private.name_claims c where c.created_at < now() - interval '1 day';
  delete from private.name_salts s where s.day < current_date;
  insert into private.name_salts (day) values (current_date) on conflict do nothing;
  select sha256(convert_to(s.salt || address, 'UTF8')) into visitor from private.name_salts s where s.day = current_date;
  select count(*) filter (where c.who = visitor), count(*) into mine, everyone
  from (select n.who from private.name_claims n where n.created_at > now() - interval '1 hour') c;
  if mine >= 20 or everyone >= 1000 then
    return 'too-many';
  end if;
  insert into private.name_claims (who) values (visitor);

  -- Also skipped when the key already holds another name, since a name can't be changed
  insert into private.players (name, key_hash)
  values (claim_name.name, sha256(convert_to(claim_name.key, 'UTF8')))
  on conflict do nothing;
  return case when private.holds_name(claim_name.name, claim_name.key) then 'ok' else 'taken' end;
end
$$;
revoke execute on function public.claim_name(text, text) from public;
grant execute on function public.claim_name(text, text) to anon, authenticated;
