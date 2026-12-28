import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { App } from '../../src/App'
import { sections } from '../../src/content/sections'

it('has every section in order, and a nav link for each one after the intro, then The Forge and the game', () => {
  const { container } = render(<App />)
  expect([...container.querySelectorAll('main > section')].map((s) => s.id)).toEqual(sections.map((s) => s.id))
  const nav = screen.getByRole('navigation', { name: 'Site' })
  expect(within(nav).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
    ...sections.slice(1).map((s) => `#${s.id}`),
    '/blog',
    '/forge',
    '/trial',
  ])
})

it('has the full name as its main heading', () => {
  render(<App />)
  expect(screen.getByRole('heading', { level: 1, name: 'Zyke R. Victoria' })).toBeInTheDocument()
})

it('shows a sword for each section, hidden from screen readers', () => {
  const { container } = render(<App />)
  expect([...container.querySelectorAll('svg[data-blade]')].map((s) => s.getAttribute('data-blade'))).toEqual(sections.map((s) => s.blade))
  for (const art of container.querySelectorAll('svg')) expect(art).toHaveAttribute('aria-hidden', 'true')
})

it('lets visitors choose how much moves, and remembers it', async () => {
  const user = userEvent.setup()
  const { unmount } = render(<App />)
  await user.selectOptions(screen.getByRole('combobox', { name: 'Motion' }), 'none')
  expect(document.documentElement).toHaveAttribute('data-motion', 'none')
  unmount()
  render(<App />)
  expect(screen.getByRole('combobox', { name: 'Motion' })).toHaveValue('none')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Motion' }), 'full')
  expect(document.documentElement).toHaveAttribute('data-motion', 'full')
})

it('puts the motion menu in the sound panel on phones', async () => {
  const wide = window.matchMedia
  vi.stubGlobal('matchMedia', (query: string) => ({ ...wide(query), matches: query.includes('40rem') }))
  const user = userEvent.setup()
  render(<App />)
  expect(screen.queryByRole('combobox', { name: 'Motion' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Sound and motion settings' }))
  expect(screen.getByRole('combobox', { name: 'Motion' })).toBeVisible()
  vi.stubGlobal('matchMedia', wide)
})

it('publishes no phone number and no unconfirmed Drive links', () => {
  const { container } = render(<App />)
  expect(container.textContent).not.toMatch(/\+63|\b09\d{9}\b/)
  expect(container.innerHTML).not.toContain('drive.google.com')
})

it('shows the fan-project disclaimer', () => {
  render(<App />)
  expect(screen.getByRole('contentinfo')).toHaveTextContent('not affiliated with, sponsored by, or endorsed by')
})

it('closes the menu with Escape and returns focus to its button', async () => {
  const user = userEvent.setup()
  render(<App />)
  const button = screen.getByRole('button', { name: 'Menu' })
  await user.click(button)
  expect(button).toHaveAttribute('aria-expanded', 'true')
  await user.keyboard('{Escape}')
  expect(button).toHaveAttribute('aria-expanded', 'false')
  expect(button).toHaveFocus()
})
