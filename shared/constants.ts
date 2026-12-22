// Shared client/server constants.

export function sessionCookieName(slug: string): string {
  return `app_session_${slug}`;
}

export const USER_ROLES = ["user", "admin", "super_admin", "manager", "cashier", "kitchen"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const STAFF_ROLES: UserRole[] = ["super_admin", "manager", "cashier", "kitchen"];
export const MANAGER_ROLES: UserRole[] = ["super_admin", "manager"];

export const ORDER_STATUSES = ["pending", "accepted", "preparing", "ready", "served", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ["counter", "online", "bkash", "nagad", "card"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const TRPC_MAX_BATCH_SIZE = 10;
