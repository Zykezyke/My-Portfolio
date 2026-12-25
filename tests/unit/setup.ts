import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom has no IntersectionObserver
vi.stubGlobal(
  'IntersectionObserver',
  class {
    observe() {}
    disconnect() {}
  },
)

// ...nor matchMedia, nor a canvas to draw on
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
HTMLCanvasElement.prototype.getContext = () => null

afterEach(cleanup)
afterEach(() => localStorage.clear())

// jsdom loads no fonts and draws no pictures
Object.defineProperty(document, 'fonts', { value: { ready: Promise.resolve(), load: async () => [] }, configurable: true })
HTMLImageElement.prototype.decode = async () => {}
