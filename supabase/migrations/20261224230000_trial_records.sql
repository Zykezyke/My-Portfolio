-- The Endless Trial's leaderboard gets one list for each thing a run can be good at. Replaces
-- trial_scores, which stays as it was, because its scores come from an earlier version of the fight.
-- Anyone can read it. Only the trial-scores function can add to it, after replaying the run itself.

create table public.trial_records (
  id uuid primary key default gen_random_uuid(),
  -- One row for each list, with their best at that. Deleting a player takes their records along.
  player uuid not null references private.players (id) on delete cascade,
  category text not null check (category in ('score', 'cleared', 'beaten', 'bosses', 'combo', 'damage')),
  value bigint not null check (value > 0),
  -- A copy of the player's name, which never changes, because visitors can't read private.players
  name text not null,
  blade text not null check (blade in ('enten', 'kuregumo', 'tobimune', 'magatsumi', 'koyoi', 'kumeyuri')),
  -- The run's random seed. One run can only be on a list once, whoever posts it.
  seed integer not null,
  -- Which version of the game's rules it was played under
  rules integer not null,
  created_at timestamptz not null default now(),
  constraint trial_records_one_per_player unique (player, category),
  constraint trial_records_one_per_run unique (seed, blade, category)
);
create index trial_records_rank_idx on public.trial_records (category, value desc, created_at);

alter table public.trial_records enable row level security;
create policy "Anyone can read the records" on public.trial_records for select to anon, authenticated using (true);
revoke all on public.trial_records from public, anon, authenticated;
-- Not the seed, with which someone could play the same run again, nor the player's id
grant select (id, category, value, name, blade, created_at) on public.trial_records to anon, authenticated;

-- Adds a checked run to every list where it beats the player's best, and returns their place on each,
-- or null if the name isn't theirs. A run someone else has posted never changes anything.
-- `results` holds a number for each list, such as {"score": 1200, "cleared": 4}.
create function public.trial_record(name text, key text, blade text, seed integer, rules integer, results jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  who private.players;
  places jsonb;
begin
  if not coalesce(private.holds_name(trial_record.name, trial_record.key), false) then
    return null;
  end if;
  select * into who from private.players p where lower(p.name) = lower(trial_record.name);

  -- One at a time, so the two unique rules above can't trip over each other
  perform pg_advisory_xact_lock(hashtext('trial_record'));
  if not exists (select 1 from public.trial_records r where r.seed = trial_record.seed and r.blade = trial_record.blade and r.player <> who.id) then
    insert into public.trial_records as t (player, category, value, name, blade, seed, rules)
    select who.id, each.key, each.value::bigint, who.name, trial_record.blade, trial_record.seed, trial_record.rules
    from jsonb_each_text(trial_record.results) each
    where each.value::bigint > 0
    on conflict (player, category) do update
      set value = excluded.value, blade = excluded.blade, seed = excluded.seed, rules = excluded.rules, created_at = now()
      where t.value < excluded.value;
  end if;

  select jsonb_object_agg(mine.category, (select count(*) + 1 from public.trial_records r where r.category = mine.category and r.value > mine.value))
  into places
  from public.trial_records mine where mine.player = who.id;
  return coalesce(places, '{}'::jsonb);
end
$$;

revoke execute on function public.trial_record(text, text, text, integer, integer, jsonb) from public, anon, authenticated;
grant execute on function public.trial_record(text, text, text, integer, integer, jsonb) to service_role;
