import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const files = [
  "client/src/pages/OrderTracking.tsx",
  "client/src/pages/Checkout.tsx",
  "client/src/components/SiteLayout.tsx",
];

describe("customer-facing text encoding", () => {
  it("does not contain known mojibake sequences", () => {
    for (const file of files) {
      const source = readFileSync(resolve(process.cwd(), file), "utf8");
      expect(source, file).not.toMatch(/Ã|â|Â|ðŸ|�/u);
    }
  });

  it("uses correctly encoded receipt symbols", () => {
    const tracking = readFileSync(resolve(process.cwd(), "client/src/pages/OrderTracking.tsx"), "utf8");
    expect(tracking).toContain("×");
    expect(tracking).toContain(" · ");
    expect(tracking).toContain("✓");
    expect(tracking).toContain("−");
    expect(tracking).toContain("“");
    expect(tracking).toContain("”");
  });
});
