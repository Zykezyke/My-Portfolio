import { expect, test, type Page } from '@playwright/test'

/* The old addresses send visitors to zrvictoria.com with what their browser kept. Both are served from the local build here. */

const HOME = 'https://zrvictoria.com'
const OLD = 'https://zyke-victoria.pages.dev'
const mine = { v: 1, name: 'Wanderer', key: 'ab'.repeat(16), claimed: true }

const serve = async (page: Page, baseURL: string) => {
  for (const host of [HOME, OLD, 'https://www.zrvictoria.com', 'https://elsewhere.example']) {
    await page.route(`${host}/**`, async (route) => route.fulfill({ response: await route.fetch({ url: route.request().url().replace(host, baseURL) }) }))
  }
}
// The pages may still be asking for files when a test ends
test.afterEach(({ page }) => page.unrouteAll({ behavior: 'ignoreErrors' }))

/** Puts these into an address's storage, through a page there that runs no script. */
const keep = async (page: Page, host: string, entries: Record<string, string>) => {
  await page.goto(`${host}/favicon.svg`)
  await page.evaluate((all) => Object.entries(all).forEach(([key, value]) => localStorage.setItem(key, value)), entries)
}
const kept = (page: Page, key: string) => page.evaluate((name) => localStorage.getItem(name), key)

for (const old of [OLD, 'https://www.zrvictoria.com']) {
  test(`${old} leads to the same page on the new address, with the visitor's things`, async ({ page, baseURL }) => {
    await serve(page, baseURL!)
    await keep(page, old, { player: JSON.stringify(mine), 'trial-difficulty': '"calm"', note: 'é 剣', 'blog-device': 'secret', 'sb-session': 'secret' })
    await page.goto(`${old}/trial?blade=inkwater#leaderboard`)
    await page.waitForURL(`${HOME}/trial?blade=inkwater#leaderboard`)
    expect(JSON.parse((await kept(page, 'player'))!)).toEqual(mine)
    expect(await kept(page, 'trial-difficulty')).toBe('"calm"')
    expect(await kept(page, 'note')).toBe('é 剣')
    expect(await kept(page, 'blog-device')).toBeNull()
    expect(await kept(page, 'sb-session')).toBeNull()
  })
}

test('what the new address already has stays, except a username that was never set aside', async ({ page, baseURL }) => {
  await serve(page, baseURL!)
  await keep(page, OLD, { player: JSON.stringify(mine), motion: 'none' })
  await keep(page, HOME, { player: JSON.stringify({ ...mine, name: 'Someone', claimed: false }), motion: 'reduced' })
  await page.goto(OLD)
  await page.waitForURL(`${HOME}/`)
  expect(JSON.parse((await kept(page, 'player'))!)).toEqual(mine)
  expect(await kept(page, 'motion')).toBe('reduced')

  const other = JSON.stringify({ ...mine, name: 'Another' })
  await page.evaluate((player) => localStorage.setItem('player', player), other)
  await page.goto(OLD)
  await page.waitForURL(`${HOME}/`)
  expect(await kept(page, 'player')).toBe(other)
})

test('a link from anywhere else can’t give someone a username', async ({ page, baseURL }) => {
  await serve(page, baseURL!)
  const link = `${HOME}/#moved=${btoa(JSON.stringify([['player', JSON.stringify(mine)]]))}`
  await page.goto('https://elsewhere.example/favicon.svg')
  await page.evaluate((to) => location.assign(to), link)
  await page.waitForURL(`${HOME}/`)
  expect(await kept(page, 'player')).toBeNull()
})

test('a recording too long for an address stays behind, and the rest comes along', async ({ page, baseURL }) => {
  await serve(page, baseURL!)
  await keep(page, OLD, { player: JSON.stringify(mine), 'trial-best-tape': `"${'x'.repeat(1_000_000)}"` })
  await page.goto(OLD)
  await page.waitForURL(`${HOME}/`)
  expect(JSON.parse((await kept(page, 'player'))!)).toEqual(mine)
  expect(await kept(page, 'trial-best-tape')).toBeNull()
})
