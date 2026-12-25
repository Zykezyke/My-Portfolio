-- Closes the way around the bot check. On a live site, apply this only once the site that uses the
-- claim-name function is out: a page that still calls claim_name keeps the name unclaimed until its next visit.
drop function public.claim_name(text, text);
drop table private.name_salts;
