import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Options = Record<'callback' | 'error-callback' | 'before-interactive-callback', (token?: string) => void>

/** The module with Cloudflare's script already answered: `run` is what the widget does once it is drawn. */
const withWidget = async (run: (options: Options) => void) => {
  vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key')
  const remove = vi.fn()
  vi.stubGlobal('turnstile', { remove, render: (_box: HTMLElement, options: Options) => (queueMicrotask(() => run(options)), 'widget') })
  vi.spyOn(document.head, 'append').mockImplementation((script) => queueMicrotask(() => (script as HTMLScriptElement).onload?.(new Event('load'))))
  vi.resetModules()
  return { ...(await import('../../src/lib/botCheck')), remove }
}
const box = () => document.querySelector<HTMLElement>('.bot-check')

describe('the bot check', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('gives its token and leaves nothing behind', async () => {
    const { passBotCheck, remove } = await withWidget((widget) => widget.callback('token'))
    expect(await passBotCheck()).toBe('token')
    expect(remove).toHaveBeenCalledWith('widget')
    expect(box()).toBeNull()
  })

  it('fails when it isn’t passed, or never answers', async () => {
    const refused = await withWidget((widget) => widget['error-callback']())
    await expect(refused.passBotCheck()).rejects.toThrow()
    const silent = await withWidget(() => {})
    const waiting = expect(silent.passBotCheck()).rejects.toThrow()
    await vi.advanceTimersByTimeAsync(20_000)
    await waiting
    expect(box()).toBeNull()
  })

  it('shows itself, and waits longer, when someone has to tick the box', async () => {
    let widget!: Options
    const { passBotCheck } = await withWidget((options) => {
      widget = options
      options['before-interactive-callback']()
    })
    const token = passBotCheck()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(box()?.dataset.asking).toBe('')
    expect(box()).toHaveTextContent('not a bot')
    widget.callback('late')
    expect(await token).toBe('late')
  })
})
