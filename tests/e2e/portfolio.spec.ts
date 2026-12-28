import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

test('loads cleanly under the production security headers', async ({ page }) => {
  const problems: string[] = []
  page.on('console', (message) => {
    // Chrome's note that sound waits for a click, which it does on purpose
    if (['error', 'warning'].includes(message.type()) && !/AudioContext/.test(message.text())) problems.push(message.text())
  })
  page.on('pageerror', (error) => problems.push(error.message))
  const response = await page.goto('/')
  expect(response?.headers()['content-security-policy']).toContain("default-src 'none'")
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  expect(problems).toEqual([])
})

for (const [path, file, sign] of [
  ['/', /\/assets\/index-[\w-]+\.js$/, 'Zyke R. Victoria'],
  ['/', /\/assets\/index-[\w-]+\.css$/, 'Zyke R. Victoria'],
  ['/forge', /\/assets\/ForgeApp-[\w-]+\.js$/, 'The Forge'],
] as const) {
  /** Keeps the file away for the first visits, however often the browser asks for it in each. */
  const missing = async (page: Page, visits: number) => {
    let visit = 0
    page.on('request', (request) => request.isNavigationRequest() && visit++)
    await page.route(file, (route) => (visit <= visits ? route.fulfill({ status: 404, contentType: 'text/html', body: 'Not found' }) : route.fallback()))
  }

  test(`${path} loads again by itself when ${file.source} is missing for a moment`, async ({ page }) => {
    await missing(page, 1)
    await page.goto(path)
    await page.waitForEvent('load')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(sign)
    await expect(page.locator('body')).toHaveCSS('margin', '0px')
  })

  test(`${path} doesn’t keep loading again when ${file.source} stays missing`, async ({ page }) => {
    let loads = 0
    page.on('load', () => loads++)
    await missing(page, Infinity)
    await page.goto(path)
    await page.waitForTimeout(4500)
    expect(loads).toBe(2)
    if (path === '/forge') await expect(page.getByRole('heading', { name: 'This page didn’t load' })).toBeVisible()
  })
}

test('has no detectable accessibility violations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([])
})

test('never scrolls sideways, down to 320px', async ({ page }) => {
  await page.goto('/')
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    const overflow = await page.evaluate(() => {
      window.scrollTo(500, 0)
      return window.scrollX
    })
    expect(overflow, `at ${width}px`).toBe(0)
  }
})

test('navigation moves to a section, marks it active and changes the palette', async ({ page, isMobile }) => {
  await page.goto('/')
  for (const [name, blade] of [
    ['Skills', 'kumeyuri'],
    ['About', 'kuregumo'],
    ['Contact', 'magatsumi'],
  ] as const) {
    if (isMobile) await page.getByRole('button', { name: 'Menu' }).click()
    const link = page.getByRole('navigation').getByRole('link', { name })
    await link.click()
    await expect(page.locator(`#${name.toLowerCase()} h2`)).toBeInViewport()
    await expect(page.locator('html')).toHaveAttribute('data-blade', blade)
    await expect(page.locator(`nav a[href="#${name.toLowerCase()}"]`)).toHaveAttribute('aria-current', 'location')
  }
})

/** Fixes the mode, since test machines are slow enough for the automatic one to change midway. */
const choose = (page: Page, motion: string) => page.addInitScript((value) => localStorage.setItem('motion', value), motion)

/** A cheap fingerprint of what the powers canvas currently shows. */
const picture = (page: Page) =>
  page.locator('canvas.powers:not(.powers-front)').evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
    let painted = 0
    let hash = 0
    for (let i = 3; i < data.length; i += 44) {
      if (data[i]) painted++
      hash = (hash * 31 + data[i]! + data[i - 1]!) | 0
    }
    return { painted, hash }
  })

/** Phones keep the motion menu in the panel with the sounds. */
const settings = (page: Page, isMobile: boolean) => page.getByRole('button', { name: isMobile ? 'Sound and motion settings' : 'Choose sounds' })

test('every section draws its power, and choosing no motion holds it still', async ({ page, isMobile }) => {
  await choose(page, 'full')
  await page.goto('/')
  for (const id of ['intro', 'about', 'projects', 'skills', 'experience', 'contact']) {
    await page.evaluate((target) => document.getElementById(target)!.scrollIntoView({ behavior: 'instant' }), id)
    await expect.poll(async () => (await picture(page)).painted, { message: id, timeout: 10_000 }).toBeGreaterThan(300)
  }
  const before = await picture(page)
  await expect.poll(async () => (await picture(page)).hash).not.toBe(before.hash)

  if (isMobile) await settings(page, isMobile).click()
  await page.getByRole('combobox', { name: 'Motion' }).selectOption('none')
  await page.waitForTimeout(300)
  const held = await picture(page)
  await page.waitForTimeout(400)
  expect(await picture(page)).toEqual(held)
})

