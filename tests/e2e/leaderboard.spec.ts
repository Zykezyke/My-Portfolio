import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { configured, sql } from '../support/local'

if (!configured) throw new Error('Start the local Supabase stack and build the site first: npm run db:start && npm run build')

test.beforeEach(async ({ page }) => {
  await sql('truncate public.trial_records, private.trial_posts, private.players, private.name_claims cascade')
  await page.addInitScript(() => {
    localStorage.setItem('motion', 'none')
    // A test can't change the size of a full screen
    Element.prototype.requestFullscreen = () => Promise.reject(new Error('Not in tests'))
  })
})
const violations = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)

/** Picks a username, fights a little, then stands still until the run is over. */
const lose = async (page: Page, name: string) => {
  // Without a graphics card a large picture slows the fight down several times over, so it is fought small
  const size = page.viewportSize()!
  await page.setViewportSize({ width: 480, height: 270 })
  // Stormcoil falls soonest when it only stands there. Inkwater takes a minute and a half
  await page.goto('/trial?blade=stormcoil')
  await page.getByLabel('Pick a username').fill(name)
  await page.getByRole('button', { name: /Start with/ }).click()
  await expect(page.getByRole('progressbar', { name: 'Health', exact: true })).toBeVisible({ timeout: 20_000 })
  for (const key of ['a', ' ', 'd']) await page.keyboard.press(key, { delay: 90 })
  // Facing right, as the first of them come from there. One hit that scores is enough. Beating everyone in sight opens the way on, and then nobody comes to end the run
  await expect(async () => {
    await page.keyboard.press('j', { delay: 90 })
    await expect(page.locator('.trial-score')).toHaveText(/[1-9]/, { timeout: 100 })
  }).toPass({ timeout: 30_000, intervals: [100] })
  await expect(page.getByRole('button', { name: 'Post to the leaderboard' })).toBeVisible({ timeout: 90_000 })
  await page.setViewportSize(size)
}

test('a run played in the browser is replayed to the same score, and posted', async ({ page }) => {
  test.setTimeout(150_000)
  await page.goto('/trial')
  await expect(page.getByText('Nobody is on this list yet.')).toBeVisible()
  // Without a visit to The Forge, the name is asked for before the first run
  const name = 'Quiet_Heron'
  await sql(`insert into private.players (name, key_hash) values ('Late_Fox', '\\x00')`)
  await page.getByLabel('Pick a username').fill('late_fox')
  await page.getByRole('button', { name: /Start with/ }).click()
  await expect(page.getByRole('alert')).toContainText('That username is taken')
  await lose(page, name)
  const score = await page.locator('.trial-totals dd').first().innerText()
  await page.getByText('What gets stored').click()
  expect(await violations(page)).toEqual([])
  await page.getByRole('button', { name: 'Post to the leaderboard' }).click()
  await expect(page.getByText(`Where ${name} stands`)).toBeVisible()
  await expect(page.locator('.trial-places')).toContainText('Highest score1st')

  await page.getByRole('button', { name: 'Choose another blade' }).click()
  await expect(page.getByRole('row', { name: new RegExp(`1 ${name} Stormcoil ${score}`) })).toBeVisible()
  await page.getByRole('button', { name: 'Most damage' }).click()
  await expect(page.getByRole('columnheader', { name: 'Most damage' })).toBeVisible()
  await expect(page.getByRole('row', { name: new RegExp(`1 ${name} Stormcoil`) })).toBeVisible()
  // Already posted, so it isn't offered again
  await expect(page.getByRole('button', { name: 'Post to the leaderboard' })).toHaveCount(0)
  expect(await violations(page)).toEqual([])
  await page.setViewportSize({ width: 320, height: 700 })
  expect(await page.evaluate(() => (window.scrollTo(500, 0), window.scrollX))).toBe(0)
})

test('without a connection the game still works, and the run can be posted later', async ({ page }) => {
  test.setTimeout(150_000)
  await page.route('**/{rest,functions}/v1/**', (route) => route.abort())
  await lose(page, 'Quiet_Heron')
  await page.getByRole('button', { name: 'Post to the leaderboard' }).click()
  await expect(page.getByText(/can’t be reached right now. If this is your best run/)).toBeVisible()
  await page.getByRole('button', { name: 'Choose another blade' }).click()
  await expect(page.getByRole('alert')).toContainText('The game works without it')

  await page.unroute('**/{rest,functions}/v1/**')
  await page.reload()
  await page.getByRole('button', { name: 'Post to the leaderboard' }).click()
  await expect(page.getByText(/stands on the leaderboard/)).toBeVisible()
  await expect(page.getByRole('row', { name: /^1 / })).toBeVisible()
})
