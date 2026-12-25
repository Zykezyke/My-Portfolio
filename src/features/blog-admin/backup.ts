import type { PostContent } from './api'

/* A copy of unsaved work in this browser, for when the connection or the tab goes away. */

const key = (id: string) => `blog-edit:${id}`

export const keepBackup = (id: string, content: PostContent) => {
  try {
    localStorage.setItem(key(id), JSON.stringify(content))
  } catch {
    // Storage is full or blocked. Autosave still runs.
  }
}
export const readBackup = (id: string): PostContent | null => {
  try {
    const found: unknown = JSON.parse(localStorage.getItem(key(id)) ?? 'null')
    return found && typeof found === 'object' && 'body' in found ? (found as PostContent) : null
  } catch {
    return null
  }
}
export const dropBackup = (id: string) => {
  try {
    localStorage.removeItem(key(id))
  } catch {
    // Nothing was stored
  }
}
