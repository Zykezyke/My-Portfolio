import base from './playwright.config'

// The blog against the local Supabase stack. One test at a time, since they share its database.
export default { ...base, testIgnore: [], testMatch: 'blog.spec.ts', workers: 1, fullyParallel: false, use: { ...base.use, actionTimeout: 8000 } }