/** How much of the window, or of one section in it, the openings canvas is hiding, from 0 to 1. */
const covered = (page: Page, id?: string) =>
  page.locator('canvas.powers-front').evaluate((canvas: HTMLCanvasElement, section) => {
    const lies = canvas.getBoundingClientRect()
    // Hidden from view altogether once nothing is left to cover
    if (!lies.height) return 0
    const box = section ? document.getElementById(section)!.getBoundingClientRect() : { top: 0, bottom: window.innerHeight }
    // Clear of the slanted borders
    const slant = section ? window.innerWidth * 0.08 + 40 : 0
    const scale = canvas.height / lies.height
    const from = Math.round((Math.max(0, box.top + slant) - lies.top) * scale)
    const to = Math.round((Math.min(window.innerHeight, box.bottom - slant) - lies.top) * scale)
    const { data } = canvas.getContext('2d')!.getImageData(0, from, canvas.width, to - from)
    let hidden = 0
    for (let i = 3; i < data.length; i += 44) if (data[i]) hidden++
    return hidden / (data.length / 44)
  }, id)

test('each opening covers its section, then clears completely', async ({ page }) => {
  await choose(page, 'full')
  await page.goto('/')
  await expect(page.locator('canvas.powers-front')).not.toHaveAttribute('data-waiting')
  for (const id of ['about', 'projects', 'skills', 'experience', 'contact']) {
    await page.evaluate((target) => document.getElementById(target)!.scrollIntoView({ behavior: 'instant' }), id)
    await expect.poll(() => covered(page, id), { message: `${id} is covered`, intervals: [30] }).toBeGreaterThan(0.6)
    await expect.poll(() => covered(page, id), { message: `${id} is clear`, timeout: 10_000 }).toBe(0)
  }
  // Skills' opening swaps its text for a blurred copy, and must give the real text back
  await expect(page.locator('[data-tipsy]')).toHaveCSS('opacity', '1')
})

test("Skills' blurred text shows only what the page shows", async ({ page }) => {
  await choose(page, 'full')
  await page.addInitScript(() => {
    const drawn = new Set<string>()
    const { fillText } = CanvasRenderingContext2D.prototype
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      drawn.add(args[0])
      fillText.apply(this, args)
    }
    Object.assign(window, { drawn })
  })
  await page.goto('/')
  await expect(page.locator('canvas.powers-front')).toBeHidden({ timeout: 10_000 })
  await page.evaluate(() => document.getElementById('skills')!.scrollIntoView({ behavior: 'instant' }))
  const drawn = () => page.evaluate(() => [...(window as unknown as { drawn: Set<string> }).drawn])
  await expect.poll(drawn, { timeout: 10_000 }).toContain('React')
  expect((await drawn()).join(' ')).not.toMatch(/opens|tab\)/)
})

