import { pages, SITE } from '../../../src/content/pages'
import { ask, findPost, type Context } from '../../_posts'

/* A post's cover at an address that keeps working, for link previews. Covers are private files, and the signed addresses
   readers get last an hour. A JPEG in public/share/covers/ named after the cover's id is preferred, since covers are
   WebP and LinkedIn names only JPEG, PNG and GIF as formats it shows. */

export const onRequestGet = async (context: Context) => {
  const { request, env, params } = context
  try {
    const post = await findPost(context, String(params.slug))
    if (post?.cover_id) {
      const ready = await env.ASSETS.fetch(new URL(`/share/covers/${post.cover_id}.jpg`, request.url))
      // A missing file is answered with the site's own page
      const picture = ready.headers.get('content-type') === 'image/jpeg' ? ready : await stored(env, post.cover_id)
      return new Response(picture.body, {
        headers: {
          'Content-Type': picture.headers.get('content-type') ?? 'application/octet-stream',
          'Cache-Control': 'public, max-age=3600',
          'X-Content-Type-Options': 'nosniff',
        },
      })
    }
  } catch {
    // The blog's own picture is better than none
  }
  return Response.redirect(SITE + pages.blog.image, 302)
}

const stored = async (env: Context['env'], id: string) => {
  const [file] = (await (await ask(env, `/rest/v1/media?select=bucket,path&kind=eq.image&id=eq.${id}`)).json()) as { bucket: string; path: string }[]
  if (!file) throw new Error('No such picture')
  return ask(env, `/storage/v1/object/${file.bucket}/${file.path}`)
}
