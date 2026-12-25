/* The rules for usernames. Free of browser code, so the leaderboard's server function can use them
   too. `claim_name_for` in supabase/migrations checks the same ones. */

const ALLOWED = /^[A-Za-z][A-Za-z0-9_]{2,15}$/
const BLOCKED = /fuck|shit|cunt|bitch|nigg|fagg|whore|slut|retard|nazi|hitler|porn|penis|vagina|admin|moderator/
const DIGITS: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', _: '' }

export const isName = (value: unknown): value is string =>
  typeof value === 'string' && ALLOWED.test(value) && !BLOCKED.test(value.toLowerCase().replace(/[013457_]/g, (sign) => DIGITS[sign]!))
