import type { ReactNode } from 'react'
import { usePageTitle } from './Shell'

/** A whole page that only has something short to say. */
export function Notice({ title, children }: { title: string; children: ReactNode }) {
  usePageTitle(title)
  return (
    <div className="wrap grid min-h-[calc(100svh-4rem)] content-center justify-items-start gap-6 pt-16">
      <h1 className="font-display text-7xl leading-none font-black">{title}</h1>
      {children}
    </div>
  )
}

export function LoadFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <Notice title={`${what} didn’t load`}>
      <p role="alert">Check your connection and try again.</p>
      <button type="button" className="button button-primary" onClick={onRetry}>
        Try again
      </button>
    </Notice>
  )
}

export function Loading({ what }: { what: string }) {
  return (
    <div className="wrap grid min-h-[calc(100svh-4rem)] content-center pt-16">
      <p role="status" className="text-xl text-muted">
        Loading {what}…
      </p>
    </div>
  )
}
