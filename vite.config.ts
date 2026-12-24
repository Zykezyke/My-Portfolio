import { readFileSync, writeFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import type { HtmlTagDescriptor, Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** Allows the site's own Supabase project in the Content-Security-Policy, and nothing when it has none. */
const fillHeaders = (text: string, supabaseUrl: string | undefined) =>
  text.replaceAll(' SUPABASE_ORIGIN', supabaseUrl ? ` ${new URL(supabaseUrl).origin}` : '')

/** What every page needs right after its first script: the artwork's code, and the fonts of the first screen. */
const EARLY = /^assets\/((engine|kit)-.+\.js|sofia-sans(-extra-condensed)?-latin-wght-normal-.+\.woff2)$/

/** Has the browser fetch those together with the first script, instead of finding out about them one after another. */
const preload = (): Plugin => {
  let base = '/'
  return {
    name: 'preload',
    apply: 'build',
    configResolved: (config) => {
      base = config.base
    },
    transformIndexHtml: {
      order: 'post',
      handler: (_html, { bundle = {} }) =>
        Object.keys(bundle)
          .filter((file) => EARLY.test(file))
          .map((file): HtmlTagDescriptor => {
            const attrs = file.endsWith('.js') ? { rel: 'modulepreload' } : { rel: 'preload', as: 'font', type: 'font/woff2' }
            return { tag: 'link', attrs: { ...attrs, href: base + file, crossorigin: true }, injectTo: 'head' }
          }),
    },
  }
}

export default defineConfig(({ mode }) => {
  const url = process.env.VITEST ? undefined : loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_URL
  const text = fillHeaders(readFileSync(new URL('./public/_headers', import.meta.url), 'utf8'), url)

  // `vite preview` serves the same headers as Cloudflare Pages, so the end-to-end
  // tests run under the real Content-Security-Policy. The first block covers every page.
  const headers = Object.fromEntries(
    text
      .split('\n\n')[0]!
      .split('\n')
      .filter((line) => /^\s+[\w-]+:/.test(line))
      .map((line) => {
        const colon = line.indexOf(':')
        return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()]
      }),
  )

  return {
    plugins: [
      react(),
      tailwindcss(),
      preload(),
      { name: 'fill-headers', apply: 'build', closeBundle: () => writeFileSync('dist/_headers', text) },
    ],
    preview: { headers },
    // A font inside the stylesheet is downloaded by everyone, also by those whose language never uses it
    build: { assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined) },
    test: {
      environment: 'jsdom',
      include: ['tests/unit/**/*.test.{ts,tsx}'],
      setupFiles: ['tests/unit/setup.ts'],
      env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
    },
  }
})
