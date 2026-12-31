# Editing the site's content

Everything on the site comes from the files in `content/`. No other service is needed.

| What | Where |
|---|---|
| Products | `content/entries/product/<page-address>.json` |
| Menu, footer, site title | `content/entries/menuItem`, `footerButton`, `siteContent` |
| News sources | `content/entries/source` |
| News articles | `content/entries/article/<page-address>.json` |
| Pictures | files in `content/media`, listed in `content/assets.json` |
| Allowed fields and values | `content/model.json` |

## Change something by hand (in the browser)
1. On GitHub, open the file and click the pencil icon.
2. Edit the text inside `"fields"`.
3. Click **Commit changes**. The site rebuilds by itself.

If the change breaks a rule (a missing name, a duplicate page address, a broken link), the build stops and the
live site stays as it was. To undo a change, open the commit on GitHub and revert it.

## When updates go live
The news bot saves without rebuilding the site. The daily deals sync (12:20 UTC) then publishes everything saved
since the last update, so there is at most one scheduled rebuild a day. Your own edits and code merges rebuild at
once. To batch several edits of your own, end each commit message with `[skip netlify]`. To publish sooner, run
"Daily deals sync" on the Actions tab.

## Drafts and publishing
- A file **with** `publishedVersion` is on the site. Without it, the entry is a draft.
- To publish a new draft, add `"publishedVersion": 1,` and set `"version": 2`.
- You do not need to change `version` or `savedAs` when editing a published entry.
- `"pending"` holds saved changes to a published entry that are not live yet. To publish them, move them into
  `"fields"` and delete `"pending"`.
- Drafts never appear on the site. This repository is public, so drafts can be read on GitHub.

## News articles
The news bot writes a **draft** article when Apple announces something, or when the buy or wait advice turns more
cautious It also drafts, on the first run of each month, a "Buy now or wait?" roundup, a "coming soon" list of rumored
products and a list of what to buy by budget, and on the first run of each week the biggest refurbished deals
(`scripts/draft-news.mjs`; `content/news-state.json` remembers what it has already seen). The text comes
from the site's own facts, with no AI. A draft stays off the site until it is published as described above. To turn one down, add `"archivedVersion": 1`.

In `body`, each item is a paragraph, except:
- `## [wait] Worth waiting` is a heading. The word in brackets picks its colour and icon: `wait`, `caution`, `buy`,
  `deal`, `soon`, `tip` or `new`.
- `## [tip:gift] Which gifts count` is how every `tip` heading is written: the word after the colon picks the icon for
  what the section says. `gift`, `return` (sending back), `package` (packing, shipping, preparing a device),
  `checklist` (steps, what to do now), `time` (dates, buy now or wait), `shop` (needing one today), `savings`,
  `security`, `settings`, `download` (software updates), `idea` (only when nothing else fits). The same meaning gets
  the same icon. The other colours keep their own icons. `npm test` rejects a tip without one, from 2026-12-29 on.
- `products: macbook-neo, iphone-17` shows those products' pictures under the heading. List them in the `products`
  field too.

- `figure: name | alt text | caption` shows our own graphic under the section. The files are
  `public/figures/<name>-light.svg` and `<name>-dark.svg`; never a mock-up passed off as a screenshot.
- `figure: file.jpg | alt text | credit | https://source-page` shows a news site's picture (owner rule, Dec 31 2026):
  visible credit linked to the source page, watermarks and bylines left in, never presented as ours, skip pictures
  marked as licensed from a third party or not for reuse, and remove on request.

The page shows a button with a count for each `wait`, `caution` and `buy` section. Product cards get their price and
rumored date from the product data, so don't write those into the text.

The picture used when an article is shared is made from its first four products. A single product is drawn at 80%
of the picture's height, centred, on a soft shadow (`test/newsPictures.test.js` checks this). If a published
article's picture changes, raise `pictureVersion` so caches and feeds fetch the new file. A story can instead carry one
picture of its own: add it to `assets.json` and `media/`, then set `picture` (its id) and `pictureAlt` (a short
description). It then shows at the top of the story, on the News list and in shared links. Set `"distribute": false` to
keep a story on the website only, with no News feed item and no automatic social picture. `socialPost` is the short text
for social media and the feed.

## Social posts
Posts are planned in a private calendar file that is not in this repository. `node scripts/post-social.mjs
<calendar.json>` sends only the entries marked `approved` whose time has come, once, with a tracking link per
platform (Bluesky and Threads directly; X, Facebook and Instagram through Buffer). `--check` shows what would go out without sending.

Instagram pictures (1080x1350) are made at build time as `/media/social-<id>.jpg`: one for every published article,
plus the ones listed under `cards` in `content/social.json`. Fonts are in `assets/fonts` (SIL Open Font License).

## Menu
Reorder, add or remove items in `content/entries/siteContent/` (`menuItems` lists entry ids in order).
Rename an item or hide it (`showInMenu`) in its file under `menuItem`.

## Adding a field or a new kind of product
Add the field or allowed value in `content/model.json`, then use it in the entry files. A new product line also
needs its place in `src/productLinePriority.js`. Brands other than Apple would need a `brand` field and changes to
the page wording; the file layout itself does not need to change.

## News feed for Pinterest
`/feed.xml` is what Pinterest reads to create pins on its own. It is empty while `content/social.json` has
`"feedFrom": null`. Set a date such as `"2027-01-05"` to list articles dated that day or later.
