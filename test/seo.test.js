import assert from "node:assert/strict";
import test from "node:test";
import {
  BUYERS_GUIDE_DESCRIPTION,
  COMPARE_DESCRIPTION,
  DEALS_DESCRIPTION,
  DEFAULT_DESCRIPTION,
  DEFAULT_OG_IMAGE,
  EXPLORE_DESCRIPTION,
  TIMELINE_DESCRIPTION,
  NOT_FOUND_TITLE,
  getCanonicalUrl,
  getProductDocumentTitle,
  getProductSlugFromPath,
  getRouteSeo,
  isKnownAppPath,
  trimMetaDescription,
} from "../src/seo.js";

const releasedProduct = {
  fields: {
    productName: "iPhone 18 Pro",
    description:
      "The iPhone 18 Pro introduces a 48MP Fusion Main camera with variable aperture, the A20 Pro chip with a next-generation vapor chamber, a smaller Dynamic Island, and Siri AI in iOS 27.",
    slug: "iphone-18-pro",
    status: "released",
    startingPrice: 1199,
    productLine: "iPhone Pro",
    images: [{ fields: { file: { url: "//images.ctfassets.net/example/iphone-18-pro.png" } } }],
  },
};

test("known catalog and product paths are recognized", () => {
  assert.equal(isKnownAppPath("/"), true);
  assert.equal(isKnownAppPath("/buyers-guide"), true);
  assert.equal(isKnownAppPath("/buyers-guide/"), true);
  assert.equal(isKnownAppPath("/product/iphone-18-pro"), true);
  assert.equal(isKnownAppPath("/buyers-guide/product/iphone-18-pro"), true);
  assert.equal(isKnownAppPath("/explore"), true);
  assert.equal(isKnownAppPath("/explore/product/iphone-18-pro"), true);
  assert.equal(isKnownAppPath("/compare"), true);
  assert.equal(isKnownAppPath("/compare/"), true);
  assert.equal(isKnownAppPath("/compare/product/iphone-17"), true);
  assert.equal(isKnownAppPath("/deals"), true);
  assert.equal(isKnownAppPath("/deals/"), true);
  assert.equal(isKnownAppPath("/deals/product/macbook-air-13-inch-m5"), true);
  assert.equal(isKnownAppPath("/missing-page"), false);
  assert.equal(getProductSlugFromPath("/product/mac-mini-m6-m5-pro"), "mac-mini-m6-m5-pro");
  assert.equal(getProductSlugFromPath("/buyers-guide/product/iphone-14"), "iphone-14");
  assert.equal(getProductSlugFromPath("/explore/product/iphone-18-pro"), "iphone-18-pro");
  assert.equal(getProductSlugFromPath("/compare/product/iphone-17"), "iphone-17");
  assert.equal(getProductSlugFromPath("/deals/product/macbook-air-13-inch-m5"), "macbook-air-13-inch-m5");
});

test("route SEO covers timeline, buyers guide, products, and 404", () => {
  assert.deepEqual(getRouteSeo({ pathname: "/timeline" }), {
    title: "Apple Product Timeline | Apple Blueprints",
    description: TIMELINE_DESCRIPTION,
    canonicalUrl: "https://appleblueprints.com/timeline",
    robots: "index,follow,max-image-preview:large",
    imageUrl: DEFAULT_OG_IMAGE,
    jsonLd: [],
    ogType: "website",
  });
  assert.equal(getRouteSeo({ pathname: "/buyers-guide" }).description, BUYERS_GUIDE_DESCRIPTION);
  assert.equal(getRouteSeo({ pathname: "/buyers-guide" }).canonicalUrl, "https://appleblueprints.com/buyers-guide");
  assert.equal(getRouteSeo({ pathname: "/buyers-guide" }).imageUrl, DEFAULT_OG_IMAGE);
  assert.equal(
    getRouteSeo({ pathname: "/product/iphone-18-pro", productName: "iPhone 18 Pro" }).title,
    "iPhone 18 Pro: Release Date, Price, and Features | Apple Blueprints",
  );
  assert.equal(getRouteSeo({ pathname: "/does-not-exist" }).title, NOT_FOUND_TITLE);
  assert.equal(getRouteSeo({ pathname: "/does-not-exist" }).robots, "noindex,follow");
  assert.equal(getRouteSeo({ pathname: "/product/missing-slug", productMissing: true }).title, NOT_FOUND_TITLE);
  assert.equal(getRouteSeo({ pathname: "/product/missing-slug", productMissing: true }).robots, "noindex,follow");
  assert.equal(getCanonicalUrl("/buyers-guide/"), "https://appleblueprints.com/buyers-guide");
  assert.equal(
    getCanonicalUrl("/buyers-guide/product/iphone-18-pro"),
    "https://appleblueprints.com/product/iphone-18-pro",
  );
  assert.equal(getCanonicalUrl("/explore/product/iphone-18-pro"), "https://appleblueprints.com/product/iphone-18-pro");
  assert.equal(getCanonicalUrl("/compare/"), "https://appleblueprints.com/compare");
  assert.equal(getCanonicalUrl("/compare/product/iphone-17"), "https://appleblueprints.com/product/iphone-17");
});

