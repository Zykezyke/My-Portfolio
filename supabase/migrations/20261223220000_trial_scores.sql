-- The Endless Trial's leaderboard. Anyone can read it. Only the trial-scores function can add to
-- it, after replaying the run itself. Players go by the username they claimed: see the players migration.
-- No accounts, emails or addresses.

create table public.trial_scores (
  id uuid primary key default gen_random_uuid(),
  -- One row each, with their best run. Deleting a player takes their score along.
  player uuid not null unique references private.players (id) on delete cascade,
  -- A copy of the player's name, which never changes, because visitors can't read private.players
  name text not null,
  blade text not null check (blade in ('enten', 'kuregumo', 'tobimune', 'magatsumi', 'koyoi', 'kumeyuri')),
  level integer not null check (level >= 1),
  score bigint not null check (score >= 0),
  -- The run's random seed. One run can only be on the board once, whoever posts it.
  seed integer not null,
  -- Which version of the game's rules it was played under
  rules integer not null,
  created_at timestamptz not null default now(),
  constraint trial_scores_one_per_run unique (seed, blade)
);
create index trial_scores_rank_idx on public.trial_scores (score desc, created_at);

alter table public.trial_scores enable row level security;
create policy "Anyone can read the leaderboard" on public.trial_scores for select to anon, authenticated using (true);
revoke all on public.trial_scores from public, anon, authenticated;
-- Not the seed, with which someone could play the same run again, nor the player's id
grant select (id, name, blade, level, score, created_at) on public.trial_scores to anon, authenticated;

-- ---------------------------------------------------------------- Rate limit

-- `who` is a keyed hash of the day and the visitor's address. Rows go away after a day.
create table private.trial_posts (
  id bigint generated always as identity primary key,
  who text not null,
  created_at timestamptz not null default now()
);
create index trial_posts_created_at_idx on private.trial_posts (created_at);
alter table private.trial_posts enable row level security;
revoke all on private.trial_posts from public, anon, authenticated;

-- Counts an attempt, and says whether it may go on: 10 an hour each, 300 an hour in total
create function public.trial_admit(who text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  mine integer;
  everyone integer;
begin
  -- One at a time, so attempts made together can't slip past the count
  perform pg_advisory_xact_lock(hashtext('trial_admit'));
  delete from private.trial_posts where created_at < now() - interval '1 day';
  select count(*) filter (where p.who = trial_admit.who), count(*) into mine, everyone
  from private.trial_posts p where p.created_at > now() - interval '1 hour';
  if mine >= 10 or everyone >= 300 then
    return false;
  end if;
  insert into private.trial_posts (who) values (trial_admit.who);
  return true;
end
$$;

-- Adds a checked run and returns the player's place, or null if the name isn't theirs. Only a run
-- that beats the player's best changes anything, and a run someone else has posted never does.
create function public.trial_post(name text, key text, blade text, level integer, score bigint, seed integer, rules integer) returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare
  who private.players;
  kept bigint;
begin
  if not coalesce(private.holds_name(trial_post.name, trial_post.key), false) then
    return null;
  end if;
  select * into who from private.players p where lower(p.name) = lower(trial_post.name);

  -- One at a time, so the two unique rules below can't trip over each other
  perform pg_advisory_xact_lock(hashtext('trial_post'));
  if not exists (select 1 from public.trial_scores s where s.seed = trial_post.seed and s.blade = trial_post.blade and s.player <> who.id) then
    insert into public.trial_scores as t (player, name, blade, level, score, seed, rules)
    values (who.id, who.name, trial_post.blade, trial_post.level, trial_post.score, trial_post.seed, trial_post.rules)
    on conflict (player) do update
      set blade = excluded.blade, level = excluded.level, score = excluded.score, seed = excluded.seed, rules = excluded.rules, created_at = now()
      where t.score < excluded.score;
  end if;
  select s.score into kept from public.trial_scores s where s.player = who.id;
  return (select count(*) + 1 from public.trial_scores s where s.score > coalesce(kept, trial_post.score));
end
$$;

revoke execute on function public.trial_admit(text) from public, anon, authenticated;
revoke execute on function public.trial_post(text, text, text, integer, bigint, integer, integer) from public, anon, authenticated;
grant execute on function public.trial_admit(text) to service_role;
grant execute on function public.trial_post(text, text, text, integer, bigint, integer, integer) to service_role;
