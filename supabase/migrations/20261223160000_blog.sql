-- The blog. Anyone can read published posts and the media they use. Everything else
-- (drafts, scheduled and archived posts, the rest of the library) is for the owner only.

-- ---------------------------------------------------------------- Owner allowlist

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

-- Filled by hand in the SQL editor. See "Blog owner setup" in README.md.
create table private.blog_owners (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table private.blog_owners enable row level security;

create function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.blog_owners where user_id = (select auth.uid()))
$$;

-- For the admin page, so it can say "this account isn't the owner". Not a security boundary.
create function public.is_blog_owner() returns boolean
language sql stable security invoker set search_path = '' as $$
  select private.is_owner()
$$;

-- ---------------------------------------------------------------- Tables

create table public.media (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete restrict,
  kind text not null check (kind in ('image', 'audio', 'video')),
  bucket text not null generated always as ('blog-' || kind) stored,
  path text not null unique,
  filename text not null check (length(filename) between 1 and 255),
  -- Copied from the stored file by a trigger, never taken from the client
  mime text not null default '',
  size bigint not null default 0,
  width integer check (width > 0),
  height integer check (height > 0),
  alt text not null default '' check (length(alt) <= 1000),
  caption text not null default '' check (length(caption) <= 1000),
  captions_vtt text check (captions_vtt is null or (kind = 'video' and captions_vtt like 'WEBVTT%' and length(captions_vtt) <= 500000)),
  poster_id uuid references public.media (id) on delete restrict check (poster_id is null or kind = 'video'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index media_owner_id_idx on public.media (owner_id);
create index media_poster_id_idx on public.media (poster_id) where poster_id is not null;

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete restrict,
  title text not null default '' check (length(title) <= 200),
  slug text unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 100),
  excerpt text not null default '' check (length(excerpt) <= 500),
  body text not null default '' check (length(body) <= 200000),
  cover_id uuid references public.media (id) on delete restrict,
  -- Which blade's palette, sword and power the post wears
  blade text not null default 'enten' check (blade in ('enten', 'kuregumo', 'tobimune', 'magatsumi', 'koyoi', 'kumeyuri')),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  -- A date in the future schedules the post
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint published_posts_are_complete check (
    status <> 'published' or (btrim(title) <> '' and btrim(body) <> '' and slug is not null and published_at is not null)
  )
);
create index posts_public_idx on public.posts (published_at desc) where status = 'published';
create index posts_owner_id_idx on public.posts (owner_id);
create index posts_cover_id_idx on public.posts (cover_id) where cover_id is not null;

-- Unpublished edits to a post that is already live, so autosave never changes what visitors see
create table public.post_drafts (
  post_id uuid primary key references public.posts (id) on delete cascade,
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(btrim(name)) between 1 and 60),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  created_at timestamptz not null default now()
);
create table public.tags (like public.categories including all);
create table public.sections (like public.categories including all);

