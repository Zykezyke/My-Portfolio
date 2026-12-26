import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import { describe, pages } from './src/content/pages'

/** Allows the script inside index.html and the site's own Supabase project in the Content-Security-Policy, and no project when it has none. */
const fillHeaders = (text: string, html: string, supabaseUrl: string | undefined) => {
  const script = /<script>([^]*?)<\/script>/.exec(html)![1]!
  return text
    .replace('INLINE_SCRIPT', `'sha256-${createHash('sha256').update(script).digest('base64')}'`)
    .replaceAll(' SUPABASE_ORIGIN', supabaseUrl ? ` ${new URL(supabaseUrl).origin}` : '')
}

/** Which parts Phaser's own build switches on and off. Its files are used one by one, see src/features/game/view/phaser.ts */
const phaserParts = {
  'typeof CANVAS_RENDERER': 'true',
  'typeof WEBGL_RENDERER': 'true',
  ...Object.fromEntries(['WEBGL_DEBUG', 'EXPERIMENTAL', 'PLUGIN_3D', 'PLUGIN_CAMERA3D', 'PLUGIN_FBINSTANT', 'FEATURE_SOUND'].map((part) => [`typeof ${part}`, 'false'])),
}

export default defineConfig(({ mode, command }) => {
  // Cloudflare names the branch it builds. The live site is built from `live`, and every other branch is a test copy
  const branch = process.env.CF_PAGES_BRANCH
  const playtest = command === 'serve' || process.env.PLAYTEST === '1' || (branch !== undefined && branch !== 'live' && branch !== 'main')
  const url = process.env.VITEST ? undefined : loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_URL
  const text = fillHeaders(...(['./public/_headers', './index.html'].map((file) => readFileSync(new URL(file, import.meta.url), 'utf8')) as [string, string]), url)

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
    define: { ...phaserParts, __PLAYTEST__: JSON.stringify(playtest) },
    // The development server prepares packages by itself, without the line above
    optimizeDeps: { rolldownOptions: { transform: { define: phaserParts } } },
    plugins: [
      react(),
      tailwindcss(),
      { name: 'page-details', transformIndexHtml: (html) => describe(html, pages.home) },
      {
        // Cloudflare Pages answers /forge with forge.html, and an address without a file of its own with index.html
        name: 'page-files',
        apply: 'build',
        closeBundle: () => {
          const home = readFileSync('dist/index.html', 'utf8')
          for (const page of [pages.forge, pages.trial, pages.blog]) writeFileSync(`dist${page.path}.html`, describe(home, page))
        },
      },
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
