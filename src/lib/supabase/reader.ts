import { PostgrestClient } from '@supabase/postgrest-js'
import { StorageClient } from '@supabase/storage-js'
import { supabaseKey, supabaseUrl } from './config'
import type { Database } from './database.types'

/* What the public blog reads with: only the database and the files. The full client in client.ts also
   brings sign-in and live updates, which visitors never use and would have to download. */

// Falls back to an address that can never resolve, so an unconfigured build still loads
const url = supabaseUrl || 'https://unconfigured.invalid'
const headers = { apikey: supabaseKey || 'none', Authorization: `Bearer ${supabaseKey || 'none'}` }

export const reader = new PostgrestClient<Database>(`${url}/rest/v1`, { headers })
export const readerFiles = new StorageClient(`${url}/storage/v1`, headers)
