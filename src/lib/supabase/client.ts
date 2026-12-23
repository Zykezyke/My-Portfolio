import { createClient } from '@supabase/supabase-js'
import { supabaseKey, supabaseUrl } from './config'
import type { Database } from './database.types'

// Falls back to an address that can never resolve, so an unconfigured build still loads
export const supabase = createClient<Database>(supabaseUrl || 'https://unconfigured.invalid', supabaseKey || 'none')
