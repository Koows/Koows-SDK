# @isitwa/koows

Server-side client for [Koows](https://koows.com) publications. Fetch stories, search and tags, render story content to React, and build RSS feeds and SEO metadata for your own site.

Works in any Node.js 18+ server: Next.js (App Router), Remix, Astro, Express, build scripts.

## Install

```bash
npm install @isitwa/koows
```

`react` is only needed if you use `@isitwa/koows/render` or `@isitwa/koows/views`.

## Get a site key

1. In Koows, open your publication's **Settings → API Tokens**.
2. Click **New token**, choose **Site read (read-only)** access, and create it.
3. Copy the key (it is shown once) into your server environment:

```bash
# .env — never prefix with NEXT_PUBLIC_ or expose it to the browser
KOOWS_SITE_KEY=kpub_live_xxxx.yyyy
```

The key can only read published content of one publication. Revoke it any time from the same page.

## Usage

```ts
import { createKoows, nextBlogCache, prepareDocument } from "@isitwa/koows"
import { renderContent } from "@isitwa/koows/render"

const blog = createKoows({
  apiKey: process.env.KOOWS_SITE_KEY,
  requestInit: nextBlogCache, // Next.js only: 10 min cache, 60s on retry, tag "blog"
})

const list = await blog.getStories(1)              // page 1, or getStories(1, "tag-slug")
const story = await blog.getStory("a-story")       // null when it does not exist
const related = story ? await blog.getRelated(story.id) : []
const hits = await blog.searchStories("store")
const all = await blog.getSitemapStories()         // every published story, for sitemaps

if (story) {
  const { content, toc } = prepareDocument(story.editor, story.title)  // editor is TipTap for new and old (Quill) stories
  const body = renderContent(content)               // React elements
}
```

### Publication settings: name, logo, menu, Analytics, AdSense

Read what the publication owner set in Koows, so your site picks up changes without a code change or redeploy:

```ts
const pub = await blog.getPublication()   // null if the API fails: fall back to your own defaults
// pub.name, pub.tagline, pub.description, pub.logo, pub.favicon, pub.language
// pub.menu: [{ label, href }]: Settings → Menus, tags as /tag/<slug>, stories as /blog/<slug>, plus the custom link
// pub.social: { twitter, facebook, email }
// pub.analyticsId: "G-…" (Google Analytics 4), pub.adsense: { publisherId: "ca-pub-…", slotId }
```

| Koows setting | Field |
|---|---|
| Info: name, tagline, SEO description and title, language | `name`, `tagline`, `description`, `seoTitle`, `language` |
| Info: logo / avatar, favicon | `logo`, `favicon` |
| Menus | `menu` (feature pages, web stories and custom pages are left out: they have no route on a self-hosted site) |
| Plugins: Google Analytics | `analyticsId` |
| Plugins: Google AdSense | `adsense` |
| Info: social links and contact email | `social` |

Every value is validated: images must be http(s) URLs, `analyticsId` must look like `G-XXXX`, `adsense.publisherId` like `ca-pub-` and digits, and menu links must be valid slugs. Anything else comes back `undefined`, so you can put these ids into script tags safely. Plugin keys and secrets are never returned. Custom scripts from **Advance → Scripts & extras** are not returned either: they can run any code on your site, so add them to your own code yourself.

Pass the logo to the SEO helpers so social cards use it: `{ origin, name, description, logo: pub?.logo }`.

Example (Next.js layout, Google Analytics and AdSense):

```tsx
import Script from "next/script"

const pub = await blog.getPublication()
// in <head> / <body>:
{pub?.analyticsId && <>
  <Script src={`https://www.googletagmanager.com/gtag/js?id=${pub.analyticsId}`} strategy="afterInteractive" />
  <Script id="ga" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config","${pub.analyticsId}")`}</Script>
</>}
{pub?.adsense && <Script async crossOrigin="anonymous" strategy="afterInteractive"
  src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${pub.adsense.publisherId}`} />}
```

Ready-made themes that use all of this: [Bento](https://github.com/Koows/Bento), [Newspaper](https://github.com/Koows/Newspaper), [Pagely](https://github.com/Koows/Pagely), [Plinth](https://github.com/Koows/Plinth).

Call it only from server code (server components, route handlers, API routes). `createKoows` throws if it runs in a browser with an `apiKey`.

### Stats: count views from your site

Koows cannot see visits to a site you host yourself. Add one line to your story page and they show up in **Stories → Stats** in Koows (views, unique views, reads and where readers come from).

React and Next.js:

```tsx
import { StoryViews } from "@isitwa/koows/views"

<StoryViews storyId={story.id} />
```

Any other site, in browser code:

```ts
import { trackStory } from "@isitwa/koows/track"

const stop = trackStory(storyId)   // call stop() if the visitor leaves the story without a page load
```

It needs no site key, sets no cookies and does nothing on `localhost`. Bots and repeat visits within 30 minutes are not counted. If your site has a Content-Security-Policy, add `https://koows.com` to `connect-src`.

### Without a key

Sites that already use a verified Koows domain can keep identifying the publication by that domain:

```ts
const blog = createKoows({ publicationHost: "blog.example.com" })
```

New self-hosted sites need an `apiKey`.

## API

| Function | Returns |
|---|---|
| `getStories(page, tag?)` | Paged list, or `null` on bad input or API failure |
| `getStory(slug)` | Story with editor content, or `null`. Throws if the story is listed but its detail request keeps failing, so a cached page is kept instead of a 404 |
| `getRelated(id)` | Related stories, `[]` on failure |
| `searchStories(query)` | Matching stories, `[]` on failure |
| `getSitemapStories()` | All published stories, deduplicated |
| `getPublication()` | Publication name, logo, favicon, menu, social links, Analytics and AdSense ids, or `null` |
| `deltaToDoc(delta)` | TipTap doc from a Quill delta (the SDK already applies it to old stories) |
| `prepareDocument(doc, title)` | `{ content, toc }`: content without a duplicate title, with heading ids |
| `renderContent(nodes)` (`@isitwa/koows/render`) | React elements for TipTap content: headings, lists, code blocks with copy, tables, FAQ, images, embeds |
| `<StoryViews storyId>` (`@isitwa/koows/views`) | Counts the story view and read in Koows Stats. Renders nothing |
| `trackStory(storyId)` (`@isitwa/koows/track`) | The same without React. Returns a function that stops counting |
| `buildRss(stories, channel)` | RSS 2.0 XML string |
| `listingMetadata`, `postMetadata`, `postSchema`, `breadcrumbs`, `faqSchema` | Metadata and JSON-LD for SEO |
| `safeLink`, `safeImage`, `safeEmbed`, `validSlug`, `parsePage`, `parseQuery`, `legacySlug` | Input and URL guards |

Every API response is validated. A malformed item is dropped rather than breaking the page, and network failures return empty results.

## Options

| Option | Description |
|---|---|
| `apiKey` | Read-only site key. Server-side only. |
| `publicationHost` | Verified domain (`host` or `host/path`), for sites without a key. |
| `apiUrl` | API base. Default `https://api.koows.com/p/`. |
| `requestInit` | `(attempt) => RequestInit` added to every fetch. Pass `nextBlogCache` in Next.js. |

Cache invalidation stays in your app, for example `revalidateTag("blog")`.

## License

MIT
