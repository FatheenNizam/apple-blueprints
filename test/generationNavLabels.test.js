import assert from "node:assert/strict";
import test from "node:test";
import { getGenerationNavAccessibleName } from "../src/generationNavLabels.js";

test("generation nav accessible names keep the target product and year", () => {
  assert.equal(
    getGenerationNavAccessibleName("previous", {
      fields: { productName: "Mac mini (M4 Pro)", releasedDate: "2024-11-08T00:00:00Z" },
    }),
    "Previous model: Mac mini (M4 Pro) (2024)",
  );
  assert.equal(
    getGenerationNavAccessibleName("next", {
      fields: { productName: "iPhone 20 Pro", releasedDate: "2027-09-17T00:00:00Z" },
    }),
    "Next model: iPhone 20 Pro (2027)",
  );
});
