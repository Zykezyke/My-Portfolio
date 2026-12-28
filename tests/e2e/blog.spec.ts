import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { appCode, configured, owner, ownerDevice, png, resetBlog, signIn, stranger } from '../support/local'

if (!configured) throw new Error('Start the local Supabase stack and build the site first: npm run db:start && npm run build')

const files = 'tests/support/files'
const still = (page: Page) => page.addInitScript(() => localStorage.setItem('motion', 'none'))

/** Collects anything the browser complains about, blocked requests included. */
const watch = (page: Page) => {
  const problems: string[] = []
  page.on('console', (message) => {
    // Chrome's note that sound waits for a click, which it does on purpose
    if (['error', 'warning'].includes(message.type()) && !/AudioContext/.test(message.text())) problems.push(message.text())
  })
  page.on('pageerror', (error) => problems.push(error.message))
  return problems
}
const violations = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)

const enter = async (page: Page, account = owner, device: string | null = ownerDevice) => {
  await page.goto('/admin/blog')
  if (device) await page.evaluate((key) => localStorage.setItem('blog-device', key), device)
  await page.getByLabel('Email').fill(account.email)
  await page.getByLabel('Password').fill(account.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

const publish = async (over: Record<string, unknown> = {}) => {
  const client = await signIn(owner)
  const content = { title: 'A test post', slug: 'a-test-post', excerpt: 'Its summary.', body: 'First paragraph.', blade: 'koyoi', status: 'published', ...over }
  const { data, error } = await client.rpc('save_post', { post: randomUUID(), content: content as never })
  if (error) throw error
  return data
}

test.beforeEach(resetBlog)

test('an empty blog says so', async ({ page }) => {
  await still(page)
  await page.goto('/blog')
  await expect(page.getByText('Nothing is published yet')).toBeVisible()
  expect(await violations(page)).toEqual([])
})

test('visitors find a post, read it and move on to the next', async ({ page }) => {
  const problems = watch(page)
  await still(page)
  await publish({ published_at: '2026-01-01T00:00:00Z', title: 'The older one', slug: 'older', blade: 'magatsumi' })
  await publish({ body: '# Top\n\n<script>window.hacked = true</script>\n\n[bad](javascript:alert(1)) ![away](https://example.com/x.png)\n\n```\ncode\n```' })
  await publish({ title: 'A secret draft', slug: 'secret', status: 'draft' })

  await page.goto('/blog')
  await expect(page.getByRole('heading', { level: 1, name: 'Blog' })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 3 }) })).toHaveCount(2)
  await expect(page.getByText('A secret draft')).toHaveCount(0)
  expect(await violations(page)).toEqual([])

  await page.getByRole('heading', { level: 3 }).getByRole('link', { name: 'A test post' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'A test post' })).toBeVisible()
  await expect(page).toHaveTitle(/A test post/)
  await expect(page.locator('html')).toHaveAttribute('data-blade', 'koyoi')
  await expect(page.getByRole('heading', { level: 2, name: 'Top' })).toBeVisible()
  expect(await page.evaluate(() => 'hacked' in window)).toBe(false)
  expect(await page.locator('.prose a[href^="javascript"], .prose img').count()).toBe(0)
  expect(await violations(page)).toEqual([])

  await page.getByRole('navigation', { name: 'More posts' }).getByRole('link', { name: 'The older one' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'The older one' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-blade', 'magatsumi')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)

  // The way back to the list stays in reach at the far end of a post
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  const back = page.getByRole('link', { name: 'All posts' })
  await expect(back).toBeInViewport()
  await back.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Blog' })).toBeVisible()

  await page.goto('/blog/secret')
  await expect(page.getByRole('heading', { level: 1, name: 'No post here' })).toBeVisible()
  expect(problems).toEqual([])
})

test('the blog never scrolls sideways, down to 320px', async ({ page }) => {
  await still(page)
  await publish({ title: 'Averyveryverylongunbrokenwordinatitle and more', body: `${'x'.repeat(200)}\n\n\`\`\`\n${'y '.repeat(200)}\n\`\`\`` })
  for (const path of ['/blog', '/blog/a-test-post']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      expect(await page.evaluate(() => (window.scrollTo(500, 0), window.scrollX)), `${path} at ${width}px`).toBe(0)
    }
  }
})

