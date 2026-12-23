import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

test('loads cleanly under the production security headers', async ({ page }) => {
  const problems: string[] = []
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) problems.push(message.text())
  })
  page.on('pageerror', (error) => problems.push(error.message))
  const response = await page.goto('/')
  expect(response?.headers()['content-security-policy']).toContain("default-src 'none'")
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  expect(problems).toEqual([])
})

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
    ['Skills', 'magatsumi'],
    ['About', 'kuregumo'],
    ['Contact', 'kumeyuri'],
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

test('every section draws its power, and choosing no motion holds it still', async ({ page }) => {
  await choose(page, 'full')
  await page.goto('/')
  for (const id of ['intro', 'about', 'projects', 'skills', 'experience', 'contact']) {
    await page.evaluate((target) => document.getElementById(target)!.scrollIntoView({ behavior: 'instant' }), id)
    await expect.poll(async () => (await picture(page)).painted, { message: id }).toBeGreaterThan(300)
  }
  const before = await picture(page)
  await expect.poll(async () => (await picture(page)).hash).not.toBe(before.hash)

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
  // Contact's opening swaps its text for a blurred copy, and must give the real text back
  await expect(page.locator('[data-tipsy]')).toHaveCSS('opacity', '1')
})

test('nothing covers the page while a visitor scrolls fast', async ({ page }) => {
  await choose(page, 'full')
  await page.goto('/')
  await expect(page.locator('canvas.powers-front')).not.toHaveAttribute('data-waiting')
  await expect.poll(() => covered(page), { intervals: [30] }).toBeGreaterThan(0.6)
  await expect(page.locator('canvas.powers-front')).toBeHidden({ timeout: 10_000 })
  // Down through the whole page and back up, looking at what lies over the content in every frame
  const seen = await page.evaluate(async () => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas.powers-front')!
    const end = document.documentElement.scrollHeight - window.innerHeight
    let shown = 0
    for (const way of [1, -1])
      for (let gone = 0; gone < end; gone += window.innerHeight * 0.3) {
        window.scrollTo({ top: way > 0 ? gone : end - gone, behavior: 'instant' })
        await new Promise(requestAnimationFrame)
        if (canvas.style.display !== 'none') shown++
      }
    return shown
  })
  expect(seen).toBe(0)
})

test('an opening lets go of a visitor who scrolls on fast, and otherwise plays only once', async ({ page }) => {
  await choose(page, 'full')
  await page.goto('/')
  await expect(page.locator('canvas.powers-front')).not.toHaveAttribute('data-waiting')
  const visit = (id: string) => page.evaluate((target) => document.getElementById(target)!.scrollIntoView({ behavior: 'instant' }), id)
  await visit('projects')
  await expect.poll(() => covered(page, 'projects'), { intervals: [30] }).toBeGreaterThan(0.6)
  await page.evaluate(() => window.scrollBy({ top: window.innerHeight, behavior: 'instant' }))
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  expect(await covered(page)).toBe(0)

  // Cut short, so it plays again, this time to its end
  await visit('projects')
  await expect.poll(() => covered(page, 'projects'), { intervals: [30] }).toBeGreaterThan(0.6)
  await expect.poll(() => covered(page), { timeout: 10_000 }).toBe(0)
  await visit('contact')
  await expect.poll(() => covered(page), { intervals: [30] }).toBeGreaterThan(0.6)
  await visit('projects')
  await page.waitForTimeout(900)
  expect(await covered(page)).toBe(0)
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
  await page.waitForTimeout(1200)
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
    await expect.poll(async () => (await picture(page)).painted).toBeGreaterThan(300)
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

test('reduced motion shows finished artwork without animating', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const running = await page.evaluate(() => document.getAnimations().length)
  expect(running).toBe(0)
  await expect.poll(async () => (await picture(page)).painted).toBeGreaterThan(300)
  expect(await covered(page)).toBe(0)
  await expect(page.locator('#experience .petal').first()).toHaveCSS('opacity', '1')
})
