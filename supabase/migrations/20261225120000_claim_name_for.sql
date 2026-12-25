-- Usernames are now claimed through the claim-name Edge Function, which first checks that a person is
-- asking. This is claim_name with the visitor's hash handed in, since the function is the one connecting.

-- Answers 'ok', 'taken', 'invalid' or 'too-many'. Claiming one's own name again is 'ok'.
create function public.claim_name_for(name text, key text, who text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  visitor bytea := decode(claim_name_for.who, 'hex');
  mine integer;
  everyone integer;
begin
  -- The site checks the same rules first, in src/lib/playerName.ts
  if claim_name_for.name is null or claim_name_for.key is null
    or claim_name_for.name !~ '^[A-Za-z][A-Za-z0-9_]{2,15}$' or claim_name_for.key !~ '^[0-9a-f]{32}$'
    or translate(lower(claim_name_for.name), '013457_', 'oieast') ~ 'fuck|shit|cunt|bitch|nigg|fagg|whore|slut|retard|nazi|hitler|porn|penis|vagina|admin|moderator'
  then
    return 'invalid';
  end if;
  if private.holds_name(claim_name_for.name, claim_name_for.key) then
    return 'ok';
  end if;

  -- One at a time, so attempts made together can't slip past the count
  perform pg_advisory_xact_lock(hashtext('claim_name'));
  delete from private.name_claims c where c.created_at < now() - interval '1 day';
  select count(*) filter (where c.who = visitor), count(*) into mine, everyone
  from (select n.who from private.name_claims n where n.created_at > now() - interval '1 hour') c;
  if mine >= 20 or everyone >= 1000 then
    return 'too-many';
  end if;
  insert into private.name_claims (who) values (visitor);

  -- Also skipped when the key already holds another name, since a name can't be changed
  insert into private.players (name, key_hash)
  values (claim_name_for.name, sha256(convert_to(claim_name_for.key, 'UTF8')))
  on conflict do nothing;
  return case when private.holds_name(claim_name_for.name, claim_name_for.key) then 'ok' else 'taken' end;
end
$$;
revoke execute on function public.claim_name_for(text, text, text) from public, anon, authenticated;
grant execute on function public.claim_name_for(text, text, text) to service_role;
