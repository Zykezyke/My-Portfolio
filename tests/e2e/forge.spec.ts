import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/** Not taken yet, for a site built with the local database, which keeps names between runs. */
const newName = () => `H${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`

const audit = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([])
}

test('can be finished with the keyboard alone and without motion, on every step accessible', async ({ page }) => {
  const problems: string[] = []
  page.on('console', (message) => {
    // Chrome's note that sound waits for a click, which it does on purpose
    if (['error', 'warning'].includes(message.type()) && !/AudioContext/.test(message.text())) problems.push(message.text())
  })
  page.on('pageerror', (error) => problems.push(error.message))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/forge')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await audit(page)
  await page.getByRole('textbox', { name: 'Pick a username' }).fill(newName())
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Question 1 of 10')
  await audit(page)
  for (const option of await page.getByRole('switch').all()) await option.press('Space')
  await expect(page.getByRole('region', { name: 'Your traits so far' })).toBeVisible()
  await audit(page)
  await page.getByRole('heading', { level: 1 }).focus()
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByRole('heading', { level: 1 })).toContainText(`Question ${i} of 10`)
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
  }
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Your blade is')
  await audit(page)
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
  expect(problems).toEqual([])
})

test('never scrolls sideways, down to 320px', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/forge')
  const check = async (step: string) => {
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      const overflow = await page.evaluate(() => {
        window.scrollTo(500, 0)
        return window.scrollX
      })
      expect(overflow, `${step} at ${width}px`).toBe(0)
    }
  }
  await check('start')
  await page.getByRole('textbox').fill(newName())
  await page.getByRole('button', { name: 'Start forging' }).click()
  await check('question')
  for (const option of await page.getByRole('switch').all()) await option.check()
  await check('question with both switches on')
  for (let i = 0; i < 10; i++) await page.locator('.answer').first().click()
  await check('result')
})

const covered = (page: Page) =>
  page.locator('canvas.powers-front').evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
    let hidden = 0
    for (let i = 3; i < data.length; i += 44) if (data[i]) hidden++
    return hidden / (data.length / 44)
  })

// Kumeyuri too: it shares its palette with the questions, so its result has to start afresh
for (const blade of ['tobimune', 'kumeyuri'])
  test(`a ${blade} result opens with its power, then clears and shows its text`, async ({ page }) => {
    await page.addInitScript((name) => {
      localStorage.setItem('motion', 'full')
      const technique = name === 'kumeyuri' ? 'en' : 'suzaku'
      const traits = { precision: 0, adaptability: 0, aggression: 0, control: 0, resilience: 0, versatility: 0, instinct: 0 }
      localStorage.setItem('forge-result', JSON.stringify({ v: 1, blade: name, technique, traits }))
    }, blade)
    await page.goto('/forge')
    await expect.poll(() => covered(page), { intervals: [30] }).toBeGreaterThan(0.6)
    await expect.poll(() => covered(page), { timeout: 10_000 }).toBe(0)
    await page.getByRole('button', { name: 'See my last blade' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-blade', blade)
    await expect.poll(() => covered(page), { intervals: [30] }).toBeGreaterThan(0.6)
    await expect.poll(() => covered(page), { timeout: 10_000 }).toBe(0)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('#page-title').locator('..')).toHaveCSS('opacity', '1')
  })

test('the hilt of the unfinished blade replays the furnace', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('motion', 'full'))
  await page.goto('/forge')
  await expect(page.locator('canvas.powers-front')).toBeHidden({ timeout: 10_000 })
  await page.getByRole('button', { name: 'Replay the Forge transition' }).click()
  await expect.poll(() => covered(page), { intervals: [30] }).toBeGreaterThan(0.3)
  await expect(page.locator('canvas.powers-front')).toBeHidden({ timeout: 10_000 })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('the portfolio links to it and never downloads it', async ({ page, isMobile }) => {
  const files: string[] = []
  page.on('request', (request) => files.push(request.url()))
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  expect(files.filter((url) => url.includes('ForgeApp'))).toEqual([])
  if (isMobile) await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('navigation').getByRole('link', { name: 'The Forge' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'The Forge' })).toBeVisible()
})

test('the opening is heard from its files, even when they arrive after it has begun', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('motion', 'full')
    localStorage.setItem('sound-sets-off', '["backgrounds"]')
    const heard = { files: [] as number[], made: 0, opened: 0 }
    Object.assign(window, { heard })
    new MutationObserver(() => {
      if (document.documentElement.hasAttribute('data-skippable')) heard.opened ||= performance.now()
    }).observe(document, { subtree: true, attributes: true })
    const { start } = AudioBufferSourceNode.prototype
    AudioBufferSourceNode.prototype.start = function (...args) {
      // When it is heard from the start, in milliseconds after the page began
      heard.files.push(performance.now() + ((args[0] ?? 0) - this.context.currentTime - (args[1] ?? 0)) * 1000)
      start.apply(this, args)
    }
    const { start: hum } = OscillatorNode.prototype
    OscillatorNode.prototype.start = function (...args) {
      heard.made++
      hum.apply(this, args)
    }
  })
  await page.route(/(furnace|hammer)[^/]*\.mp3/, async (route) => {
    await new Promise((done) => setTimeout(done, 1200))
    await route.continue()
  })
  await page.goto('/forge')
  await expect(page.locator('html[data-skippable]')).toBeAttached()
  await page.keyboard.press('Shift')
  const heard = () => page.evaluate(() => (window as unknown as { heard: { files: number[]; made: number; opened: number } }).heard)
  await expect.poll(async () => (await heard()).files.length).toBeGreaterThan(0)
  await expect(page.locator('html[data-skippable]')).not.toBeAttached()
  const { files, made, opened } = await heard()
  // The furnace may be over by then. The hammer still lands when it is seen to, 2.35 s in
  expect(files.at(-1)! - opened).toBeGreaterThan(2250)
  expect(files.at(-1)! - opened).toBeLessThan(2500)
  expect(made).toBe(0)
})
