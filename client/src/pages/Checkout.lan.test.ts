import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("LAN checkout identifier generation", () => {
  it("does not depend on crypto.randomUUID", () => {
    const source = readFileSync(resolve(process.cwd(), "client/src/pages/Checkout.tsx"), "utf8");
    expect(source).toContain("typeof crypto.randomUUID");
    expect(source).toContain("crypto.getRandomValues");
  });
});
