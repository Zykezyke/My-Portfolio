import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/** A run strong enough to clear its level quickly. */
const strongRun = (change: object = {}) => ({
  v: 1, blade: 'kuregumo', seed: 3, rng: { state: 3 }, level: 1, hp: 200, gauge: 100,
  stats: { vigor: 20, edge: 40, stride: 6, mend: 0, guard: 30, focus: 20 }, techniques: [], score: 0, beaten: 0, bestCombo: 0, ticks: 0,
  ...change,
})
const withRun = (page: Page, run: object) =>
  page.addInitScript((saved) => {
    localStorage.setItem('motion', 'none')
    if (!localStorage.getItem('trial-run')) localStorage.setItem('trial-run', saved)
  }, JSON.stringify(run))

/** The press that the opening waits for, since the browser holds sound back until there is one. */
const begin = (page: Page) => page.getByRole('button', { name: 'Press anywhere to begin' }).click()

const start = async (page: Page, name: RegExp) => {
  await page.goto('/trial')
  if (await page.evaluate(() => localStorage.getItem('motion') !== 'none')) await begin(page)
  await page.getByRole('button', { name }).click()
  await expect(page.getByRole('progressbar', { name: 'Health' })).toBeVisible({ timeout: 20_000 })
}

// Someone who has already picked a username
test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    if (!localStorage.getItem('player')) localStorage.setItem('player', JSON.stringify({ v: 1, name: 'Tester', key: 'a'.repeat(32), claimed: true }))
  }),
)

test('every page leads to every other, on any screen', async ({ page, isMobile }) => {
  const go = async (link: string, address: RegExp) => {
    if (isMobile) await page.getByRole('button', { name: 'Menu' }).click()
    await page.getByRole('navigation', { name: 'Site' }).getByRole('link', { name: link }).click()
    await expect(page).toHaveURL(address)
  }
  await page.goto('/')
  for (const [link, address] of [['Blog', /\/blog$/], ['The Forge', /\/forge$/], ['The Endless Trial', /\/trial$/], ['Portfolio', /:\d+\/$/]] as const) {
    await go(link, address)
    if (link !== 'Portfolio') await expect(page.locator('nav[aria-label=Site] [aria-current=page]')).toHaveText(link)
  }
})

test('the portfolio never downloads the game', async ({ page }) => {
  const scripts: string[] = []
  page.on('request', (request) => request.resourceType() === 'script' && scripts.push(request.url()))
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  const portfolio = scripts.length
  await page.goto('/trial')
  await page.waitForLoadState('networkidle')
  const menu = scripts.slice(portfolio)
  scripts.length = 0
  await begin(page)
  await page.getByRole('button', { name: /Start with/ }).click()
  await expect(page.getByRole('progressbar', { name: 'Health' })).toBeVisible({ timeout: 20_000 })
  // Phaser arrives only now
  expect(scripts.filter((url) => !menu.includes(url)).length).toBeGreaterThan(0)
})

test('the music of a fight is only downloaded by someone about to start one', async ({ page }) => {
  const sounds: string[] = []
  page.on('request', (request) => /\.mp3$/.test(request.url()) && sounds.push(request.url().replace(/.*\/(.+)-[\w-]{8}\.mp3$/, '$1')))
  await page.goto('/trial')
  await begin(page)
  // Every opening that can be picked is there before it is picked
  await expect.poll(() => sounds).toEqual(expect.arrayContaining(['enten', 'kuregumo', 'tobimune', 'magatsumi', 'koyoi', 'kumeyuri', 'enten-loop']))
  await expect(page.locator('.trial-opening')).toHaveCount(0, { timeout: 15_000 })
  expect(sounds.filter((name) => /^trial-loop|-linger$/.test(name))).toEqual([])
  await page.getByRole('button', { name: /Start with/ }).click()
  await expect.poll(() => sounds).toEqual(expect.arrayContaining(['trial-loop', 'enten-kuro-linger']))
})

test('the opening plays once a visit, and two quick clicks skip it', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('motion', 'full'))
  await page.goto('/trial')
  const opening = page.locator('.trial-opening')
  await expect(opening).toBeVisible()
  await begin(page)
  // The second click lands where the menu is about to be, and must not press anything on it
  const picked = page.getByRole('radio', { checked: true })
  const before = await picked.getAttribute('value')
  const box = { x: 0, y: 0, ...page.viewportSize()! }
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2)
  await expect(opening).toHaveCount(0, { timeout: 1000 })
  expect(await picked.getAttribute('value')).toBe(before)
})

test('where the browser holds sound back, the opening waits for a press', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('motion', 'full'))
  await page.goto('/trial')
  const prompt = page.getByRole('button', { name: 'Press anywhere to begin' })
  const opening = page.locator('.trial-opening')
  await expect(prompt).toBeVisible()
  await page.waitForTimeout(3500)
  await expect(opening).toBeVisible()
  await prompt.click()
  await expect(prompt).toHaveCount(0)
  // Two clicks would skip it, but the one that began it doesn't count
  await expect(opening).toBeVisible()
  await expect(opening).toHaveCount(0, { timeout: 6000 })
})

