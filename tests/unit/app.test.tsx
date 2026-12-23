import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { App } from '../../src/App'
import { sections } from '../../src/content/sections'

it('has every section in order, and a nav link for each one after the intro', () => {
  const { container } = render(<App />)
  expect([...container.querySelectorAll('main > section')].map((s) => s.id)).toEqual(sections.map((s) => s.id))
  const nav = screen.getByRole('navigation', { name: 'Sections' })
  expect(within(nav).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(
    sections.slice(1).map((s) => `#${s.id}`),
  )
})

it('announces the name once, despite drawing it twice', () => {
  render(<App />)
  expect(screen.getByRole('heading', { level: 1, name: 'Zyke R. Victoria' })).toBeInTheDocument()
})

it('draws a sword for every section and names each hilt as an interpretation', () => {
  const { container } = render(<App />)
  const captions = [...container.querySelectorAll('figure.opener figcaption')].map((c) => c.textContent)
  expect(captions).toEqual(
    ['Kuregumo', 'Tobimune', 'Magatsumi', 'Koyoi', 'Enten'].map((name) => `Hilt inspired by ${name}`),
  )
  expect(container.querySelector('#intro .hero-sword')).toBeInTheDocument()
  for (const art of container.querySelectorAll('svg')) expect(art).toHaveAttribute('aria-hidden', 'true')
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