test("compare route SEO includes page metadata and keeps product canonicals", () => {
  const seo = getRouteSeo({ pathname: "/compare" });
  assert.equal(seo.title, "Compare Apple Products | Apple Blueprints");
  assert.equal(seo.description, COMPARE_DESCRIPTION);
  assert.equal(seo.canonicalUrl, "https://appleblueprints.com/compare");
  assert.equal(seo.ogType, "website");
  assert.equal(seo.imageUrl, DEFAULT_OG_IMAGE);
  assert.equal(seo.jsonLd[0]["@type"], "WebPage");

  const productSeo = getRouteSeo({
    pathname: "/compare/product/iphone-18-pro",
    product: releasedProduct,
  });
  assert.equal(productSeo.canonicalUrl, "https://appleblueprints.com/product/iphone-18-pro");
  assert.equal(productSeo.ogType, "product");
  assert.equal(productSeo.imageUrl, "https://images.ctfassets.net/example/iphone-18-pro.png");
});

test("deals route SEO includes collection metadata and keeps product canonicals", () => {
  const seo = getRouteSeo({ pathname: "/deals" });
  assert.equal(seo.title, "Apple Deals | Apple Blueprints");
  assert.equal(seo.description, DEALS_DESCRIPTION);
  assert.equal(seo.canonicalUrl, "https://appleblueprints.com/deals");
  assert.equal(seo.ogType, "website");
  assert.equal(seo.imageUrl, DEFAULT_OG_IMAGE);
  assert.deepEqual(seo.jsonLd[0]["@type"], ["WebPage", "CollectionPage"]);

  const productSeo = getRouteSeo({
    pathname: "/deals/product/iphone-18-pro",
    product: releasedProduct,
  });
  assert.equal(productSeo.canonicalUrl, "https://appleblueprints.com/product/iphone-18-pro");
  assert.equal(productSeo.ogType, "product");
  assert.equal(productSeo.imageUrl, "https://images.ctfassets.net/example/iphone-18-pro.png");
});

test("explore route SEO includes collection metadata and keeps product canonicals", () => {
  const seo = getRouteSeo({ pathname: "/explore" });
  assert.equal(seo.title, "Explore Apple Products | Apple Blueprints");
  assert.equal(seo.description, EXPLORE_DESCRIPTION);
  assert.equal(seo.canonicalUrl, "https://appleblueprints.com/explore");
  assert.equal(seo.ogType, "website");
  assert.equal(seo.imageUrl, DEFAULT_OG_IMAGE);
  assert.deepEqual(seo.jsonLd[0]["@type"], ["WebPage", "CollectionPage"]);

  const productSeo = getRouteSeo({
    pathname: "/explore/product/iphone-18-pro",
    product: releasedProduct,
  });
  assert.equal(productSeo.canonicalUrl, "https://appleblueprints.com/product/iphone-18-pro");
  assert.equal(productSeo.ogType, "product");
  assert.equal(productSeo.imageUrl, "https://images.ctfassets.net/example/iphone-18-pro.png");
});

test("product SEO uses the catalog description, image, canonical product URL, and JSON-LD", () => {
  const seo = getRouteSeo({
    pathname: "/buyers-guide/product/iphone-18-pro",
    product: releasedProduct,
  });

  assert.equal(seo.title, getProductDocumentTitle("iPhone 18 Pro"));
  assert.equal(seo.canonicalUrl, "https://appleblueprints.com/product/iphone-18-pro");
  assert.equal(seo.robots, "index,follow,max-image-preview:large");
  assert.equal(seo.imageUrl, "https://images.ctfassets.net/example/iphone-18-pro.png");
  assert.ok(seo.description.length <= 155);
  assert.equal(seo.jsonLd[0]["@type"], "Product");
  assert.equal(seo.jsonLd[0].offers.priceCurrency, "USD");
  assert.equal(seo.jsonLd[0].offers.price, 1199);
  assert.equal(seo.jsonLd[1]["@type"], "BreadcrumbList");
});

test("rumored products omit offer structured data", () => {
  const seo = getRouteSeo({
    pathname: "/product/iphone-18",
    product: {
      fields: {
        productName: "iPhone 18",
        description: "The iPhone 18 is rumored to launch in early 2027.",
        slug: "iphone-18",
        status: "rumored",
        productLine: "iPhone",
      },
    },
  });

  assert.equal(seo.jsonLd[0].offers, undefined);
  assert.equal(seo.title, "iPhone 18: Release Date, Price, and Features | Apple Blueprints");
});

test("meta descriptions trim at a word boundary near 155 characters", () => {
  const description = trimMetaDescription(
    "The iPhone 18 Pro introduces a 48MP Fusion Main camera with variable aperture, the A20 Pro chip with a next-generation vapor chamber, a smaller Dynamic Island, and Siri AI in iOS 27.",
  );
  assert.ok(description.length <= 155);
  assert.equal(description.includes("iOS 27"), false);
  assert.equal(description.endsWith(" "), false);
});
