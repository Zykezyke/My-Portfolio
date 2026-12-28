import { milestones, profile } from './profile'

/* What search engines and link previews are told about each page. Neither can be relied on to run the site, so this has
   to be in the HTML itself: vite.config.ts writes it for the pages below, functions/blog/ for each post. */

export const SITE = 'https://zrvictoria.com'

export interface PageInfo {
  /** As in the address, without the site. */
  path: string
  title: string
  description: string
  /** 1200 by 630 pixels, the shape link previews have. JPEG or PNG, since LinkedIn names no newer format. */
  image: string
  imageAlt: string
  /** For search engines, see schema.org. */
  data?: Record<string, unknown>
  article?: { published: string; updated: string }
}

/** What Zyke does, in short. The description names the actual position. */
const headline = 'Software Developer // Security Associate'
/** The current position, as Experience lists it. */
const job = milestones[0]!

const person = {
  '@type': 'Person',
  '@id': `${SITE}/#zyke`,
  name: profile.name,
  alternateName: 'Zyke Victoria',
  url: `${SITE}/`,
  jobTitle: job.title,
  sameAs: [profile.github, profile.linkedin],
}

export const pages = {
  home: {
    path: '/',
    title: `${profile.name}, ${headline}`,
    description:
      `Currently ${job.title} at ${job.place}, with a background in UI/UX and application development.`,
    image: '/share/portfolio-2.jpg',
    imageAlt: `${profile.name}, ${headline}. Two ink koi swim above a katana.`,
    data: { '@graph': [person, { '@type': 'WebSite', name: profile.name, url: `${SITE}/`, publisher: { '@id': person['@id'] } }] },
  },
  forge: {
    path: '/forge',
    title: `The Forge | ${profile.name}`,
    description: 'Answer ten questions, and The Forge decides which of six blades is yours, and which technique goes with it.',
    image: '/share/forge.jpg',
    imageAlt: 'The Forge: a hammer strikes a glowing blade on an anvil, in front of a furnace.',
  },
  trial: {
    path: '/trial',
    title: `The Endless Trial | ${profile.name}`,
    description: 'A side-scrolling fighting game that runs in your browser. Pick one of six blades, clear the levels and post your best run to the leaderboard.',
    image: '/share/trial.jpg',
    imageAlt: 'The Endless Trial: a swordfighter cuts a purple arc through the air as a horned enemy raises a hammer.',
  },
  blog: {
    path: '/blog',
    title: `Blog | ${profile.name}`,
    description: 'Posts by Zyke R. Victoria on making this site: the portfolio, The Forge, The Endless Trial and what runs underneath them.',
    image: '/share/blog.jpg',
    imageAlt: 'Blog: a white dragon of smoke flies through three red gates.',
  },
} as const satisfies Record<string, PageInfo>

/** Pages that search engines should leave alone. */
export interface HiddenPage {
  title: string
  description: string
  hidden: true
}
export const hiddenPages = {
  lost: { title: `Page not found | ${profile.name}`, description: 'There is no page at this address.', hidden: true },
  admin: { title: `Blog admin | ${profile.name}`, description: 'Where the blog is written.', hidden: true },
} as const satisfies Record<string, HiddenPage>

export interface PostInfo {
  slug: string
  title: string
  excerpt: string
  published_at: string
  updated_at: string
  cover_id: string | null
}

export const postPage = (post: PostInfo): PageInfo => {
  const path = `/blog/${post.slug}`
  const article = { published: post.published_at, updated: post.updated_at }
  const description = post.excerpt || pages.blog.description
  // The number changes with the cover, so a site that kept the old picture asks for the new one
  const image = post.cover_id ? `${path}/cover?v=${post.cover_id.slice(0, 8)}` : pages.blog.image
  return {
    path,
    title: `${post.title} | ${profile.name}`,
    description,
    image,
    imageAlt: post.cover_id ? `Cover of “${post.title}”` : pages.blog.imageAlt,
    article,
    data: {
      '@type': 'BlogPosting',
      headline: post.title,
      description,
      image: SITE + image,
      url: SITE + path,
      datePublished: article.published,
      dateModified: article.updated,
      author: person,
    },
  }
}

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

const tags = (page: PageInfo | HiddenPage) => {
  const meta = (kind: 'name' | 'property', entries: Record<string, string>) =>
    Object.entries(entries).map(([key, value]) => `<meta ${kind}="${key}" content="${escape(value)}" />`)
  if ('hidden' in page) return [`<title>${escape(page.title)}</title>`, ...meta('name', { description: page.description, robots: 'noindex' })].join('\n    ')
  return [
    `<title>${escape(page.title)}</title>`,
    `<link rel="canonical" href="${escape(SITE + page.path)}" />`,
    ...meta('name', { description: page.description }),
    ...meta('property', {
      'og:title': page.title,
      'og:description': page.description,
      'og:type': page.article ? 'article' : 'website',
      'og:site_name': profile.name,
      'og:url': SITE + page.path,
      'og:image': SITE + page.image,
      'og:image:alt': page.imageAlt,
      ...(page.article && { 'article:published_time': page.article.published, 'article:modified_time': page.article.updated }),
    }),
    ...meta('name', { 'twitter:card': 'summary_large_image' }),
    // Data, not a script that runs. Without <, nothing in it can end it early
    ...(page.data ? [`<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...page.data }).replaceAll('<', '\\u003c')}</script>`] : []),
  ].join('\n    ')
}

/** Puts a page's own details in the HTML every page shares, between the two marks in index.html. */
export const describe = (html: string, page: PageInfo | HiddenPage) => {
  const [start, end] = ['<!-- page -->', '<!-- /page -->'].map((mark) => html.indexOf(mark)) as [number, number]
  if (start < 0 || end < start) throw new Error('index.html has lost the marks around its page details')
  return `${html.slice(0, start)}<!-- page -->\n    ${tags(page)}\n    ${html.slice(end)}`
}
