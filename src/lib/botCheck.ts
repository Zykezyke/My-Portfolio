import { turnstileKey } from './supabase/config'

/* Cloudflare Turnstile, which tells people from bots. It is only downloaded when a username is claimed or
   a score is posted. Most visitors never see it. The others tick a box at the bottom of the screen. */

interface Turnstile {
  render: (box: HTMLElement, options: Record<string, unknown>) => string | undefined
  remove: (id: string) => void
}

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
/** For the check by itself, and for someone who has to tick the box. */
const PATIENCE = { alone: 20_000, asked: 120_000 }

let loading: Promise<Turnstile> | undefined
const load = () =>
  (loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script')
    const fail = () => {
      // The next try starts over
      loading = undefined
      script.remove()
      reject(new Error('The bot check didn’t load'))
    }
    const late = setTimeout(fail, 10_000)
    script.onerror = () => {
      clearTimeout(late)
      fail()
    }
    script.onload = () => {
      clearTimeout(late)
      const { turnstile } = window as { turnstile?: Turnstile }
      if (turnstile) resolve(turnstile)
      else fail()
    }
    script.src = SCRIPT
    document.head.append(script)
  }))

/** Runs the check and returns its token, which the server accepts once. Throws if it can't run or isn't passed. */
export const passBotCheck = async (): Promise<string> => {
  if (!turnstileKey) throw new Error('The bot check has no key')
  const turnstile = await load()
  const box = document.createElement('div')
  box.className = 'bot-check'
  const note = document.createElement('p')
  note.setAttribute('role', 'status')
  const widget = document.createElement('div')
  box.append(note, widget)
  // An open dialog covers the rest of the page
  const parent = document.querySelector('dialog[open]') ?? document.body
  parent.append(box)
  let id: string | undefined
  let late: ReturnType<typeof setTimeout> | undefined
  try {
    return await new Promise<string>((resolve, reject) => {
      const fail = () => reject(new Error('The bot check wasn’t passed'))
      late = setTimeout(fail, PATIENCE.alone)
      id = turnstile.render(widget, {
        sitekey: turnstileKey,
        theme: 'dark',
        appearance: 'interaction-only',
        retry: 'never',
        callback: resolve,
        'error-callback': () => {
          fail()
          return true
        },
        'timeout-callback': fail,
        'unsupported-callback': fail,
        'before-interactive-callback': () => {
          clearTimeout(late)
          late = setTimeout(fail, PATIENCE.asked)
          box.dataset.asking = ''
          note.textContent = 'One quick check that you’re not a bot:'
        },
      })
    })
  } finally {
    clearTimeout(late)
    if (id) turnstile.remove(id)
    box.remove()
  }
}
