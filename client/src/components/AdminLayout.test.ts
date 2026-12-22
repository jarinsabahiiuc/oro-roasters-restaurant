import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("admin layout", () => {
  it("uses fixed viewport sidebar and independently scrolling main content", () => {
    const source = readFileSync(resolve(process.cwd(), "client/src/components/AdminLayout.tsx"), "utf8");
    expect(source).toContain('fixed inset-y-0 left-0');
    expect(source).toContain("overflow-y-auto p-4 md:p-8");
    expect(source).toContain("md:ml-60");
  });

  it("places account controls above navigation", () => {
    const source = readFileSync(resolve(process.cwd(), "client/src/components/AdminLayout.tsx"), "utf8");
    const accountIndex = source.indexOf("border-b border-primary-foreground/10 px-3 py-2");
    const navIndex = source.indexOf("<nav");
    expect(accountIndex).toBeGreaterThan(-1);
    expect(navIndex).toBeGreaterThan(accountIndex);
  });
});
