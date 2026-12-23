import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { configured, sql } from '../support/local'

if (!configured) throw new Error('Start the local Supabase stack and build the site first: npm run db:start && npm run build')

test.beforeEach(async ({ page }) => {
  await sql('truncate public.trial_scores, private.trial_posts')
  await page.addInitScript(() => localStorage.setItem('motion', 'none'))
})
const violations = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)

/** Fights a little, then stands still until the run is over. */
const lose = async (page: Page) => {
  await page.goto('/trial')
  await page.getByRole('button', { name: /Start with/ }).click()
  await expect(page.getByRole('progressbar', { name: 'Health' })).toBeVisible({ timeout: 20_000 })
  for (const key of ['d', 'j', 'j', 'k', 'a', 'j', ' ', 'j', 'l', 'd', 'j']) await page.keyboard.press(key, { delay: 90 })
  await expect(page.getByRole('button', { name: 'Post to the leaderboard' })).toBeVisible({ timeout: 90_000 })
}

test('a run played in the browser is replayed to the same score, and posted', async ({ page }) => {
  test.setTimeout(150_000)
  await page.goto('/trial')
  await expect(page.getByText('Nobody has posted a run yet.')).toBeVisible()
  await lose(page)
  const score = await page.locator('.trial-totals dd').first().innerText()
  await page.getByRole('button', { name: 'Another name' }).click()
  const name = await page.locator('.trial-post strong').innerText()
  await page.getByText('What gets stored').click()
  expect(await violations(page)).toEqual([])
  await page.getByRole('button', { name: 'Post to the leaderboard' }).click()
  await expect(page.getByText(`${name} is 1st on the leaderboard.`)).toBeVisible()

  await page.getByRole('button', { name: 'Choose another blade' }).click()
  await expect(page.getByRole('row', { name: new RegExp(`1 ${name} Enten \\d+ ${score}`) })).toBeVisible()
  // Already posted, so it isn't offered again
  await expect(page.getByRole('button', { name: 'Post to the leaderboard' })).toHaveCount(0)
  expect(await violations(page)).toEqual([])
  await page.setViewportSize({ width: 320, height: 700 })
  expect(await page.evaluate(() => (window.scrollTo(500, 0), window.scrollX))).toBe(0)
})

test('without a connection the game still works, and the run can be posted later', async ({ page }) => {
  test.setTimeout(150_000)
  await page.route('**/{rest,functions}/v1/**', (route) => route.abort())
  await lose(page)
  await page.getByRole('button', { name: 'Post to the leaderboard' }).click()
  await expect(page.getByText(/can’t be reached right now. If this is your best run/)).toBeVisible()
  await page.getByRole('button', { name: 'Choose another blade' }).click()
  await expect(page.getByRole('alert')).toContainText('The game works without it')

  await page.unroute('**/{rest,functions}/v1/**')
  await page.reload()
  await page.getByRole('button', { name: 'Post to the leaderboard' }).click()
  await expect(page.getByText(/is 1st on the leaderboard/)).toBeVisible()
  await expect(page.getByRole('row', { name: /^1 / })).toBeVisible()
})
