import { describe, expect, it } from "vitest";
import { isOrderInStatusSection, mergeUniqueOrdersById, reachedStatusesFromHistory } from "./order-status-history";

describe("order status history sections", () => {
  it("includes a served order in every status it reached", () => {
    const history = [
      { toStatus: "pending" },
      { toStatus: "accepted" },
      { toStatus: "preparing" },
      { toStatus: "ready" },
      { toStatus: "served" },
    ];
    const reached = reachedStatusesFromHistory("served", history);

    for (const status of ["pending", "accepted", "preparing", "ready", "served"]) {
      expect(isOrderInStatusSection("served", reached, status)).toBe(true);
    }
  });

  it("does not include an order in stages it never reached", () => {
    const reached = reachedStatusesFromHistory("accepted", [
      { toStatus: "pending" },
      { toStatus: "accepted" },
    ]);
    expect(isOrderInStatusSection("accepted", reached, "preparing")).toBe(false);
    expect(isOrderInStatusSection("accepted", reached, "ready")).toBe(false);
  });

  it("retains previous stages for cancelled orders", () => {
    const reached = reachedStatusesFromHistory("cancelled", [
      { toStatus: "pending" },
      { toStatus: "accepted" },
      { toStatus: "preparing" },
      { toStatus: "cancelled" },
    ]);
    expect(isOrderInStatusSection("cancelled", reached, "pending")).toBe(true);
    expect(isOrderInStatusSection("cancelled", reached, "accepted")).toBe(true);
    expect(isOrderInStatusSection("cancelled", reached, "preparing")).toBe(true);
    expect(isOrderInStatusSection("cancelled", reached, "ready")).toBe(false);
    expect(isOrderInStatusSection("cancelled", reached, "cancelled")).toBe(true);
  });

  it("uses fromStatus and toStatus for timestamp-derived reached stages", () => {
    const reached = reachedStatusesFromHistory("preparing", [
      { fromStatus: "accepted", toStatus: "preparing" },
    ]);
    expect(reached).toEqual(expect.arrayContaining(["accepted", "preparing"]));
  });

  it("deduplicates accumulated pages while preserving page order", () => {
    expect(mergeUniqueOrdersById([
      { id: "a", page: 1 },
      { id: "b", page: 1 },
      { id: "a", page: 2 },
      { id: "c", page: 2 },
    ])).toEqual([
      { id: "a", page: 1 },
      { id: "b", page: 1 },
      { id: "c", page: 2 },
    ]);
  });
});
