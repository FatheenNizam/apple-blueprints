import assert from "node:assert/strict";
import test from "node:test";
import { getRelatedProducts } from "../src/relatedProducts.js";

function product({ slug, name, line, availability, status = "released", releasedDate = "2025-09-19" }) {
  return {
    sys: { id: slug },
    fields: {
      slug,
      productName: name,
      productLine: line,
      availability,
      status,
      releasedDate,
    },
  };
}

test("related products stay in the same category, prefer current models, and exclude the current product", () => {
  const current = product({
    slug: "iphone-18-pro",
    name: "iPhone 18 Pro",
    line: "iPhone Pro",
    availability: "current",
    releasedDate: "2026-09-18",
  });
  const catalog = [
    current,
    product({
      slug: "iphone-18-pro-max",
      name: "iPhone 18 Pro Max",
      line: "iPhone Pro",
      availability: "current",
      releasedDate: "2026-09-18",
    }),
    product({
      slug: "iphone-air",
      name: "iPhone Air",
      line: "iPhone Air",
      availability: "current",
      releasedDate: "2025-09-19",
    }),
    product({
      slug: "iphone-17",
      name: "iPhone 17",
      line: "iPhone",
      availability: "discontinued",
      releasedDate: "2025-09-19",
    }),
    product({
      slug: "iphone-18",
      name: "iPhone 18",
      line: "iPhone",
      availability: null,
      status: "rumored",
      releasedDate: "2027-03-15",
    }),
    product({
      slug: "mac-mini-m6-m5-pro",
      name: "Mac mini (M6 / M5 Pro)",
      line: "Mac mini",
      availability: "current",
      releasedDate: "2026-09-22",
    }),
  ];

  const related = getRelatedProducts(current, catalog);
  assert.deepEqual(
    related.map((item) => item.fields.slug),
    ["iphone-18-pro-max", "iphone-air", "iphone-18", "iphone-17"],
  );
  assert.equal(related.some((item) => item.fields.slug === "mac-mini-m6-m5-pro"), false);
  assert.equal(related.some((item) => item.fields.slug === "iphone-18-pro"), false);
});
