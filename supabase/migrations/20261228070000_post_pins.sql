-- Pinned posts: one main and one secondary place at the top of the blog's front page. A table of its own rather than a
-- column on posts, so pinning never counts as a change to the post, which would stop an editor open in another tab.

create table public.post_pins (
  place text primary key check (place in ('main', 'secondary')),
  -- A post holds one place at most, and its pin goes with it when it is deleted
  post_id uuid not null unique references public.posts (id) on delete cascade
);
alter table public.post_pins enable row level security;

create policy "Owner manages pins" on public.post_pins for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
-- The pin of a draft, or of a post that isn't out yet, stays hidden until the post is public
create policy "Anyone reads pins of published posts" on public.post_pins for select to anon, authenticated
  using (private.post_is_public(post_id));

-- Puts a post in a place, taking it out of the other one if it was there. Without a post, the place is emptied.
create function public.pin_post(place text, post uuid default null) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.post_pins p where p.place = pin_post.place or p.post_id = pin_post.post;
  if pin_post.post is not null then
    insert into public.post_pins (place, post_id) values (pin_post.place, pin_post.post);
  end if;
end $$;

revoke all on public.post_pins from anon, authenticated;
grant select, insert, update, delete on public.post_pins to authenticated;
grant select on public.post_pins to anon;
revoke all on function public.pin_post(text, uuid) from public, anon;
grant execute on function public.pin_post(text, uuid) to authenticated;