test('sound is on from the start, can be muted at once or by set, and that is remembered', async ({ page, isMobile }) => {
  await choose(page, 'full')
  await page.addInitScript(() => {
    Object.assign(window, { sounds: 0 })
    const { start } = AudioBufferSourceNode.prototype
    AudioBufferSourceNode.prototype.start = function (...args) {
      ;(window as unknown as { sounds: number }).sounds++
      start.apply(this, args)
    }
  })
  const sounds = () => page.evaluate(() => (window as unknown as { sounds: number }).sounds)
  await page.goto('/')
  await expect(page.locator('canvas.powers-front')).toBeHidden({ timeout: 10_000 })
  // Browsers wait for a click or key before they let a page make sound
  await expect(page.getByRole('button', { name: 'Start sound' })).toBeVisible()
  expect(await sounds()).toBe(0)
  await page.getByRole('heading', { level: 1 }).click()
  await expect.poll(sounds).toBeGreaterThan(0)

  // The sword leaving its sheath, then the opening's own sound
  const replay = page.getByRole('button', { name: 'Replay the Intro transition' })
  let before = await sounds()
  await replay.click()
  await expect.poll(sounds).toBe(before + 2)

  // Without the openings, only the sword is heard
  await settings(page, isMobile).click()
  await page.getByRole('switch', { name: 'Section openings' }).uncheck()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('switch', { name: 'Section openings' })).toBeHidden()
  await page.waitForTimeout(3000)
  before = await sounds()
  await replay.click()
  await page.waitForTimeout(1500)
  expect(await sounds()).toBe(before + 1)

  await page.getByRole('button', { name: 'Sound: on' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Sound: off' })).toBeVisible()
  await page.keyboard.press('Shift')
  await page.waitForTimeout(500)
  expect(await sounds()).toBe(0)
  await settings(page, isMobile).click()
  await expect(page.getByRole('switch', { name: 'Section openings' })).not.toBeChecked()
})

test('sections stay hidden until their opening, however fast a visitor scrolls', async ({ page }) => {
  await choose(page, 'full')
  await page.goto('/')
  await expect(page.locator('canvas.powers-cover')).toHaveCount(6)
  await expect(page.locator('canvas.powers-front')).toBeHidden({ timeout: 10_000 })
  // Looks right after each jump, before anything had a chance to be drawn again
  const bare = await page.evaluate(async () => {
    const end = document.documentElement.scrollHeight - window.innerHeight
    const seen: string[] = []
    for (const way of [1, -1])
      for (let gone = window.innerHeight * 1.5; gone < end; gone += window.innerHeight * 0.4) {
        window.scrollTo({ top: way > 0 ? gone : end - gone + window.innerHeight * 1.5, behavior: 'instant' })
        for (const x of [0.1, 0.5, 0.9])
          for (const y of [0.2, 0.5, 0.8]) {
            const top = document.elementFromPoint(window.innerWidth * x, window.innerHeight * y)
            if (top?.closest('main > section:not(#intro)') && !top.closest('.hilt')) seen.push(top.outerHTML.slice(0, 80))
          }
        await new Promise(requestAnimationFrame)
      }
    return seen
  })
  expect(bare).toEqual([])
})

test('an opening that has begun keeps going when the visitor leaves, and plays only once', async ({ page }) => {
  await choose(page, 'full')
  await page.goto('/')
  const cover = page.locator('[data-covers="projects"]')
  const visit = (id: string) => page.evaluate((target) => document.getElementById(target)!.scrollIntoView({ behavior: 'instant' }), id)
  await expect(page.locator('canvas.powers-front')).toBeHidden({ timeout: 10_000 })
  await visit('projects')
  await expect.poll(() => covered(page, 'projects'), { intervals: [30] }).toBeGreaterThan(0.6)
  await visit('intro')
  await expect(cover).toBeHidden()
  await page.waitForTimeout(2500)
  await visit('projects')
  await page.waitForTimeout(500)
  expect(await covered(page)).toBe(0)
  await expect(cover).toBeHidden()
})

test("clicking the hilt of a section's sword plays its opening again", async ({ page }) => {
  await choose(page, 'full')
  await page.goto('/')
  await expect(page.locator('canvas.powers-front')).toBeHidden({ timeout: 10_000 })
  await page.getByRole('button', { name: 'Replay the Intro transition' }).click()
  // The cover standing in around the opening must stay inside the section, left and right
  const spills = page.locator('[data-covers="intro"]').evaluate(async (veil: HTMLElement) => {
    const found: string[] = []
    let holes = 0
    for (const start = performance.now(); performance.now() - start < 3000; await new Promise(requestAnimationFrame)) {
      const points = [...veil.style.clipPath.matchAll(/(0|100)(?:%|px)? (-?[\d.]+)px/g)].map(([, x, y]) => [x, Number(y)] as const)
      const [edge, hole] = [points.slice(0, 5), points.slice(5)]
      if (veil.style.display === 'none' || !hole.length) continue
      holes++
      for (const [x, y] of hole) {
        const sides = edge.filter(([side]) => side === x).map(([, at]) => at)
        if (y < Math.min(...sides) - 0.2 || y > Math.max(...sides) + 0.2) found.push(veil.style.clipPath)
      }
    }
    return { holes, found }
  })
  await expect.poll(() => covered(page, 'intro'), { intervals: [30] }).toBeGreaterThan(0.6)
  expect((await spills).holes).toBeGreaterThan(0)
  expect((await spills).found).toEqual([])
  await expect(page.locator('canvas.powers-front')).toBeHidden({ timeout: 10_000 })
  await expect(page.locator('[data-covers="intro"]')).toBeHidden()
})

test('a section picked from the menu shows at once, and the others still wait for their openings', async ({ page, isMobile }) => {
  await choose(page, 'full')
  await page.goto('/')
  await expect(page.locator('canvas.powers-front')).toBeHidden({ timeout: 10_000 })
  if (isMobile) await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('navigation').getByRole('link', { name: 'Skills' }).click()
  await expect(page.locator('[data-covers="skills"]')).toBeHidden()
  await expect(page.locator('#skills h2')).toBeInViewport()
  await page.waitForTimeout(500)
  expect(await covered(page, 'skills')).toBe(0)
  await expect(page.locator('[data-covers="projects"]')).toBeVisible()
  // The hilt still plays it
  await page.getByRole('button', { name: 'Replay the Skills transition' }).evaluate((hilt: HTMLElement) => hilt.click())
  await expect.poll(() => covered(page, 'skills'), { intervals: [30] }).toBeGreaterThan(0.6)
})

test('an address without a page says so', async ({ page }) => {
  await page.goto('/nope')
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.getByRole('link', { name: 'Go to the portfolio' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Zyke R. Victoria' })).toBeVisible()
})

test('the resume downloads, and is a PDF', async ({ page }) => {
  await choose(page, 'none')
  await page.goto('/')
  const links = page.getByRole('link', { name: 'Download resume' })
  await expect(links).toHaveCount(2)
  const [download] = await Promise.all([page.waitForEvent('download'), links.first().click()])
  expect(download.suggestedFilename()).toBe('zyke-victoria-resume.pdf')
  expect((await page.request.get('/zyke-victoria-resume.pdf')).headers()['content-type']).toBe('application/pdf')
})

test('nothing is covered or replayed with motion off', async ({ page }) => {
  await choose(page, 'none')
  await page.goto('/')
  await expect(page.locator('canvas.powers-front')).toBeHidden()
  for (const cover of await page.locator('canvas.powers-cover').all()) await expect(cover).toBeHidden()
  await expect(page.getByRole('button', { name: /^Replay/ })).toHaveCount(0)
})

for (const [way, id, neighbour] of [
  ['down', 'skills', 'projects'],
  ['up', 'about', 'projects'],
] as const)
  test(`an opening waits until its section is properly on screen, scrolling ${way}`, async ({ page }) => {
    await choose(page, 'full')
    await page.goto('/')
    await expect(page.locator('canvas.powers-front')).not.toHaveAttribute('data-waiting')
    /** Scrolls so that the section fills this much of the window, from the side it comes in by. */
    const show = (part: number) =>
      page.evaluate(
        ([target, share, down]) => {
          const { top, bottom } = document.getElementById(target)!.getBoundingClientRect()
          window.scrollBy({ top: down ? top - window.innerHeight * (1 - share) : bottom - window.innerHeight * share, behavior: 'instant' })
        },
        [id, part, way === 'down'] as const,
      )
    // Resting between two sections, only the one that shows more opens
    await show(0.4)
    await expect.poll(() => covered(page, neighbour), { intervals: [30] }).toBeGreaterThan(0.6)
    expect(await covered(page, id)).toBe(0)
    await expect(page.locator(`[data-covers="${id}"]`)).toBeVisible()
    await expect.poll(() => covered(page), { timeout: 10_000 }).toBe(0)
    await show(0.8)
    await expect.poll(() => covered(page, id), { intervals: [30] }).toBeGreaterThan(0.6)
    await expect.poll(() => covered(page, id), { timeout: 10_000 }).toBe(0)
  })

test('links to other websites open in a new tab', async ({ page }) => {
  await page.goto('/')
  const links = page.locator('a[href^="http"]')
  expect(await links.count()).toBeGreaterThan(0)
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link).toHaveAttribute('rel', /noopener/)
    await expect(link).toHaveAccessibleName(/opens in a new tab/)
  }
})

test('screenshots turn by themselves on narrow screens, and can be stepped through and paused', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'They are a plain row on wide screens')
  await choose(page, 'full')
  await page.goto('/')
  const carousel = page.getByRole('group', { name: 'FormFix screenshots' })
  const middle = carousel.locator('[data-away="0"] figcaption')
  await carousel.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await expect(middle).toHaveText('Plan the week')
  await expect(middle).toHaveText('Choose an exercise', { timeout: 6000 })
  await carousel.getByRole('button', { name: 'Pause' }).click()
  await carousel.getByRole('button', { name: 'Previous' }).click()
  await carousel.getByRole('button', { name: 'Previous' }).click()
  await expect(middle).toHaveText('Look back in the journal')
  await page.waitForTimeout(4000)
  await expect(middle).toHaveText('Look back in the journal')
})