test('a post opens with its blade’s power, then clears for reading', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('motion', 'full'))
  await publish()
  await page.goto('/blog/a-test-post')
  const painted = (name: string) =>
    page.locator(name).evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
      let count = 0
      for (let i = 3; i < data.length; i += 44) if (data[i]) count++
      return count / (data.length / 44)
    })
  await expect.poll(() => painted('.powers-front'), { intervals: [30] }).toBeGreaterThan(0.3)
  await expect.poll(() => painted('.powers-front'), { timeout: 10_000 }).toBe(0)
  expect(await painted('.powers:not(.powers-front)')).toBeGreaterThan(0.01)
})

test('the hilt under a post’s title replays its opening', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('motion', 'full'))
  await publish()
  await page.goto('/blog/a-test-post')
  const opening = page.locator('.powers-front')
  await expect(opening).toBeVisible()
  await expect(opening).toBeHidden({ timeout: 10_000 })
  await page.getByRole('button', { name: 'Replay the Palebloom transition' }).click()
  await expect(opening).toBeVisible()
  await expect(opening).toBeHidden({ timeout: 10_000 })
  await expect(page.locator('.powers-cover')).toBeHidden()
})

test('a post can be read while the artwork is still loading', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('motion', 'full'))
  await page.route('**/assets/engine-*.js', () => {})
  await publish()
  await page.goto('/blog/a-test-post')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'full')
  await expect(page.locator('#below-hero > :last-child')).toHaveCSS('animation-name', 'none')
  await expect(page.getByText('First paragraph.')).toBeVisible()
})

test('a Nightrevel post’s text gives way to its blurred copy, as on the portfolio, then comes back', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('motion', 'full'))
  await publish({ blade: 'kumeyuri' })
  await page.goto('/blog/a-test-post')
  const shown = () => page.locator('[data-tipsy]').evaluate((el: HTMLElement) => Number(getComputedStyle(el).opacity))
  await expect.poll(shown, { intervals: [30] }).toBeLessThan(0.5)
  await expect.poll(shown, { timeout: 10_000 }).toBe(1)
})

test('only the owner gets into the admin', async ({ page }) => {
  await page.goto('/admin/blog/media')
  await expect(page.getByRole('heading', { name: 'Sign in to the blog' })).toBeVisible()
  expect(await violations(page)).toEqual([])
  await enter(page, { email: owner.email, password: 'wrong-password-here' })
  await expect(page.getByRole('alert')).toContainText('don’t match')
  await enter(page, stranger)
  await expect(page.getByRole('heading', { name: 'This account can’t manage the blog' })).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in to the blog' })).toBeVisible()
  await enter(page)
  await expect(page.getByRole('heading', { name: 'Posts' })).toBeVisible()
})

test('a new device needs a code once, and is remembered until it is removed', async ({ page, browser, baseURL }) => {
  // The first time, the authenticator app is set up
  await enter(page, owner, null)
  await expect(page.getByRole('heading', { name: 'Protect your login' })).toBeVisible()
  await page.getByRole('button', { name: 'Set it up' }).click()
  await expect(page.getByRole('img', { name: /QR code/ })).toBeVisible()
  const key = await page.locator('code').innerText()
  expect(await violations(page)).toEqual([])
  await page.setViewportSize({ width: 320, height: 700 })
  expect(await page.evaluate(() => (window.scrollTo(500, 0), window.scrollX))).toBe(0)
  const code = page.getByLabel('Code from your authenticator app')
  await code.fill(appCode(key, 20))
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('alert')).toContainText('didn’t work')
  await code.fill(appCode(key))
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: 'Posts' })).toBeVisible()

  // Signing out doesn't forget the device
  await page.goto('/admin/blog/account')
  await page.getByRole('button', { name: 'Sign out here' }).click()
  await enter(page, owner, null)
  await expect(page.getByRole('heading', { name: 'Posts' })).toBeVisible()

  // Another device needs a code, and isn't remembered unless asked to
  const other = await (await browser.newContext({ baseURL })).newPage()
  await enter(other, owner, null)
  await expect(other.getByRole('heading', { name: 'One more step' })).toBeVisible()
  await other.getByLabel('Remember this device').uncheck()
  await other.getByLabel('Code from your authenticator app').fill(appCode(key, 1))
  await other.getByRole('button', { name: 'Continue' }).click()
  await expect(other.getByRole('heading', { name: 'Posts' })).toBeVisible()
  await other.goto('/admin/blog/account')
  await expect(other.getByRole('listitem').filter({ hasText: 'Last signed in' })).toHaveCount(2)
  expect(await violations(other)).toEqual([])

  // Removed from there, the first device is out until it gets a code again
  await other.getByRole('button', { name: /^Remove Chrome/ }).click()
  await expect(other.getByRole('listitem').filter({ hasText: 'Last signed in' })).toHaveCount(1)
  await page.evaluate(() => localStorage.removeItem('sb-127-auth-token'))
  await enter(page, owner, null)
  await expect(page.getByRole('heading', { name: 'One more step' })).toBeVisible()
})

