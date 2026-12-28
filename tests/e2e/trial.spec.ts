import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/** A run strong enough to clear its level quickly. */
const strongRun = (change: object = {}) => ({
  v: 3, blade: 'kuregumo', difficulty: 'steady', seed: 3, rng: { state: 3 }, forged: false, level: 1, hp: 200, gauge: 100,
  grade: 1, exp: 0, cards: 0, skills: [1, 1, 1], stacks: {}, latest: null, hand: null, rerolls: [], realms: [],
  stats: { vigor: 20, edge: 40, stride: 6, mend: 0, guard: 30, focus: 20 }, techniques: [], score: 0, beaten: 0, bosses: 0, damage: 0, combo: 0, bestCombo: 0, ticks: 0,
  ...change,
})
const withRun = (page: Page, run: object) =>
  page.addInitScript((saved) => {
    localStorage.setItem('motion', 'none')
    if (!localStorage.getItem('trial-run')) localStorage.setItem('trial-run', saved)
  }, JSON.stringify(run))

/** Waits for the opening, or cuts it short. */
const begin = async (page: Page) => {
  const opening = page.locator('.trial-opening')
  await expect(opening.or(page.getByRole('heading', { level: 1 })).first()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(opening).toHaveCount(0)
}

const start = async (page: Page, name: RegExp) => {
  // Phones play sideways
  const { width, height } = page.viewportSize()!
  if (width < 600 && height > width) await page.setViewportSize({ width: height, height: width })
  await page.goto('/trial')
  if (await page.evaluate(() => localStorage.getItem('motion') !== 'none')) await begin(page)
  await page.getByRole('button', { name }).click()
  await expect(page.getByRole('progressbar', { name: 'Health', exact: true })).toBeVisible({ timeout: 20_000 })
}

// Someone who has already picked a username
test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    // A test can't change the size of a full screen
    Element.prototype.requestFullscreen = () => Promise.reject(new Error('Not in tests'))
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

test('the portfolio never downloads the game', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 844, height: 390 })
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
  await expect(page.getByRole('progressbar', { name: 'Health', exact: true })).toBeVisible({ timeout: 20_000 })
  // Phaser arrives only now
  expect(scripts.filter((url) => !menu.includes(url)).length).toBeGreaterThan(0)
})

test('the music of a fight is only downloaded by someone about to start one', async ({ page }) => {
  const sounds: string[] = []
  page.on('request', (request) => /\.mp3$/.test(request.url()) && sounds.push(request.url().replace(/.*\/(.+)-[\w-]{8}\.mp3$/, '$1')))
  await page.goto('/trial')
  await expect(page.locator('.trial-opening')).toHaveCount(0, { timeout: 15_000 })
  // Nothing a visitor who leaves again would never hear
  expect(sounds.filter((name) => /-loop|-linger$|^slash|^enten/.test(name))).toEqual([])
  // Every opening that can be picked is asked for before it is picked
  await page.locator('.trial-rack').dispatchEvent('pointerover')
  await expect.poll(() => sounds).toEqual(expect.arrayContaining(['enten', 'kuregumo', 'tobimune', 'magatsumi', 'koyoi', 'kumeyuri']))
  await page.mouse.click(5, 300)
  await expect.poll(() => sounds).toEqual(expect.arrayContaining(['enten-loop', 'slash-1']))
  expect(sounds.filter((name) => /^trial-loop|-linger$/.test(name))).toEqual([])
  await page.getByRole('button', { name: /Start with/ }).click()
  await expect.poll(() => sounds).toEqual(expect.arrayContaining(['trial-loop', 'enten-kuro-linger']))
})

test('the opening plays once a visit, and two quick clicks skip it', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('motion', 'full'))
  await page.goto('/trial')
  const opening = page.locator('.trial-opening')
  await expect(page.locator('html[data-skippable]')).toBeAttached()
  await expect(opening).toBeVisible()
  // The second click lands where the menu is about to be, and must not press anything on it
  const picked = page.locator('input[name=blade]:checked')
  const before = await picked.getAttribute('value')
  const box = { x: 0, y: 0, ...page.viewportSize()! }
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2)
  await expect(opening).toHaveCount(0, { timeout: 1000 })
  expect(await picked.getAttribute('value')).toBe(before)
})

