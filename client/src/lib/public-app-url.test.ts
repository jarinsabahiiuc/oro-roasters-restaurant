import { describe, expect, it } from "vitest";
import { publicAppUrl } from "./public-app-url";

describe("public application QR URLs", () => {
  it("uses the configured public base and normalizes slashes", () => {
    expect(publicAppUrl("https://orders.example.com/", "https://preview.invalid/t/token", "/t/token"))
      .toBe("https://orders.example.com/t/token");
  });

  it("falls back to the platform public URL when no override is configured", () => {
    expect(publicAppUrl(undefined, "https://preview.invalid/qr", "/qr"))
      .toBe("https://preview.invalid/qr");
  });

  it("can build a LAN individual-table URL", () => {
    expect(publicAppUrl("http://192.168.10.217:3000", "http://localhost:3000/t/token", "/t/token"))
      .toBe("http://192.168.10.217:3000/t/token");
  });
});
