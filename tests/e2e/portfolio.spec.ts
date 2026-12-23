import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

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
    ['Contact', 'enten'],
  ] as const) {
    if (isMobile) await page.getByRole('button', { name: 'Menu' }).click()
    const link = page.getByRole('navigation').getByRole('link', { name })
    await link.click()
    await expect(page.locator(`#${name.toLowerCase()} h2`)).toBeInViewport()
    await expect(page.locator('html')).toHaveAttribute('data-blade', blade)
    await expect(page.locator(`nav a[href="#${name.toLowerCase()}"]`)).toHaveAttribute('aria-current', 'location')
  }
})

test('every hilt is on screen when its section opens', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const width = page.viewportSize()!.width
  const guards = page.locator('.opener .guard-edge')
  await expect(guards).toHaveCount(5)
  for (const guard of await guards.all()) {
    const box = (await guard.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
  }
})

test('reduced motion shows finished artwork without animating', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const running = await page.evaluate(() => document.getAnimations().length)
  expect(running).toBe(0)
  await expect(page.locator('#experience .petal').first()).toHaveCSS('opacity', '1')
})