test('the fire follows a visitor who scrolls back up', async ({ page }) => {
  await choose(page, 'full')
  await page.goto('/')
  await expect(page.locator('canvas.powers-front')).not.toHaveAttribute('data-waiting')
  // In by the bottom of the section, then up past what was on screen when the feathers caught fire
  await page.evaluate(() => {
    const { bottom } = document.getElementById('projects')!.getBoundingClientRect()
    window.scrollBy({ top: bottom - window.innerHeight, behavior: 'instant' })
  })
  await expect.poll(() => covered(page), { intervals: [30] }).toBeGreaterThan(0.6)
  await page.waitForTimeout(600)
  // As fast as a visitor can go before the opening lets go of them
  await page.evaluate(async () => {
    const from = window.scrollY
    const start = performance.now()
    let up = 0
    while (up < 1) {
      await new Promise(requestAnimationFrame)
      up = Math.min(1, ((performance.now() - start) / 1000) * 1.6)
      window.scrollTo({ top: from - up * window.innerHeight, behavior: 'instant' })
    }
  })
  await expect.poll(() => covered(page), { intervals: [30] }).toBeGreaterThan(0.3)
  // From here the fire has to eat its way through, never in one step
  let last = await covered(page)
  while (last > 0) {
    const now = await covered(page)
    expect(last - now).toBeLessThan(0.45)
    last = now
  }
})

