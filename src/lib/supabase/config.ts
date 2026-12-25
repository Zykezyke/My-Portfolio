/* Kept apart from the client, so the portfolio can check this without loading Supabase. */
export const supabaseUrl: string = import.meta.env.VITE_SUPABASE_URL ?? ''
export const supabaseKey: string = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''

/** Names the site to Cloudflare's bot check, see botCheck.ts. Public too. */
export const turnstileKey: string = import.meta.env.VITE_TURNSTILE_SITE_KEY ?? ''

/** False until the site is given a Supabase project. The portfolio then has no blog link. */
export const blogEnabled = Boolean(supabaseUrl && supabaseKey)