test('a remembered device needs a code to change the password', async ({ page }) => {
  const client = await signIn(owner)
  const { data, error } = await client.auth.mfa.enroll({ factorType: 'totp' })
  if (error) throw error
  await client.auth.mfa.challengeAndVerify({ factorId: data.id, code: appCode(data.totp.secret) })
  await enter(page)
  await page.getByRole('link', { name: 'Account' }).click()
  const fill = async (password: string) => {
    await page.getByLabel('New password', { exact: true }).fill(password)
    await page.getByLabel('New password again').fill(password)
    await page.getByRole('button', { name: 'Change password' }).click()
  }
  await fill('another-long-password')
  await expect(page.getByRole('alert')).toContainText('Enter a code')
  await page.getByLabel('Code from your authenticator app').fill(appCode(data.totp.secret, 1))
  await fill(owner.password)
  // It got past the code, and only the password itself is refused
  await expect(page.getByRole('alert')).toContainText('already your password')
})

test('the owner writes, previews, publishes, edits and takes down a post', async ({ page, browser, baseURL }) => {
  const problems = watch(page)
  const visitor = await (await browser.newContext({ baseURL })).newPage()
  await still(visitor)
  await enter(page)
  await page.getByRole('button', { name: 'New post' }).click()
  await page.getByLabel('Title', { exact: true }).fill('Hello, Blog!')
  await expect(page.getByLabel(/^Address/)).toHaveValue('hello-blog')
  await page.getByLabel('Text', { exact: true }).fill('plain')
  await page.getByLabel('Text', { exact: true }).selectText()
  await page.getByRole('button', { name: 'Bold' }).click()
  await expect(page.getByLabel('Text', { exact: true })).toHaveValue('**plain**')
  // One blade per post: choosing another lets go of the first
  const blades = page.getByRole('group', { name: 'Blade' })
  await blades.getByRole('radio', { name: 'Palebloom' }).check()
  await blades.getByRole('radio', { name: 'Emberwing' }).check()
  await expect(blades.getByRole('radio', { checked: true })).toHaveCount(1)
  await page.getByLabel('New category').fill('Notes')
  await page.getByLabel('New category').press('Enter')
  await expect(page.getByRole('checkbox', { name: 'Notes' })).toBeChecked()
  await expect(page.getByText('All changes saved')).toBeVisible()
  expect(await violations(page)).toEqual([])

  // It survives a reload, and visitors can't see it yet
  await page.reload()
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Hello, Blog!')
  await visitor.goto('/blog/hello-blog')
  await expect(visitor.getByRole('heading', { name: 'No post here' })).toBeVisible()

  await page.getByRole('button', { name: 'Preview' }).click()
  await expect(page.locator('.prose strong')).toHaveText('plain')
  // The preview wears the post's blade, and can try on another
  await expect(page.locator('html')).toHaveAttribute('data-blade', 'tobimune')
  await blades.getByRole('radio', { name: 'Thornswarm' }).check()
  await expect(page.locator('html')).toHaveAttribute('data-blade', 'magatsumi')
  expect(await violations(page)).toEqual([])
  await blades.getByRole('radio', { name: 'Emberwing' }).check()
  await expect(page.getByText('All changes saved')).toBeVisible()
  await page.getByRole('button', { name: 'Publish' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Publish' }).click()
  await expect(page.getByText('Published', { exact: true })).toBeVisible()
  await visitor.reload()
  await expect(visitor.getByRole('heading', { level: 1, name: 'Hello, Blog!' })).toBeVisible()
  await expect(visitor.getByRole('link', { name: 'Notes' })).toBeVisible()
  await expect(visitor.locator('html')).toHaveAttribute('data-blade', 'tobimune')

  // Autosave on a live post stays private until the owner updates it
  await page.getByRole('button', { name: 'Write' }).click()
  await page.getByLabel('Title', { exact: true }).fill('Hello again')
  await expect(page.getByText('Published, with edits visitors can’t see yet')).toBeVisible()
  await expect(page.getByText('All changes saved')).toBeVisible()
  await visitor.reload()
  await expect(visitor.getByRole('heading', { level: 1, name: 'Hello, Blog!' })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Hello again')
  await page.getByRole('button', { name: 'Update post' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Update' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await visitor.reload()
  await expect(visitor.getByRole('heading', { level: 1, name: 'Hello again' })).toBeVisible()

  await page.getByLabel('Title', { exact: true }).fill('Not this')
  await expect(page.getByText('All changes saved')).toBeVisible()
  await page.getByRole('button', { name: 'Discard edits' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Discard edits' }).click()
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Hello again')

  await page.getByRole('button', { name: 'Unpublish' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Unpublish' }).click()
  await expect(page.getByText('Draft, only you can see it')).toBeVisible()
  await visitor.reload()
  await expect(visitor.getByRole('heading', { name: 'No post here' })).toBeVisible()

  await page.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete post' }).click()
  await expect(page.getByText('You haven’t written anything yet')).toBeVisible()
  expect(problems).toEqual([])
})

test('work is not lost when saving fails or the page closes', async ({ page }) => {
  await enter(page)
  await page.getByRole('button', { name: 'New post' }).click()
  await page.getByLabel('Title', { exact: true }).fill('Saved')
  await expect(page.getByText('All changes saved')).toBeVisible()
  await page.route('**/rest/v1/rpc/save_post', (route) => route.abort())
  await page.getByLabel('Title', { exact: true }).fill('Typed while offline')
  await expect(page.getByRole('alert')).toContainText('kept in this browser')
  await page.getByRole('link', { name: 'Media' }).click()
  await expect(page.getByRole('dialog', { name: 'Save before leaving?' })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()

  page.on('dialog', (dialog) => void dialog.accept())
  await page.unroute('**/rest/v1/rpc/save_post')
  await page.reload()
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Saved')
  await page.getByRole('button', { name: 'Restore them' }).click()
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Typed while offline')
  await expect(page.getByText('All changes saved')).toBeVisible()
})

test('pictures, sound and video go from the library to a public post', async ({ page, browser, baseURL }) => {
  const problems = watch(page)
  await enter(page)
  await page.getByRole('link', { name: 'Media' }).click()
  await page.getByLabel('Upload files').setInputFiles([
    { name: 'dot.png', mimeType: 'image/png', buffer: png },
    ...[['tone.mp3', 'audio/mpeg'], ['clip.webm', 'video/webm'], ['fake.png', 'image/png']].map(([name, mimeType]) => ({ name: name!, mimeType: mimeType!, buffer: readFileSync(`${files}/${name}`) })),
  ])
  await expect(page.getByRole('alert')).toHaveText('This isn’t a file type the blog can show.')
  for (const name of ['dot.png', 'tone.mp3', 'clip.webm']) await expect(page.getByRole('button', { name: new RegExp(name) })).toBeVisible()
  await page.getByRole('button', { name: 'Dismiss' }).click()
  expect(await violations(page)).toEqual([])

  await page.getByRole('button', { name: /clip\.webm/ }).click()
  await page.getByLabel('Name for screen readers').fill('A test clip')
  await page.getByLabel('Poster image').selectOption('dot.png')
  await page.getByLabel(/Captions file/).setInputFiles(`${files}/clip.vtt`)
  await expect(page.getByText('Captions added')).toBeVisible()
  await page.getByRole('button', { name: 'Save details' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.getByRole('link', { name: 'Posts' }).click()
  await page.getByRole('button', { name: 'New post' }).click()
  await page.getByLabel('Title', { exact: true }).fill('With media')
  for (const name of [/tone\.mp3/, /A test clip/]) {
    await page.getByRole('button', { name: 'Add media' }).click()
    await page.getByRole('dialog').getByRole('button', { name }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  await page.getByRole('button', { name: 'Choose cover' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /dot\.png/ }).click()
  await expect(page.getByText('All changes saved')).toBeVisible()
  await page.getByRole('button', { name: 'Publish' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Publish' }).click()
  await expect(page.getByText('Published', { exact: true })).toBeVisible()

  const visitor = await (await browser.newContext({ baseURL })).newPage()
  const theirs = watch(visitor)
  await still(visitor)
  await visitor.goto('/blog/with-media')
  await expect.poll(() => visitor.locator('.media img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(2)
  await visitor.locator('audio').scrollIntoViewIfNeeded()
  await expect.poll(() => visitor.locator('audio').evaluate((audio: HTMLAudioElement) => audio.duration)).toBeGreaterThan(0.5)
  await expect.poll(() => visitor.locator('video').evaluate((video: HTMLVideoElement) => video.videoWidth)).toBe(160)
  await expect.poll(() => visitor.locator('video').evaluate((video: HTMLVideoElement) => video.textTracks[0]?.cues?.length)).toBe(1)
  expect(await visitor.locator('video, audio').evaluateAll((all) => all.some((el) => (el as HTMLMediaElement).autoplay))).toBe(false)
  expect(await violations(visitor)).toEqual([])
  expect(theirs).toEqual([])

  // In use, so it can be replaced but not deleted
  await page.getByRole('link', { name: 'Media' }).click()
  await page.getByRole('button', { name: /tone\.mp3/ }).click()
  await page.getByRole('button', { name: 'Delete file' }).click()
  await expect(page.getByRole('dialog', { name: 'This file is in use' })).toContainText('With media')
  await page.getByRole('button', { name: 'OK' }).click()
  await page.getByLabel(/Replace with another file/).setInputFiles({ name: 'dot.png', mimeType: 'image/png', buffer: png })
  await expect(page.getByRole('alert')).toHaveText('This has to be an audio file.')
  await page.getByLabel(/Replace with another file/).setInputFiles(`${files}/tone.mp3`)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await visitor.reload()
  await expect.poll(() => visitor.locator('audio').evaluate((audio: HTMLAudioElement) => audio.duration)).toBeGreaterThan(0.5)
  expect(problems).toEqual([])
})

test('categories can be added, renamed and deleted', async ({ page }) => {
  await enter(page)
  await page.getByRole('link', { name: 'Organize' }).click()
  const list = page.getByRole('region', { name: 'Categories' })
  for (let i = 0; i < 2; i++) {
    await list.getByLabel('Name', { exact: true }).fill('Notes')
    await list.getByRole('button', { name: 'Add category' }).click()
    if (i === 0) await expect(list.getByRole('listitem')).toHaveCount(1)
  }
  await expect(list.getByRole('alert')).toBeVisible()
  await list.getByRole('button', { name: 'Rename Notes' }).click()
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Field notes')
  await page.getByRole('dialog').getByRole('button', { name: 'Rename' }).click()
  await list.getByRole('button', { name: 'Delete Field notes' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete category' }).click()
  await expect(list.getByRole('listitem')).toHaveCount(0)
  expect(await violations(page)).toEqual([])
})

test('the owner pins two posts, which then lead the blog', async ({ page, browser, baseURL }) => {
  const problems = watch(page)
  await publish({ title: 'The oldest', slug: 'oldest', blade: 'magatsumi', published_at: '2026-01-01T00:00:00Z' })
  await publish({ title: 'The middle one', slug: 'middle', blade: 'tobimune', published_at: '2026-02-01T00:00:00Z' })
  await publish({ title: 'The newest', slug: 'newest', published_at: '2026-03-01T00:00:00Z' })
  await publish({ title: 'A secret draft', slug: 'secret', status: 'draft' })
  const visitor = await (await browser.newContext({ baseURL })).newPage()
  const theirs = watch(visitor)
  await still(visitor)
  await visitor.goto('/blog')
  const lead = visitor.locator('#hero').getByRole('heading', { level: 2 })
  const second = visitor.getByRole('region', { name: 'Also pinned' }).getByRole('heading', { level: 3 })
  await expect(lead).toHaveText('The newest')
  await expect(second).toHaveCount(0)

  await enter(page)
  const main = page.getByLabel('Main pin')
  const secondary = page.getByLabel('Secondary pin')
  await expect(main.getByRole('option')).toHaveText(['None', 'The newest', 'The middle one', 'The oldest'])
  await main.selectOption('The oldest')
  await secondary.selectOption('The middle one')
  await expect(page.getByText('Pins saved')).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'The oldest' })).toContainText('Main pin')
  expect(await violations(page)).toEqual([])
  await page.setViewportSize({ width: 320, height: 700 })
  expect(await page.evaluate(() => (window.scrollTo(500, 0), window.scrollX))).toBe(0)

  await visitor.reload()
  await expect(lead).toHaveText('The oldest')
  await expect(visitor.locator('#hero').getByText('Pinned post')).toBeVisible()
  await expect(visitor.locator('html')).toHaveAttribute('data-blade', 'magatsumi')
  await expect(second).toHaveText('The middle one')
  // The list below still holds every post, newest first
  await expect(visitor.getByRole('main').getByRole('heading', { level: 3 })).toHaveText(['The middle one', 'The newest', 'The middle one', 'The oldest'])
  expect(await violations(visitor)).toEqual([])

  // Moving a post to the other place empties its old one, and that lasts
  await main.selectOption('The middle one')
  await expect(secondary).toHaveValue('')
  await expect(page.getByText('Pins saved')).toBeVisible()
  await page.reload()
  await expect(main.locator('option:checked')).toHaveText('The middle one')
  await expect(secondary.locator('option:checked')).toHaveText('None')
  await main.selectOption('None')
  await expect(page.getByText('Pins saved')).toBeVisible()
  await visitor.reload()
  await expect(lead).toHaveText('The newest')
  await expect(second).toHaveCount(0)
  expect(theirs).toEqual([])
  expect(problems).toEqual([])

  await page.route('**/rest/v1/rpc/pin_post', (route) => route.abort())
  await main.selectOption('The oldest')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(main).toHaveValue('')

  // The blog still opens when only the pins don't load
  await visitor.route('**/rest/v1/post_pins*', (route) => route.abort())
  await visitor.reload()
  await expect(lead).toHaveText('The newest')
})

test('sections are shown nowhere, their old addresses list every post, and saving a post keeps them', async ({ page }) => {
  await still(page)
  const client = await signIn(owner)
  const { data: section } = await client.from('sections').insert({ name: 'Making of', slug: 'making-of' }).select('id').single().throwOnError()
  await publish({ title: 'Without one', slug: 'without' })
  const post = await publish({ section_ids: [section!.id] })

  await page.goto('/blog?section=making-of')
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 3 })).toHaveCount(2)
  await expect(main.getByText('Making of')).toHaveCount(0)
  await page.goto('/blog/a-test-post')
  await expect(page.getByRole('heading', { level: 1, name: 'A test post' })).toBeVisible()
  await expect(page.getByText('Making of')).toHaveCount(0)

  await enter(page)
  await page.getByRole('link', { name: 'A test post' }).click()
  await expect(page.getByRole('group', { name: 'Categories' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Sections' })).toHaveCount(0)
  await page.getByLabel('Title', { exact: true }).fill('A new title')
  await page.getByRole('button', { name: 'Update post' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Update' }).click()
  await expect.poll(async () => (await client.from('posts').select('title').eq('id', post.id).single()).data?.title).toBe('A new title')
  expect((await client.from('post_sections').select('section_id').eq('post_id', post.id)).data).toEqual([{ section_id: section!.id }])
})

test('the first click on the sound button starts sound', async ({ page }) => {
  await page.goto('/blog')
  await page.getByRole('button', { name: 'Start sound' }).click()
  await expect(page.getByRole('button', { name: 'Sound: on' })).toBeVisible()
})
