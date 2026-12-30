const READ_MS = 30_000

export type TrackOptions = {
  /** Where views are sent. Default "https://koows.com/api/story-view". */
  endpoint?: string
}

/**
 * Counts a story view on the Koows Stats page, then a read once the page was visible for 30 seconds.
 * Browser only: does nothing on the server or on localhost. Needs no site key and sets no cookies.
 * Returns a function that stops counting: call it when the visitor leaves the story without a page load.
 */
export function trackStory(storyId: number, { endpoint = "https://koows.com/api/story-view" }: TrackOptions = {}): () => void {
  if (typeof window === "undefined" || !Number.isSafeInteger(storyId) || storyId < 1) return () => {}
  if (["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) return () => {}
  const send = (data: object) => {
    // Plain text on purpose: a cross-site JSON request would need a CORS preflight.
    try { navigator.sendBeacon(endpoint, JSON.stringify({ s: storyId, ...data })) }
    catch { /* stats must never break the page */ }
  }
  // document.referrer describes how the visit started, not clicks between pages inside the site.
  const landing = performance.getEntriesByType("navigation")[0]?.name
  const landed = !landing || new URL(landing).pathname === location.pathname
  let visibleMs = 0
  let last = Date.now()
  // Short delay: skips instant bounces and React's double mount in development.
  const view = setTimeout(() => send({
    e: "view",
    r: landed ? document.referrer.slice(0, 300) : location.origin,
    u: landed ? new URLSearchParams(location.search).get("utm_source")?.slice(0, 40) : undefined,
  }), 1000)
  const tick = setInterval(() => {
    const now = Date.now()
    if (document.visibilityState === "visible") visibleMs += Math.min(now - last, 2000)
    last = now
    if (visibleMs >= READ_MS) {
      clearInterval(tick)
      send({ e: "read" })
    }
  }, 1000)
  return () => {
    clearTimeout(view)
    clearInterval(tick)
  }
}
