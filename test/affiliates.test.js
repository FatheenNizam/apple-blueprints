import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { AFFILIATE_REL, STANDARD_REL, buildOutboundDealUrl } from "../src/affiliates.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("v1 affiliate programs stay unapproved and leave outbound URLs unchanged", async () => {
  const affiliates = JSON.parse(await readFile(join(root, "src/data/affiliates.json"), "utf8"));
  assert.ok(affiliates.disclosure);
  for (const program of affiliates.programs) {
    assert.equal(program.status, "not-applied");
    assert.equal(program.linkTemplate, null);
    assert.equal(program.partnerTag, null);
  }

  const result = buildOutboundDealUrl("https://www.bestbuy.com/site/example/123.p", {
    retailerId: "best-buy-us",
    affiliates,
  });
  assert.equal(result.href, "https://www.bestbuy.com/site/example/123.p");
  assert.equal(result.isAffiliate, false);
  assert.equal(result.rel, STANDARD_REL);
});

test("only approved affiliate programs decorate outbound URLs", () => {
  const affiliates = {
    programs: [
      {
        retailerId: "best-buy-us",
        status: "approved",
        linkTemplate: "https://goto.example.net/?u={url}&tag={partnerTag}",
        partnerTag: "appleblueprints",
      },
    ],
  };

  const approved = buildOutboundDealUrl("https://www.bestbuy.com/site/mac/1.p", {
    retailerId: "best-buy-us",
    affiliates,
  });
  assert.equal(approved.isAffiliate, true);
  assert.equal(approved.rel, AFFILIATE_REL);
  assert.match(approved.href, /appleblueprints/);

  const pending = buildOutboundDealUrl("https://www.bestbuy.com/site/mac/1.p", {
    retailerId: "best-buy-us",
    affiliates: {
      programs: [{ retailerId: "best-buy-us", status: "pending", linkTemplate: "https://x.test/{url}", partnerTag: "x" }],
    },
  });
  assert.equal(pending.isAffiliate, false);
  assert.equal(pending.href, "https://www.bestbuy.com/site/mac/1.p");
  assert.equal(pending.rel, STANDARD_REL);
});
