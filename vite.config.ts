import { readFileSync, writeFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

/** Allows the site's own Supabase project in the Content-Security-Policy, and nothing when it has none. */
const fillHeaders = (text: string, supabaseUrl: string | undefined) =>
  text.replaceAll(' SUPABASE_ORIGIN', supabaseUrl ? ` ${new URL(supabaseUrl).origin}` : '')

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
