import { Component, type ReactNode } from 'react'

/** Shown when a page can't be downloaded or breaks while drawing. */
export class PageError extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="wrap grid min-h-svh content-center justify-items-start gap-6">
        <h1 className="font-display text-6xl font-extrabold">This page didn’t load</h1>
        <p>Check your connection and try again.</p>
        <div className="flex flex-wrap gap-4">
          <button type="button" className="button button-primary" onClick={() => location.reload()}>
            Try again
          </button>
          <a className="button" href="/">
            Go to the portfolio
          </a>
        </div>
      </main>
    )
  }
}
