#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import {
  PRICE_CHECK_SOURCES,
  buildReports,
  compareProductPrices,
  detectFetchAnomaly,
  detectPriceAnomalies,
  getContentfulConfig,
  helpText,
  parseApplePricePage,
  parseArgs,
  summarizeStatus,
} from "./price-check-lib.mjs";
import { DEFAULT_SNAPSHOT_PATH, getSnapshotProducts, readCatalogSnapshot } from "./read-catalog-snapshot.js";

const USER_AGENT =
  "Mozilla/5.0 (compatible; AppleBlueprintsPriceCheck/1.0; +https://appleblueprints.com/) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";

async function fetchCurrentProducts(config, fetchImpl = fetch) {
  if (config.deliveryToken) {
    const url = new URL(`https://cdn.contentful.com/spaces/${config.space}/environments/${config.environment}/entries`);
    url.searchParams.set("content_type", "product");
    url.searchParams.set("limit", "1000");
    const response = await fetchImpl(url, { headers: { Authorization: `Bearer ${config.deliveryToken}` } });
    if (!response.ok) {
      throw new Error(`Contentful Delivery API request failed with ${response.status}`);
    }
    const data = await response.json();
    return data.items ?? [];
  }

  const url = new URL(`https://api.contentful.com/spaces/${config.space}/environments/${config.environment}/entries`);
  url.searchParams.set("content_type", "product");
  url.searchParams.set("limit", "1000");
  const response = await fetchImpl(url, { headers: { Authorization: `Bearer ${config.managementToken}` } });
  if (!response.ok) {
    throw new Error(`Contentful Management API request failed with ${response.status}`);
  }
  const data = await response.json();
  return (data.items ?? []).map((item) => ({
    ...item,
    fields: Object.fromEntries(
      Object.entries(item.fields ?? {}).map(([key, value]) => [
        key,
        value && typeof value === "object" && "en-US" in value ? value["en-US"] : value,
      ]),
    ),
  }));
}

export async function loadCatalogProducts({
  source = "snapshot",
  env = process.env,
  fetchImpl = fetch,
  snapshotPath = DEFAULT_SNAPSHOT_PATH,
  readSnapshot = readCatalogSnapshot,
} = {}) {
  if (!PRICE_CHECK_SOURCES.has(source)) {
    throw new Error(`Unknown price-check source "${source}". Use snapshot or contentful.`);
  }

  if (source === "contentful") {
    const config = getContentfulConfig(env);
    if (!config) {
      return {
        skipped: true,
        skipReason: "Contentful credentials are not configured",
        source,
        entries: [],
      };
    }
    return {
      skipped: false,
      source,
      entries: await fetchCurrentProducts(config, fetchImpl),
    };
  }

  const snapshot = await readSnapshot(snapshotPath);
  return {
    skipped: false,
    source: "snapshot",
    snapshotPath,
    entries: getSnapshotProducts(snapshot),
  };
}

async function fetchApplePage(url, fetchImpl = fetch) {
  const response = await fetchImpl(url, {
    redirect: "follow",
    headers: {
      "User-Agent": USER_AGENT,
      "Accept-Language": "en-US,en;q=0.9",
      Accept: "text/html,application/xhtml+xml",
    },
  });
  const html = await response.text();
  return {
    status: response.status,
    finalUrl: response.url || url,
    redirected: Boolean(response.redirected) || (response.url && response.url !== url),
    html,
  };
}

