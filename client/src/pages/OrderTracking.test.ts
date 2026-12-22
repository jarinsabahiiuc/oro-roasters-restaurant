import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("order tracking access-token handling", () => {
  it("does not enable tracking queries for invalid token shapes", () => {
    const source = readFileSync(resolve(process.cwd(), "client/src/pages/OrderTracking.tsx"), "utf8");
    expect(source).toContain("accessToken.length >= 32 && accessToken.length <= 128");
    expect(source).toContain("Boolean(orderNumber && hasValidAccessTokenShape)");
  });
});
