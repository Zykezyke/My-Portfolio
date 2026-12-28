/** Shown at an address that has no page. The build also writes it to 404.html, which Cloudflare Pages answers with. */
export function NotFound() {
  return (
    <main className="wrap grid min-h-svh content-center justify-items-start gap-6">
      <h1 className="font-display text-6xl font-extrabold">Page not found</h1>
      <p>There is no page at this address. It may have moved, or the link may have a typo.</p>
      <div className="flex flex-wrap gap-4">
        <a className="button button-primary" href="/">
          Go to the portfolio
        </a>
        <a className="button" href="/blog">
          Read the blog
        </a>
      </div>
    </main>
  )
}
