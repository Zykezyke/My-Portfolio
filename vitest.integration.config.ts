import { defineConfig } from 'vitest/config'

// Runs against the local Supabase stack. See "Local Supabase" in README.md.
export default defineConfig({
  test: { include: ['tests/integration/**/*.test.ts'], fileParallelism: false, testTimeout: 20_000, hookTimeout: 30_000 },
})
