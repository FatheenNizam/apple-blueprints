#!/usr/bin/env node
// Read-only check of the live site: every sitemap page, a missing page, deal freshness
// and the latest run of each scheduled job. Exits 1 when something needs attention.
const SITE = process.env.SITE_URL || "https://appleblueprints.com";
const REPO = process.env.GITHUB_REPOSITORY || "FatheenNizam/apple-blueprints";
const MAX_DEAL_AGE_HOURS = 36;
const WORKFLOWS = ["apple-news-bot.yml", "deals-sync.yml", "price-check.yml"];
const problems = [];

async function get(url, headers = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
      if (response.status < 500 || attempt === 3) return response;
    } catch (error) {
      if (attempt === 3) return { status: error.message, ok: false, text: async () => "" };
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 3000));
  }
}

const sitemap = await get(`${SITE}/sitemap.xml`);
const urls = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (!urls.length) problems.push(`Sitemap is unreadable (${sitemap.status})`);

for (let i = 0; i < urls.length; i += 8) {
  await Promise.all(
    urls.slice(i, i + 8).map(async (url) => {
      const page = await get(url);
      if (page.status !== 200) problems.push(`${url} returned ${page.status}`);
    }),
  );
}

const missing = await get(`${SITE}/health-check-missing-page`);
if (missing.status !== 404) problems.push(`Unknown pages return ${missing.status}, expected 404`);

const deals = await get(`${SITE}/deals-data.json`);
if (deals.ok) {
  const { generatedAt } = JSON.parse(await deals.text());
  const hours = (Date.now() - Date.parse(generatedAt)) / 36e5;
  if (!(hours <= MAX_DEAL_AGE_HOURS)) problems.push(`Deals were last updated ${generatedAt}`);
} else {
  problems.push(`Deals data returned ${deals.status}`);
}

const auth = process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {};
for (const file of WORKFLOWS) {
  const response = await get(
    `https://api.github.com/repos/${REPO}/actions/workflows/${file}/runs?status=completed&per_page=1`,
    auth,
  );
  const run = response.ok ? JSON.parse(await response.text()).workflow_runs[0] : null;
  if (!run) problems.push(`${file}: could not read the last run (${response.status})`);
  else if (run.conclusion !== "success") problems.push(`${file}: last run ${run.conclusion} ${run.html_url}`);
  else if (Date.now() - Date.parse(run.created_at) > 36 * 36e5)
    problems.push(`${file}: no run since ${run.created_at}`);
}

console.log(`Checked ${urls.length} pages.`);
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("All healthy.");
