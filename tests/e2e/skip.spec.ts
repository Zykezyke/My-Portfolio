import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('motion', 'full'))
})

const opening = (page: Page) => page.locator('html[data-skippable]')
const visit = (page: Page, id: string) => page.evaluate((target) => document.getElementById(target)!.scrollIntoView({ behavior: 'instant' }), id)
/** Two quick clicks, or taps on a phone, in one place. */
const twice = async (page: Page, isMobile: boolean, x: number, y: number) => {
  if (!isMobile) return page.mouse.dblclick(x, y)
  // Sent together, since waiting for the first can take longer than a visitor would
  await Promise.all([page.touchscreen.tap(x, y), page.touchscreen.tap(x, y)])
}

test('two quick clicks end the opening being played, and only that one', async ({ page, isMobile }) => {
  await page.goto('/')
  const front = page.locator('canvas.powers-front')
  const { width, height } = page.viewportSize()!
  for (const id of ['intro', 'about', 'contact']) {
    if (id !== 'intro') await visit(page, id)
    await expect(opening(page)).toBeAttached()
    const from = Date.now()
    await twice(page, isMobile, width * 0.5, height * 0.5)
    await expect(front).toBeHidden({ timeout: 1000 })
    // Every opening takes at least two seconds by itself
    expect(Date.now() - from).toBeLessThan(1500)
    await expect(page.locator(`[data-covers="${id}"]`)).toBeHidden()
    await expect(opening(page)).not.toBeAttached()
  }
  // Contact swaps its text for a blurred copy meanwhile, and gives it back
  await expect(page.locator('[data-tipsy]')).toHaveCSS('opacity', '1')
  expect(await page.evaluate(() => getSelection()!.toString())).toBe('')
  // Sections in between still wait for their own
  for (const id of ['projects', 'skills', 'experience']) await expect(page.locator(`[data-covers="${id}"]`)).toBeVisible()
  await visit(page, 'skills')
  await expect(opening(page)).toBeAttached()
})

test('a link hidden behind an opening is not followed by accident', async ({ page, isMobile }) => {
  await page.goto('/')
  await expect(page.locator('canvas.powers-front')).toBeHidden({ timeout: 10_000 })
  await visit(page, 'contact')
  await expect(opening(page)).toBeAttached()
  const link = (await page.locator('#contact a').first().boundingBox())!
  const opened: string[] = []
  page.context().on('page', (tab) => opened.push(tab.url()))
  await twice(page, isMobile, link.x + link.width / 2, link.y + link.height / 2)
  await expect(page.locator('canvas.powers-front')).toBeHidden({ timeout: 1000 })
  await page.waitForTimeout(500)
  expect(opened).toEqual([])
  expect(new URL(page.url()).pathname).toBe('/')
})

test('a replayed opening can be skipped too, sound and all, but not by its hilt', async ({ page, isMobile }) => {
  await page.addInitScript(() => {
    localStorage.setItem('sound-sets-off', '["backgrounds"]')
    // Listens in on the limiter that all sound goes through
    const { createDynamicsCompressor } = AudioContext.prototype
    AudioContext.prototype.createDynamicsCompressor = function () {
      const master = createDynamicsCompressor.call(this)
      const ear = this.createAnalyser()
      master.connect(ear)
      const heard = new Float32Array(ear.fftSize)
      Object.assign(window, {
        loudness: () => {
          ear.getFloatTimeDomainData(heard)
          return Math.max(...heard.map(Math.abs))
        },
      })
      return master
    }
  })
  const loudness = () => page.evaluate(() => (window as unknown as { loudness: () => number }).loudness())
  await page.goto('/')
  await expect(page.locator('canvas.powers-front')).toBeHidden({ timeout: 10_000 })
  const hilt = page.getByRole('button', { name: 'Replay the Intro transition' })
  await hilt.click()
  // Clicked again where it is, without scrolling to it, since the page is on its way to the section
  await hilt.dispatchEvent('click')
  await expect(opening(page)).toBeAttached()
  await expect.poll(() => page.evaluate(() => 'loudness' in window)).toBe(true)
  // Past the sword leaving its sheath, and into the strike
  await page.waitForTimeout(900)
  await expect.poll(loudness, { intervals: [30] }).toBeGreaterThan(0.005)
  const { width, height } = page.viewportSize()!
  await twice(page, isMobile, width * 0.5, height * 0.4)
  await expect(page.locator('canvas.powers-front')).toBeHidden({ timeout: 1000 })
  await page.waitForTimeout(400)
  for (let i = 0; i < 5; i++) {
    expect(await loudness()).toBeLessThan(0.001)
    await page.waitForTimeout(60)
  }
})

test('the hammer rests after the opening and comes down only for an answer', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('player', JSON.stringify({ v: 1, name: 'Tester', key: '0'.repeat(32), claimed: true }))
    Object.assign(window, { sparks: 0, blows: 0 })
    const count = window as unknown as { sparks: number; blows: number }
    const { stroke } = CanvasRenderingContext2D.prototype
    CanvasRenderingContext2D.prototype.stroke = function (...args: [] | [Path2D]) {
      // The brightest sparks, which only fly from a strike
      if (this.strokeStyle === '#fff1c9') count.sparks++
      stroke.apply(this, args as [Path2D])
    }
    const { start } = AudioBufferSourceNode.prototype
    AudioBufferSourceNode.prototype.start = function (...args) {
      // The loop behind the page is far longer than a blow
      if (this.buffer!.duration < 2.5) count.blows++
      start.apply(this, args)
    }
  })
  const seen = () => page.evaluate(() => {
    const { sparks, blows } = window as unknown as { sparks: number; blows: number }
    return { sparks, blows }
  })
  await page.goto('/forge')
  await expect.poll(async () => (await seen()).sparks, { timeout: 10_000 }).toBeGreaterThan(0)
  await expect(page.locator('canvas.powers-front')).toBeHidden({ timeout: 10_000 })
  await page.getByRole('button', { name: 'Start forging' }).click()
  await page.waitForTimeout(1200)
  const resting = await seen()
  // Longer than the hammer used to go without a blow
  await page.waitForTimeout(6500)
  expect(await seen()).toEqual(resting)
  await page.locator('.answer').first().click()
  await expect.poll(async () => (await seen()).sparks).toBeGreaterThan(resting.sparks)
  expect((await seen()).blows).toBe(resting.blows + 1)
})
