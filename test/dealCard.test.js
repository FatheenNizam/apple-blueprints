import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("deal cards no longer render availability or Buyer's Guide badges", async () => {
  const source = await readFile(join(root, "src/Deals.jsx"), "utf8");
  assert.doesNotMatch(source, /ProductAvailabilityPills/);
  assert.doesNotMatch(source, /verdict-pill/);
  assert.doesNotMatch(source, /deals-guidance/);
  // Store names stand alone, with no icon or logo.
  assert.doesNotMatch(source, /RetailerIcon/);
  assert.match(source, /ExternalLinkIcon/);
  // Every deal price is worded in one place, so no card can leave the crossed-out price behind.
  const shared = await readFile(join(root, "src/DealPrice.jsx"), "utf8");
  assert.match(shared, /<del className="deals-reference-price">/);
  assert.match(shared, /Original price/);
  assert.equal(source.match(/<ReferencePrice /g).length, 3);
  assert.equal(source.match(/<SavingsBadge /g).length, 3);
  assert.doesNotMatch(source, /deals-current-currency/);
  assert.doesNotMatch(source, /\{deal\.currency\}/);
  assert.doesNotMatch(source, /Was \{formatDealPrice/);
  assert.match(source, /deals-card-price/);
  assert.match(source, /deals-card-footer/);
  assert.match(source, /at \$\{retailerShortName\} \(opens in a new tab\)/);
  assert.match(source, /formatCompactVerifiedAge/);
  assert.match(source, /formatDealConfiguration/);
  assert.doesNotMatch(source, /Last verified/);
  // The card opens our product details; only the labelled button leaves for the store.
  assert.match(source, /<span className="deals-card-image">/);
  assert.match(source, /<Link className="card-link" to=\{productPath\}>/);
  assert.doesNotMatch(source, /Product details/);
  assert.match(source, /trackOutboundClick\(deal, outbound\.isAffiliate\)/);
});