for (const mode of ['full', 'none'] as const)
  test(`artwork scrolls together with the page (${mode})`, async ({ page }) => {
    await choose(page, mode)
    await page.goto('/')
    await expect.poll(async () => (await picture(page)).painted, { timeout: 10_000 }).toBeGreaterThan(300)
    // Measured before any script can redraw, which is when the artwork used to be left behind
    const moved = await page.evaluate(() => {
      const top = () => document.querySelector('canvas.powers')!.getBoundingClientRect().top
      const before = top()
      window.scrollBy({ top: 60, behavior: 'instant' })
      return before - top()
    })
    expect(moved).toBeCloseTo(60, 0)
  })

test('steps down by itself when the system cannot keep up', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 16 })
    Object.defineProperty(navigator, 'deviceMemory', { value: 16 })
    // A screen that only manages about 12 frames a second
    window.requestAnimationFrame = (paint) => window.setTimeout(() => paint(performance.now()), 80)
    window.cancelAnimationFrame = (id) => window.clearTimeout(id)
  })
  await page.goto('/')
  const html = page.locator('html')
  await expect(html).toHaveAttribute('data-motion', 'full')
  await expect(html).toHaveAttribute('data-motion', 'reduced', { timeout: 14_000 })
  await expect(html).toHaveAttribute('data-motion', 'none', { timeout: 14_000 })
})

test('the artwork gets coarser while the system is busy, and sharp again after', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 16 })
    Object.defineProperty(navigator, 'deviceMemory', { value: 16 })
    // Refreshes come in real time or slower, but the page is told they are this far apart
    let told = 0
    window.requestAnimationFrame = (paint) => window.setTimeout(() => paint((told += document.documentElement.dataset.busy ? 60 : 16)), 16)
    window.cancelAnimationFrame = (id) => window.clearTimeout(id)
  })
  await page.goto('/')
  const width = () => page.locator('canvas').first().evaluate((canvas: HTMLCanvasElement) => canvas.width)
  await expect.poll(width).toBeGreaterThan(300)
  await page.waitForTimeout(500)
  const sharp = await width()
  await page.evaluate(() => (document.documentElement.dataset.busy = 'yes'))
  await expect.poll(width, { timeout: 10_000 }).toBeLessThan(sharp * 0.6)
  await page.evaluate(() => delete document.documentElement.dataset.busy)
  await expect.poll(width, { timeout: 25_000 }).toBe(sharp)
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'full')
})

test('reduced motion shows finished artwork without animating', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const running = await page.evaluate(() => document.getAnimations().length)
  expect(running).toBe(0)
  await expect.poll(async () => (await picture(page)).painted).toBeGreaterThan(300)
  expect(await covered(page)).toBe(0)
  await expect(page.locator('#experience .petal').first()).toHaveCSS('opacity', '1')
})

