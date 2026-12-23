# Amazon deals

## How it works
- The hourly job is parked in `docs/amazon-deals.workflow.yml` until it is moved to `.github/workflows/amazon-deals.yml` (needs a token with the Workflows permission). Prices and stock refresh each run; new products are searched every 6 hours.
- The result is a small feed published to GitHub Pages (1-day artifact, no git history, no Netlify deploys). Amazon prices are never committed or stored in Contentful.
- The Deals page merges the feed in the browser and hides anything older than 24 hours or expired.
- Until the feed is configured, the site shows "Check price on Amazon" links only.

## What gets listed
New, in stock, sold by Amazon.com, at least 5% below a list price that matches Apple's price (catalog `startingPrice`, or `appleListPrice` on a listing). Colors of one configuration collapse to the cheapest. Higher configurations need an `appleListPrice` entry.

## Switching it on (needs owner approval)
1. Licence confirmed, and the Associates account is eligible for Creators API (10 qualifying sales in the past 30 days).
2. Repository secrets `AMAZON_CREATORS_CLIENT_ID`, `AMAZON_CREATORS_CLIENT_SECRET` (set variable `AMAZON_CREATORS_VERSION` if not 3.1).
3. Settings → Pages → Source: GitHub Actions.
4. Set `feedUrl` in `src/data/amazon.json` to the Pages address plus `/amazon-deals.json`.
5. Run the workflow manually with dry run on. Then run it with dry run off and check the site.
6. Set repository variable `AMAZON_DEALS_ENABLED` to `true`.

To stop: set `AMAZON_DEALS_ENABLED` to `false`. Displayed prices expire within 24 hours.

## Editing listings
Either `products` in `src/data/amazon.json`, or the optional Contentful type `amazonListing` (`scripts/amazon/setup-contentful.mjs`): `asin`, `productSlug`, `appleListPrice`, `hidden`. A listed ASIN is trusted to be that model, so check it first.

## Local checks
`node scripts/amazon/update-deals.mjs --fixture test/fixtures/amazon-fixture.json`

## Open points
- The live API has not been exercised: no credentials yet.
- Amazon restricts price comparisons with other retailers. Review how Amazon deals sit beside refurbished ones before switching on.