test('the opening waits until its sound has loaded, and never for a press', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('motion', 'full'))
  let arrive = () => {}
  const arrived = new Promise<void>((resolve) => (arrive = resolve))
  await page.route(/trial-opening-.*\.mp3$/, async (route) => {
    await arrived
    await route.continue()
  })
  await page.goto('/trial')
  const running = page.locator('html[data-skippable]')
  await expect(page.locator('.loading-bar')).toBeVisible()
  await page.waitForTimeout(1500)
  await expect(running).not.toBeAttached()
  arrive()
  await expect(running).toBeAttached({ timeout: 3000 })
  await expect(page.locator('.loading-bar')).toHaveCount(0)
  await expect(page.locator('.trial-opening')).toHaveCount(0, { timeout: 8000 })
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

test('the fighter shows the charged attack and each technique in turn, and its description is marked meanwhile', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('motion', 'reduced'))
  await page.goto('/trial')
  await begin(page)
  const kit = page.locator('.trial-kit > div')
  for (const i of [1, 2, 3, 4]) await expect(kit.nth(i)).toHaveAttribute('data-showing', 'true', { timeout: 20_000 })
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

test('runs cleanly, pauses, and cleans up when the player leaves', async ({ page, isMobile }) => {
  const problems: string[] = []
  // Software rendering on test machines makes the browser itself warn about WebGL speed
  page.on('console', (message) => ['error', 'warning'].includes(message.type()) && !/WebGL|GPU|AudioContext/i.test(message.text()) && problems.push(message.text()))
  page.on('pageerror', (error) => problems.push(error.message))
  await start(page, /Start with/)
  await expect(page.locator('.trial-canvas canvas')).toHaveCount(1)
  await page.getByRole('button', { name: 'Pause' }).click()
  const paused = page.getByRole('dialog', { name: 'Paused' })
  await expect(paused).toBeVisible()
  // Without a keyboard there are no keys to change
  await expect(paused.getByRole('tab')).toHaveText(['Your blade', ...(isMobile ? [] : ['Controls']), 'Sound and motion'])
  for (const tab of await paused.getByRole('tab').all()) {
    await tab.click()
    await expect(tab).toHaveAttribute('aria-selected', 'true')
    const { violations } = await new AxeBuilder({ page }).include('.trial-panel').analyze()
    expect(violations.map((v) => v.id)).toEqual([])
    await expect(paused.getByRole('button', { name: 'Resume' })).toBeInViewport({ ratio: 1 })
  }
  await expect(paused.getByRole('checkbox', { name: 'All game sound' })).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(paused.getByRole('tab', { name: 'Your blade' })).toBeFocused()
  await expect(paused.getByRole('heading', { name: 'Techniques' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(paused).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(paused).toBeVisible()
  await page.getByRole('button', { name: 'Leave the trial' }).click()
  await expect(page.locator('canvas:not(.trial-preview)')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Continue: level 1/ })).toBeVisible()
  expect(problems).toEqual([])
})

test('clearing a level deals the cards that were earned, and the next one starts with them', async ({ page, isMobile }) => {
  test.slow()
  // The empty field before The Peerless One, so the way to its end is all there is to do
  await withRun(page, strongRun({ level: 24, grade: 5, cards: 1, techniques: ['echo'], latest: 'echo' }))
  // Fewer pixels, since test machines draw WebGL without a graphics card
  await page.setViewportSize(isMobile ? { width: 640, height: 320 } : { width: 480, height: 300 })
  await start(page, /Continue: level 24/)
  if (isMobile) {
    const pad = (await page.locator('.trial-pad').boundingBox())!
    await page.mouse.move(pad.x + pad.width * 0.85, pad.y + pad.height / 2)
    await page.mouse.down()
  } else await page.keyboard.down('d')
  const cards = page.getByRole('dialog', { name: 'Choose a card' })
  await expect(cards).toBeVisible({ timeout: 70_000 })
  if (isMobile) await page.mouse.up()
  else await page.keyboard.up('d')
  await expect(cards.locator('.trial-card')).toHaveCount(5)
  // The next copy of the ability taken last is always there
  await expect(cards.locator('.trial-card').first()).toContainText('Echo')
  const second = cards.getByRole('button', { name: /^Deal/ }).nth(1)
  await second.click()
  await second.click()
  await expect(second).toBeDisabled()
  const { violations } = await new AxeBuilder({ page }).include('.trial-panel').analyze()
  expect(violations.map((v) => v.id)).toEqual([])
  await cards.locator('.trial-card').first().click()
  await expect(cards).toBeHidden()
  await expect(page.locator('.trial-scene')).toBeVisible()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('trial-run')!))
  expect(saved).toMatchObject({ level: 25, cards: 0, skills: [2, 2, 2], stacks: { echo: 2 } })
  // It can be skipped, once a press left over from the last level can't do it by accident
  await expect(async () => {
    if (isMobile) await page.locator('.trial-scene').tap({ timeout: 500 }).catch(() => {})
    else await page.keyboard.press('j', { delay: 100 })
    await expect(page.locator('.trial-scene')).toHaveCount(0, { timeout: 500 })
  }).toPass({ timeout: 15_000 })
  await expect(page.getByText('The Peerless One')).toBeVisible()
})

