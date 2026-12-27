import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("Report an issue renders without an external link icon", async () => {
  const productProfile = await readFile(join(root, "src/ProductProfile.jsx"), "utf8");
  const footer = await readFile(join(root, "src/Footer.jsx"), "utf8");
  const suggestButton = productProfile.match(/<a[\s\S]*?id="suggest-button"[\s\S]*?<\/a>/)?.[0] ?? "";

  assert.match(suggestButton, /<Flag aria-hidden="true" \/>\s*Report an issue/);
  assert.match(suggestButton, /target="_blank"/);
  assert.match(suggestButton, /rel="noopener noreferrer"/);
  assert.doesNotMatch(suggestButton, /ExternalLinkIcon/);
  assert.doesNotMatch(productProfile, /ExternalLinkIcon/);
  assert.match(footer, /isSuggestEdit/);
  assert.match(footer, /opensNewTab && !isSuggestEdit/);
});

test("external link icon uses the shared line weight and larger shared size", async () => {
  const icon = await readFile(join(root, "src/ExternalLinkIcon.jsx"), "utf8");
  const styles = await readFile(join(root, "src/index.scss"), "utf8");
  const iconRule = styles.match(/\.external-link-icon \{[\s\S]*?\n\}/)?.[0] ?? "";

  assert.match(icon, /import \{ ExternalLink \} from "lucide-react"/);
  assert.match(icon, /aria-hidden="true"/);
  assert.match(iconRule, /width: 15px/);
  assert.match(iconRule, /height: 15px/);
  assert.match(iconRule, /stroke-width: 1\.75/);
  assert.match(iconRule, /stroke-linecap: round/);
  assert.doesNotMatch(styles, /\.source-link-icon \{\s*width: 13px/);
  assert.doesNotMatch(styles, /\.product-hero-action \.external-link-icon/);
});
