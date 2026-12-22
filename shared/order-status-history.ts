export const STATUS_SECTION_NAMES = ["pending", "accepted", "preparing", "ready", "served", "cancelled"] as const;

export function isOrderInStatusSection(
  currentStatus: string,
  reachedStatuses: readonly string[],
  section: string,
) {
  return currentStatus === section || reachedStatuses.includes(section);
}

export function reachedStatusesFromHistory(
  currentStatus: string,
  history: readonly { fromStatus?: string | null; toStatus: string }[],
) {
  const statuses = new Set<string>();
  for (const entry of history) {
    if (entry.fromStatus) statuses.add(entry.fromStatus);
    statuses.add(entry.toStatus);
  }
  statuses.add(currentStatus);
  return [...statuses];
}

export function mergeUniqueOrdersById<T extends { id: string }>(orders: readonly T[]) {
  const seen = new Set<string>();
  return orders.filter((order) => {
    if (seen.has(order.id)) return false;
    seen.add(order.id);
    return true;
  });
}