-- Deleting a category, tag or section only takes it off its posts
create table public.post_categories (
  post_id uuid not null references public.posts (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  primary key (post_id, category_id)
);
create index post_categories_category_id_idx on public.post_categories (category_id);
create table public.post_tags (
  post_id uuid not null references public.posts (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  primary key (post_id, tag_id)
);
create index post_tags_tag_id_idx on public.post_tags (tag_id);
create table public.post_sections (
  post_id uuid not null references public.posts (id) on delete cascade,
  section_id uuid not null references public.sections (id) on delete cascade,
  primary key (post_id, section_id)
);
create index post_sections_section_id_idx on public.post_sections (section_id);

-- Which media each post uses. Kept by a trigger. `restrict` is what stops media in use from
-- being deleted, and these rows are what make a file readable to visitors.
create table public.post_media (
  post_id uuid not null references public.posts (id) on delete cascade,
  media_id uuid not null references public.media (id) on delete restrict,
  primary key (post_id, media_id)
);
create index post_media_media_id_idx on public.post_media (media_id);

-- ---------------------------------------------------------------- Triggers

create function private.touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;
create trigger touch before update on public.media for each row execute function private.touch();
create trigger touch before update on public.posts for each row execute function private.touch();
create trigger touch before update on public.post_drafts for each row execute function private.touch();

-- Type and size come from the file that storage accepted, not from the browser
create function private.check_media() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  stored jsonb;
begin
  select metadata into stored from storage.objects where bucket_id = 'blog-' || new.kind and name = new.path;
  if stored is null then
    raise exception 'Upload the file before adding it to the library' using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' and new.kind <> old.kind then
    raise exception 'A file can only be replaced by one of the same kind' using errcode = 'check_violation';
  end if;
  if new.poster_id is not null and not exists (select 1 from public.media where id = new.poster_id and kind = 'image') then
    raise exception 'A poster has to be an image' using errcode = 'check_violation';
  end if;
  new.mime := stored ->> 'mimetype';
  new.size := (stored ->> 'size')::bigint;
  return new;
end $$;
create trigger check_media before insert or update on public.media for each row execute function private.check_media();

-- Posts embed media in Markdown as ![alt](media:<id>)
create function private.media_ids_in(body text) returns setof uuid
language sql immutable set search_path = '' as $$
  select distinct (found[1])::uuid
  from regexp_matches(coalesce(body, ''), 'media:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})', 'g') as found
$$;

create function private.sync_post_media() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.post_media where post_id = new.id;
  insert into public.post_media (post_id, media_id)
  select new.id, m.id from public.media m
  where m.id = new.cover_id or m.id in (select private.media_ids_in(new.body));
  return null;
end $$;
create trigger sync_post_media after insert or update of body, cover_id on public.posts
  for each row execute function private.sync_post_media();

-- Foreign keys cover saved posts. This covers unpublished edits to live ones.
create function private.keep_media_in_drafts() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.post_drafts d
    where d.content ->> 'cover_id' = old.id::text or old.id in (select private.media_ids_in(d.content ->> 'body'))
  ) then
    raise exception 'This file is used in unpublished edits' using errcode = 'foreign_key_violation';
  end if;
  return old;
end $$;
create trigger keep_media_in_drafts before delete on public.media
  for each row execute function private.keep_media_in_drafts();

-- ---------------------------------------------------------------- What visitors may read

create function private.post_is_public(post uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.posts where id = post and status = 'published' and published_at <= now())
$$;

create function private.media_is_public(item uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.post_media pm
    where private.post_is_public(pm.post_id)
      -- the file itself, or a video whose poster it is
      and (pm.media_id = item or pm.media_id in (select id from public.media where poster_id = item))
  )
$$;

create function private.file_is_public(in_bucket text, file text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.media where bucket = in_bucket and path = file and private.media_is_public(id))
$$;

create function private.file_is_in_library(in_bucket text, file text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.media where bucket = in_bucket and path = file)
$$;

-- ---------------------------------------------------------------- Row level security

alter table public.media enable row level security;
alter table public.posts enable row level security;
alter table public.post_drafts enable row level security;
alter table public.categories enable row level security;
alter table public.tags enable row level security;
alter table public.sections enable row level security;
alter table public.post_categories enable row level security;
alter table public.post_tags enable row level security;
alter table public.post_sections enable row level security;
alter table public.post_media enable row level security;

create policy "Owner manages posts" on public.posts for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "Anyone reads published posts" on public.posts for select to anon, authenticated
  using (status = 'published' and published_at <= now());

create policy "Owner manages unpublished edits" on public.post_drafts for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

create policy "Owner manages media" on public.media for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "Anyone reads media in published posts" on public.media for select to anon, authenticated
  using (private.media_is_public(id));

create policy "Owner reads media use" on public.post_media for select to authenticated
  using ((select private.is_owner()));

create policy "Owner manages categories" on public.categories for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "Anyone reads categories of published posts" on public.categories for select to anon, authenticated
  using (exists (select 1 from public.post_categories pc where pc.category_id = id));
create policy "Owner manages post categories" on public.post_categories for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "Anyone reads categories on published posts" on public.post_categories for select to anon, authenticated
  using (private.post_is_public(post_id));

create policy "Owner manages tags" on public.tags for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "Anyone reads tags of published posts" on public.tags for select to anon, authenticated
  using (exists (select 1 from public.post_tags pt where pt.tag_id = id));
create policy "Owner manages post tags" on public.post_tags for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "Anyone reads tags on published posts" on public.post_tags for select to anon, authenticated
  using (private.post_is_public(post_id));

create policy "Owner manages sections" on public.sections for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "Anyone reads sections of published posts" on public.sections for select to anon, authenticated
  using (exists (select 1 from public.post_sections ps where ps.section_id = id));
create policy "Owner manages post sections" on public.post_sections for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "Anyone reads sections on published posts" on public.post_sections for select to anon, authenticated
  using (private.post_is_public(post_id));

-- ---------------------------------------------------------------- Saving a post

-- Saves a post with its categories, tags and sections in one step, and drops any unpublished
-- edits it replaces. `expected` is the updated_at the editor last saw: if the post has changed
-- since, for example in another tab, nothing is saved and the request fails with HTTP 409.
create function public.save_post(post uuid, content jsonb, expected timestamptz default null)
returns public.posts
language plpgsql security invoker set search_path = '' as $$
declare
  saved public.posts;
begin
  if expected is null then
    insert into public.posts (id) values (post);
  elsif not exists (select 1 from public.posts where id = post and updated_at = expected for update) then
    raise exception 'This post was changed somewhere else' using errcode = 'PT409';
  end if;

  update public.posts set
    title = coalesce(content ->> 'title', ''),
    slug = nullif(content ->> 'slug', ''),
    excerpt = coalesce(content ->> 'excerpt', ''),
    body = coalesce(content ->> 'body', ''),
    cover_id = (content ->> 'cover_id')::uuid,
    blade = coalesce(content ->> 'blade', 'enten'),
    status = coalesce(content ->> 'status', 'draft'),
    published_at = case
      when content ->> 'status' = 'published' then coalesce((content ->> 'published_at')::timestamptz, now())
      else (content ->> 'published_at')::timestamptz
    end
  where id = post
  returning * into saved;

  delete from public.post_categories where post_id = post;
  insert into public.post_categories
    select post, id::uuid from jsonb_array_elements_text(coalesce(content -> 'category_ids', '[]')) as id;
  delete from public.post_tags where post_id = post;
  insert into public.post_tags
    select post, id::uuid from jsonb_array_elements_text(coalesce(content -> 'tag_ids', '[]')) as id;
  delete from public.post_sections where post_id = post;
  insert into public.post_sections
    select post, id::uuid from jsonb_array_elements_text(coalesce(content -> 'section_ids', '[]')) as id;
  delete from public.post_drafts where post_id = post;

  return saved;
end $$;

-- ---------------------------------------------------------------- Privileges

revoke all on public.posts, public.post_drafts, public.media, public.post_media,
  public.categories, public.tags, public.sections,
  public.post_categories, public.post_tags, public.post_sections from anon, authenticated;

grant select, insert, update, delete on public.posts, public.post_drafts, public.media,
  public.categories, public.tags, public.sections,
  public.post_categories, public.post_tags, public.post_sections to authenticated;
grant select on public.post_media to authenticated;

-- Visitors never see original file names or account ids
grant select (id, title, slug, excerpt, body, cover_id, blade, status, published_at, updated_at) on public.posts to anon;
grant select (id, kind, bucket, path, mime, size, width, height, alt, caption, captions_vtt, poster_id) on public.media to anon;
grant select (id, name, slug) on public.categories, public.tags, public.sections to anon;
grant select on public.post_categories, public.post_tags, public.post_sections to anon;

revoke all on all functions in schema private from public;
grant execute on function private.is_owner() to authenticated;
grant execute on function private.post_is_public(uuid), private.media_is_public(uuid),
  private.file_is_public(text, text) to anon, authenticated;
grant execute on function private.file_is_in_library(text, text) to authenticated;
revoke all on function public.is_blog_owner(), public.save_post(uuid, jsonb, timestamptz) from public, anon;
grant execute on function public.is_blog_owner(), public.save_post(uuid, jsonb, timestamptz) to authenticated;

-- ---------------------------------------------------------------- Files

-- Private buckets, one per kind, so storage itself enforces each kind's types and size.
-- To change a limit, edit it here in a new migration and in src/lib/validation/media.ts.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('blog-image', 'blog-image', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('blog-audio', 'blog-audio', false, 31457280, array['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4']),
  ('blog-video', 'blog-video', false, 52428800, array['video/mp4', 'video/webm']);

create policy "Blog: owner reads files" on storage.objects for select to authenticated
  using (bucket_id in ('blog-image', 'blog-audio', 'blog-video') and (select private.is_owner()));
create policy "Blog: owner uploads files" on storage.objects for insert to authenticated
  with check (bucket_id in ('blog-image', 'blog-audio', 'blog-video') and (select private.is_owner()));
-- A file still in the library can't be removed from under it
create policy "Blog: owner deletes files not in the library" on storage.objects for delete to authenticated
  using (
    bucket_id in ('blog-image', 'blog-audio', 'blog-video')
    and (select private.is_owner())
    and not private.file_is_in_library(bucket_id, name)
  );
create policy "Blog: anyone reads files in published posts" on storage.objects for select to anon, authenticated
  using (bucket_id in ('blog-image', 'blog-audio', 'blog-video') and private.file_is_public(bucket_id, name));
