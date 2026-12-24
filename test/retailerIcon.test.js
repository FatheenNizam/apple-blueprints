import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("retailer icon registry covers every configured store", async () => {
  const retailers = JSON.parse(await readFile(join(root, "src/data/retailers.json"), "utf8"));
  const source = await readFile(join(root, "src/RetailerIcon.jsx"), "utf8");
  for (const retailer of retailers.retailers) {
    assert.match(source, new RegExp(`"${retailer.retailerId}"`));
  }
});

test("deal cards no longer render availability or Buyer's Guide badges", async () => {
  const source = await readFile(join(root, "src/Deals.jsx"), "utf8");
  assert.doesNotMatch(source, /ProductAvailabilityPills/);
  assert.doesNotMatch(source, /verdict-pill/);
  assert.doesNotMatch(source, /deals-guidance/);
  assert.match(source, /RetailerIcon/);
  assert.match(source, /ExternalLinkIcon/);
  assert.match(source, /<del className="deals-reference-price">/);
  assert.match(source, /Original price/);
  assert.doesNotMatch(source, /deals-current-currency/);
  assert.doesNotMatch(source, /\{deal\.currency\}/);
  assert.doesNotMatch(source, /Was \{formatDealPrice/);
  assert.match(source, /deals-card-price/);
  assert.match(source, /deals-card-footer/);
  assert.match(source, /View deal at \$\{retailerShortName\}/);
  assert.match(source, /formatCompactVerifiedAge/);
  assert.match(source, /formatDealConfiguration/);
  assert.doesNotMatch(source, /Last verified/);
  assert.match(source, /className="deals-card-image"/);
  assert.match(source, /View deal for \$\{name\} at \$\{retailerName\}/);
  assert.match(source, /trackOutboundClick\(deal, outbound\.isAffiliate\)/);
});