test('the tutorial stops for each button, counts to five, and leaves a saved run alone', async ({ page }) => {
  test.slow()
  await withRun(page, strongRun())
  const before = JSON.stringify(strongRun())
  await start(page, /Play the tutorial/)
  await expect(page.getByRole('main')).toHaveAttribute('data-blade', 'enten')
  const lesson = page.locator('.trial-lesson')
  await expect(lesson).toHaveAttribute('data-stage', 'ask', { timeout: 20_000 })
  await expect(lesson).toContainText('Hold')
  const { violations } = await new AxeBuilder({ page }).include('.trial-lesson').analyze()
  expect(violations.map((v) => v.id)).toEqual([])
  // The wrong button doesn't start time again
  await page.keyboard.press('j', { delay: 200 })
  await expect(lesson).toHaveAttribute('data-stage', 'ask')
  // Walks from side to side until it has counted five
  await expect(async () => {
    for (const key of ['a', 'd']) await page.keyboard.press(key, { delay: 1200 })
    await expect(page.getByText('Lesson 2 of 14')).toBeVisible({ timeout: 100 })
  }).toPass({ timeout: 45_000 })
  await expect(lesson).toHaveAttribute('data-stage', 'ask', { timeout: 20_000 })
  await expect(lesson).toContainText('Sprint')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Leave the tutorial' }).click()
  await expect(page.getByRole('button', { name: /Continue: level 1/ })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('trial-run'))).toBe(before)
  expect(await page.evaluate(() => localStorage.getItem('trial-best'))).toBeNull()
})

test('a phone has to be turned sideways, and a tablet doesn’t', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Only devices without a mouse ask')
  await withRun(page, strongRun())
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/trial')
  await page.getByRole('button', { name: /Continue: level 1/ }).click()
  await expect(page.getByText('Turn your phone sideways')).toBeVisible()
  await expect(page.locator('.trial-canvas')).toHaveCount(0)
  await page.setViewportSize({ width: 844, height: 390 })
  await expect(page.getByRole('progressbar', { name: 'Health', exact: true })).toBeVisible({ timeout: 20_000 })
  // Turned back, the fight waits
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByText('Turn your phone sideways')).toBeVisible()
  await page.setViewportSize({ width: 820, height: 1180 })
  await expect(page.getByText('Turn your phone sideways')).toHaveCount(0)
  await page.getByRole('dialog', { name: 'Paused' }).getByRole('button', { name: 'Resume' }).click()
  // Every button is on the screen, large enough, and clear of the others
  const boxes = await page.locator('.trial-acts button:visible, .trial-skill:visible').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON() as DOMRect))
  expect(boxes).toHaveLength(7)
  for (const [i, a] of boxes.entries()) {
    expect(Math.min(a.width, a.height)).toBeGreaterThanOrEqual(44)
    expect(a.left >= 0 && a.right <= 820 && a.bottom <= 1180).toBe(true)
    for (const b of boxes.slice(i + 1)) expect(Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2)).toBeGreaterThan((a.width + b.width) / 2)
  }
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
