// Writes the running local Supabase stack's address and keys to .env.local (git-ignored).
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const out = execFileSync('npx', ['supabase', 'status', '--output', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
const status = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1))
writeFileSync(
  '.env.local',
  `VITE_SUPABASE_URL=${status.API_URL}
VITE_SUPABASE_PUBLISHABLE_KEY=${status.PUBLISHABLE_KEY}
# Cloudflare's key for tests, which always passes. Its secret is in supabase/config.jsonc.
VITE_TURNSTILE_SITE_KEY=1x00000000000000000000AA
# For the tests only. Vite never puts names without VITE_ in the site.
LOCAL_SUPABASE_SECRET_KEY=${status.SECRET_KEY}
LOCAL_SUPABASE_DB_URL=${status.DB_URL}
`,
)
console.log('Wrote .env.local')
