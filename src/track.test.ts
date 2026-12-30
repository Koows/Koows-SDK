import test, { mock } from "node:test"
import assert from "node:assert/strict"
import { trackStory } from "./track.ts"

type Sent = { s: number; e: string; r?: string; u?: string }

function browser(page: string, { landing = page, referrer = "", visible = true } = {}) {
  const sent: Sent[] = []
  const url = new URL(page)
  const set = (name: string, value: unknown) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
  set("window", {})
  set("location", { hostname: url.hostname, pathname: url.pathname, search: url.search, origin: url.origin })
  set("document", { referrer, visibilityState: visible ? "visible" : "hidden" })
  set("performance", { getEntriesByType: () => [{ name: landing }] })
  set("navigator", { sendBeacon: (_: string, body: string) => sent.push(JSON.parse(body)) })
  return sent
}

test("nothing happens on the server", () => assert.doesNotThrow(() => trackStory(1)()))

test("sends one view, then one read after 30 visible seconds", () => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"] })
  const sent = browser("https://blog.test/blog/a?utm_source=news", { referrer: "https://www.google.com/" })
  trackStory(7)
  mock.timers.tick(1000)
  assert.deepEqual(sent, [{ s: 7, e: "view", r: "https://www.google.com/", u: "news" }])
  for (let i = 0; i < 60; i++) mock.timers.tick(1000)
  assert.deepEqual(sent.slice(1), [{ s: 7, e: "read" }])
  mock.timers.reset()
})

test("moving inside the site is not credited to the first referrer; hidden tabs are not reads; stopping works", () => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"] })
  let sent = browser("https://blog.test/blog/b", { landing: "https://blog.test/", referrer: "https://t.co/", visible: false })
  trackStory(8)
  for (let i = 0; i < 60; i++) mock.timers.tick(1000)
  assert.deepEqual(sent, [{ s: 8, e: "view", r: "https://blog.test" }])
  sent = browser("https://blog.test/blog/c")
  trackStory(9)()
  mock.timers.tick(5000)
  assert.deepEqual(sent, [])
  for (const [page, id] of [["http://localhost:3000/blog/a", 1], ["https://blog.test/", 0], ["https://blog.test/", NaN]] as const) {
    sent = browser(page)
    trackStory(id)
    mock.timers.tick(5000)
    assert.deepEqual(sent, [])
  }
  mock.timers.reset()
})