export async function runPriceCheck({
  env = process.env,
  argv = process.argv.slice(2),
  fetchImpl = fetch,
  now = new Date(),
  writeReports = true,
  snapshotPath = DEFAULT_SNAPSHOT_PATH,
  readSnapshot = readCatalogSnapshot,
} = {}) {
  const args = parseArgs(argv);
  if (args.help) {
    return { help: helpText(), exitCode: 0 };
  }

  const checkedAt = now.toISOString();
  const catalog = await loadCatalogProducts({
    source: args.source,
    env,
    fetchImpl,
    snapshotPath,
    readSnapshot,
  });

  if (catalog.skipped) {
    const result = {
      mode: "dry-run",
      source: catalog.source,
      checkedAt,
      status: "skipped",
      skipReason: catalog.skipReason,
      summary: { currentProducts: 0, matched: 0, mismatches: 0, anomalies: 0, skipped: 1 },
      products: [],
    };
    const reports = buildReports(result);
    if (writeReports) {
      await writeFile(args.reportJson, reports.json);
      await writeFile(args.reportMd, reports.markdown);
    }
    return { result, reports, exitCode: 0 };
  }

  const entries = catalog.entries;
  const currentProducts = entries.filter((entry) => entry.fields?.availability === "current");
  const pageCache = new Map();
  const products = [];

  for (const entry of currentProducts) {
    const fields = entry.fields ?? {};
    const record = {
      id: entry.sys?.id ?? fields.slug,
      slug: fields.slug,
      name: fields.productName,
      priceSourceUrl: fields.priceSourceUrl || null,
      contentfulCurrent: fields.currentPriceUsd ?? fields.startingPrice ?? null,
      contentfulCarrier: fields.carrierActivatedPriceUsd ?? null,
      launchPriceUsd: fields.launchPriceUsd ?? null,
      liveCurrent: null,
      liveCarrier: null,
      mismatches: [],
      anomalies: [],
      result: "matched",
    };

    try {
      if (!fields.priceSourceUrl) {
        record.anomalies.push("Current product is missing priceSourceUrl");
      } else {
        if (!pageCache.has(fields.priceSourceUrl)) {
          pageCache.set(fields.priceSourceUrl, await fetchApplePage(fields.priceSourceUrl, fetchImpl));
        }
        const page = pageCache.get(fields.priceSourceUrl);
        const fetchAnomaly = detectFetchAnomaly({
          requestedUrl: fields.priceSourceUrl,
          finalUrl: page.finalUrl,
          status: page.status,
          redirected: page.redirected,
        });
        if (fetchAnomaly) {
          record.anomalies.push(fetchAnomaly);
        } else {
          const live = parseApplePricePage(page.html, fields);
          record.liveCurrent = live.standardPriceUsd;
          record.liveCarrier = live.carrierActivatedPriceUsd;
          const comparison = compareProductPrices(fields, live);
          record.mismatches = comparison.mismatches;
          record.anomalies.push(
            ...detectPriceAnomalies({
              contentfulPrice: record.contentfulCurrent,
              livePrice: live.standardPriceUsd,
              conflicts: live.conflicts,
            }),
          );
        }
      }
    } catch (error) {
      record.anomalies.push(`Failed to check Apple price: ${error.message}`);
    }

    if (record.anomalies.length > 0) {
      record.result = "anomaly";
    } else if (record.mismatches.length > 0) {
      record.result = "mismatch";
    }

    products.push(record);
  }

  const summary = {
    currentProducts: products.length,
    matched: products.filter((product) => product.result === "matched").length,
    mismatches: products.filter((product) => product.mismatches.length > 0).length,
    anomalies: products.filter((product) => product.anomalies.length > 0).length,
    skipped: 0,
  };
  const { status, exitCode } = summarizeStatus({
    skipped: false,
    mismatches: summary.mismatches,
    anomalies: summary.anomalies,
  });

  const result = {
    mode: args.apply ? "apply-requested-dry-run-enforced" : "dry-run",
    source: catalog.source,
    checkedAt,
    status,
    summary,
    products,
    notes: [
      catalog.source === "contentful"
        ? "Catalog products were loaded from the Contentful API because --source=contentful was passed."
        : "Catalog products were loaded from src/generated/catalog-data.json. Contentful APIs are not called by default.",
      "Dry-run report mode never writes to Contentful.",
      "launchPriceUsd is immutable and is excluded from every comparison update path.",
    ],
  };

  const reports = buildReports(result);
  if (writeReports) {
    await writeFile(args.reportJson, reports.json);
    await writeFile(args.reportMd, reports.markdown);
  }

  return { result, reports, exitCode };
}

const isDirectRun = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  const outcome = await runPriceCheck();
  if (outcome.help) {
    process.stdout.write(outcome.help);
    process.exit(0);
  }

  process.stdout.write(`${outcome.reports.markdown}\n`);
  process.stdout.write(
    `Price check ${outcome.result.status}: ${outcome.result.summary.matched} matched, ${outcome.result.summary.mismatches} mismatches, ${outcome.result.summary.anomalies} anomalies.\n`,
  );
  process.exit(outcome.exitCode);
}
