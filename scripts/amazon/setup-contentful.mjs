#!/usr/bin/env node
// One-time, optional: adds the "amazonListing" content type so ASINs can be edited in Contentful.
// Changes your CMS, so run it only with approval: CONTENTFUL_MANAGEMENT_TOKEN=... CONTENTFUL_SPACE_ID=... node scripts/amazon/setup-contentful.mjs
const { CONTENTFUL_MANAGEMENT_TOKEN: token, CONTENTFUL_SPACE_ID: space } = process.env;
if (!token || !space) throw new Error("Set CONTENTFUL_MANAGEMENT_TOKEN and CONTENTFUL_SPACE_ID.");
const url = `https://api.contentful.com/spaces/${space}/environments/master/content_types/amazonListing`;
const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/vnd.contentful.management.v1+json" };
if ((await fetch(url, { headers })).ok) {
  console.log("amazonListing already exists. Nothing changed.");
} else {
  const field = (id, name, type, required = false) => ({ id, name, type, required });
  const created = await fetch(url, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      name: "Amazon listing",
      displayField: "asin",
      description: "Amazon product IDs only. Never enter Amazon prices here.",
      fields: [
        field("asin", "ASIN", "Symbol", true),
        field("productSlug", "Product slug", "Symbol", true),
        field("appleListPrice", "Apple list price for this configuration (USD)", "Number"),
        field("hidden", "Hide this listing", "Boolean"),
      ],
    }),
  });
  if (!created.ok) throw new Error(`Create failed: HTTP ${created.status}`);
  const { sys } = await created.json();
  const published = await fetch(`${url}/published`, { method: "PUT", headers: { ...headers, "X-Contentful-Version": String(sys.version) } });
  if (!published.ok) throw new Error(`Publish failed: HTTP ${published.status}`);
  console.log("Created and published amazonListing.");
}
