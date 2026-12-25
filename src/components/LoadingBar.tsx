/** A thin line that shows a page is still loading, if that takes more than a moment. */
export function LoadingBar() {
  return (
    <p role="status" className="loading-bar">
      <span className="sr-only">Loading</span>
    </p>
  )
}