for (const path of ['/', '/forge', '/trial'])
  test(`the first click on the sound button starts sound on ${path}`, async ({ page }) => {
    // The game's opening asks for a press of its own, which would start sound first
    if (path === '/trial') await page.addInitScript(() => localStorage.setItem('motion', 'none'))
    await page.goto(path)
    const running = page.getByRole('button', { name: 'Sound: on' })
    await page.getByRole('button', { name: 'Start sound' }).click()
    await expect(running).toBeVisible()
    await running.click()
    await page.getByRole('button', { name: 'Sound: off' }).click()
    await expect(running).toBeVisible()
  })

test('what a page needs first is loaded before anyone clicks', async ({ page }) => {
  const asked: string[] = []
  page.on('requestfinished', (request) => /\.mp3$/.test(request.url()) && asked.push(request.url().replace(/.*\/(.+)-[\w-]{8}\.mp3$/, '$1')))
  await page.goto('/')
  await expect.poll(() => asked).toEqual(expect.arrayContaining(['unsheathe', 'tap', 'enten', 'kuregumo']))
  // The loops wait until someone is listening, and openings further down until they are next
  await page.waitForLoadState('networkidle')
  expect(asked.filter((name) => name.endsWith('-loop'))).toEqual([])
  expect(asked).not.toContain('magatsumi')
  await page.mouse.click(5, 300)
  await expect.poll(() => asked).toContain('enten-loop')
})

test('the first opening waits for its sound to load, but never for a press, and not for long', async ({ page }) => {
  await choose(page, 'full')
  let arrive = () => {}
  const arrived = new Promise<void>((resolve) => (arrive = resolve))
  await page.route(/\/enten-[\w-]{8}\.mp3$/, async (route) => {
    await arrived
    await route.continue().catch(() => {})
  })
  await page.goto('/')
  const opening = page.locator('html[data-skippable]')
  await expect(page.locator('.loading-bar')).toBeVisible()
  await page.waitForTimeout(1500)
  await expect(opening).not.toBeAttached()
  await expect(page.locator('[data-covers="intro"]')).toBeVisible()
  arrive()
  await expect(opening).toBeAttached({ timeout: 3000 })
  await expect(page.locator('.loading-bar')).toHaveCount(0)
})

test('a sound that never arrives keeps nobody out', async ({ page }) => {
  await choose(page, 'full')
  await page.route(/\/enten-[\w-]{8}\.mp3$/, () => {})
  await page.goto('/')
  await expect(page.locator('html[data-skippable]')).toBeAttached({ timeout: 9000 })
  await expect(page.locator('canvas.powers-front')).toBeHidden({ timeout: 9000 })
})

test('no sound is loaded for a visitor who has turned it off', async ({ page }) => {
  await choose(page, 'full')
  const sounds: string[] = []
  page.on('request', (request) => /\.mp3$/.test(request.url()) && sounds.push(request.url()))
  await page.addInitScript(() => localStorage.setItem('sound', 'off'))
  await page.goto('/')
  await expect(page.locator('html[data-skippable]')).toBeAttached()
  await expect(page.locator('html')).not.toHaveAttribute('data-first-swipe')
  expect(sounds).toEqual([])
})

test('the first swipe on a phone scrolls the page and starts sound', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A mouse wheel never lets a page make sound')
  await choose(page, 'none')
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-first-swipe')
  const touch = await page.context().newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 200, y }] })
  const swipe = async () => {
    const from = await page.evaluate(() => window.scrollY)
    await send('touchStart', 600)
    for (let y = 580; y >= 300; y -= 20) await send('touchMove', y)
    await send('touchEnd')
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(from + 200)
  }
  await swipe()
  await expect(page.getByRole('button', { name: 'Sound: on' })).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-first-swipe')
  // The browser's own again
  await swipe()
})

test('each page has its own title and picture before any script runs', async ({ request }) => {
  for (const [path, title] of [
    ['/', 'Zyke R. Victoria, Software Developer // Security Associate'],
    ['/forge', 'The Forge | Zyke R. Victoria'],
    ['/trial', 'The Endless Trial | Zyke R. Victoria'],
    ['/blog', 'Blog | Zyke R. Victoria'],
  ] as const) {
    const html = await (await request.get(path)).text()
    expect(html).toContain(`<title>${title}</title>`)
    const picture = /property="og:image" content="https:\/\/zrvictoria\.com([^"]+)"/.exec(html)![1]!
    expect((await request.get(picture)).headers()['content-type']).toBe('image/jpeg')
  }
})