test('picking a blade draws it and plays its opening, which can be skipped', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('motion', 'full'))
  await page.goto('/trial')
  await begin(page)
  await expect(page.locator('.trial-opening')).toHaveCount(0, { timeout: 15_000 })
  const row = page.locator('.trial-rack label', { hasText: 'Palebloom' })
  const scabbard = row.locator('.rack-saya')
  await expect(scabbard).toHaveCSS('opacity', '1')
  await row.click()
  await expect(scabbard).toHaveCSS('opacity', '0')
  const transition = page.locator('.trial-transition')
  await expect(transition).toBeVisible()
  // The heading is text, not something to press
  await page.getByRole('heading', { level: 1 }).dblclick({ position: { x: 10, y: 10 } })
  await expect(transition).toBeHidden({ timeout: 1000 })
  await page.locator('.trial-rack label', { hasText: 'Inkwater' }).click()
  await expect(scabbard).toHaveCSS('opacity', '1')
})

test('without motion there is no opening and no transition', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('motion', 'none'))
  await page.goto('/trial')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('.trial-opening')).toHaveCount(0)
  await page.locator('.trial-rack label', { hasText: 'Palebloom' }).click()
  await expect(page.getByRole('button', { name: 'Start with Palebloom' })).toBeVisible()
  await expect(page.locator('.trial-transition')).toBeHidden()
})

test('the start page has no accessibility violations and never scrolls sideways', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/trial')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([])
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await page.evaluate(() => (window.scrollTo(500, 0), window.scrollX)), `at ${width}px`).toBe(0)
  }
})

test('runs cleanly, pauses, and cleans up when the player leaves', async ({ page }) => {
  const problems: string[] = []
  // Software rendering on test machines makes the browser itself warn about WebGL speed
  page.on('console', (message) => ['error', 'warning'].includes(message.type()) && !/WebGL|GPU|AudioContext/i.test(message.text()) && problems.push(message.text()))
  page.on('pageerror', (error) => problems.push(error.message))
  await start(page, /Start with/)
  await expect(page.locator('.trial-canvas canvas')).toHaveCount(1)
  await page.getByRole('button', { name: 'Pause' }).click()
  const paused = page.getByRole('dialog', { name: 'Paused' })
  await expect(paused).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).include('.trial-panel').analyze()
  expect(violations.map((v) => v.id)).toEqual([])
  await page.keyboard.press('Escape')
  await expect(paused).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(paused).toBeVisible()
  await page.getByRole('button', { name: 'Leave the trial' }).click()
  await expect(page.locator('canvas:not(.trial-preview)')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Continue: level 1/ })).toBeVisible()
  expect(problems).toEqual([])
})

test('clearing a level offers cards, and the next level starts with the one taken', async ({ page, isMobile }) => {
  test.slow()
  await withRun(page, strongRun())
  // Fewer pixels, since test machines draw WebGL without a graphics card
  await page.setViewportSize(isMobile ? { width: 360, height: 480 } : { width: 480, height: 300 })
  await start(page, /Continue: level 1/)
  const cards = page.getByRole('dialog', { name: 'Level 1 cleared' })
  // Turns round each time, to face enemies on either side
  let turn = false
  const press = isMobile
    ? async () => {
        // The on-screen pad and buttons, held and let go like a thumb would
        const pad = (await page.locator('.trial-pad').boundingBox())!
        await page.mouse.move(pad.x + pad.width * (turn ? 0.2 : 0.8), pad.y + pad.height / 2)
        await page.mouse.down()
        await page.waitForTimeout(120)
        await page.mouse.up()
        for (const button of ['.trial-slash', '.trial-skill >> nth=0', '.trial-skill >> nth=2']) await page.locator(button).click({ delay: 60, timeout: 1000 }).catch(() => {})
      }
    : async () => {
        await page.keyboard.press(turn ? 'a' : 'd', { delay: 120 })
        for (const key of ['j', 'k', 'j', 'i']) await page.keyboard.press(key, { delay: 50 })
      }
  await expect(async () => {
    if (!(await cards.isVisible())) await press()
    turn = !turn
    expect(await cards.isVisible()).toBe(true)
  }).toPass({ timeout: 70_000, intervals: [50] })
  await cards.locator('.trial-card').first().click()
  await expect(cards).toBeHidden()
  await expect(page.getByText('Level 2')).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('trial-run')!).level)).toBe(2)
})

test('losing ends the run and keeps the score', async ({ page }) => {
  test.slow()
  await withRun(page, strongRun({ level: 40, hp: 1, gauge: 0, score: 777, stats: { vigor: 0, edge: 0, stride: 0, mend: 0, guard: 0, focus: 0 } }))
  await start(page, /Continue: level 40/)
  const over = page.getByRole('dialog', { name: 'Your best trial yet' })
  await expect(over).toBeVisible({ timeout: 60_000 })
  await expect(over).toContainText('777')
  await over.getByRole('button', { name: 'Choose another blade' }).click()
  await expect(page.getByText(/Your best:/)).toContainText('777')
  await expect(page.getByRole('button', { name: /Continue/ })).toHaveCount(0)
})
