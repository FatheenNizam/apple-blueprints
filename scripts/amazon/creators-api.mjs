// Minimal Amazon Creators API client (no dependencies).
// Docs: https://affiliate-program.amazon.com/creatorsapi/docs/
const API = "https://creatorsapi.amazon/catalog/v1";
const TOKEN_URLS = {
  "3.1": "https://api.amazon.com/auth/o2/token",
  "3.2": "https://api.amazon.co.uk/auth/o2/token",
  "3.3": "https://api.amazon.co.jp/auth/o2/token",
};
const MARKETPLACE = "www.amazon.com";

export const RESOURCES = [
  "itemInfo.title",
  "itemInfo.byLineInfo",
  "itemInfo.productInfo",
  "offersV2.listings.availability",
  "offersV2.listings.condition",
  "offersV2.listings.dealDetails",
  "offersV2.listings.isBuyBoxWinner",
  "offersV2.listings.merchantInfo",
  "offersV2.listings.price",
];

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

export function createClient({ clientId, clientSecret, version = "3.1", partnerTag, fetchImpl = fetch, pause = sleep }) {
  let token;

  async function getToken() {
    if (token) return token;
    const url = TOKEN_URLS[version];
    if (!url) throw new Error(`Unsupported credential version ${version} (expected 3.1, 3.2 or 3.3).`);
    const response = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grant_type: "client_credentials",
        client_id: clientId,
        client_secret: clientSecret,
        scope: "creatorsapi::default",
      }),
    });
    // Never print the response body: it can echo credentials.
    if (!response.ok) throw new Error(`Amazon sign-in failed (HTTP ${response.status}). Check the credential secrets.`);
    token = (await response.json()).access_token;
    return token;
  }

  async function call(operation, body) {
    for (let attempt = 0; ; attempt += 1) {
      // New accounts are limited to 1 request per second.
      await pause(1100);
      const response = await fetchImpl(`${API}/${operation}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await getToken()}`,
          "x-marketplace": MARKETPLACE,
        },
        body: JSON.stringify({ ...body, marketplace: MARKETPLACE, partnerTag }),
      });
      if (response.ok) return response.json();
      if ((response.status === 429 || response.status >= 500) && attempt < 4) {
        await pause(2000 * 2 ** attempt);
        continue;
      }
      const detail = await response.json().catch(() => ({}));
      // A search with no matches is reported as an error by some responses.
      if (operation === "searchItems" && response.status === 404) return { searchResult: { items: [] } };
      throw new Error(`Amazon ${operation} failed (HTTP ${response.status} ${detail.reason || detail.type || ""}).`);
    }
  }

  return {
    async search(productName) {
      const name = productName.replace(/\s*\/\s*/g, " ");
      const data = await call("searchItems", {
        keywords: name.startsWith("Apple ") ? name : `Apple ${name}`,
        brand: "Apple",
        condition: "New",
        // "More than" this percentage, so 4 keeps exact 5% discounts.
        minSavingPercent: 4,
        itemCount: 10,
        resources: RESOURCES,
      });
      return data.searchResult?.items ?? [];
    },
    async getItems(asins) {
      const items = [];
      for (let index = 0; index < asins.length; index += 10) {
        const data = await call("getItems", {
          itemIds: asins.slice(index, index + 10),
          itemIdType: "ASIN",
          resources: RESOURCES,
        });
        // Amazon's docs spell the wrapper both ways.
        const wrapper = data.itemsResult ?? data.itemResults;
        if (!wrapper && !data.errors) throw new Error("Amazon getItems returned an unexpected shape.");
        items.push(...(wrapper?.items ?? []));
      }
      return items;
    },
  };
}
