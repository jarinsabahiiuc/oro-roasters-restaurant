import { describe, expect, it, vi } from "vitest";
import { TRPCError } from "@trpc/server";
import { makeCaller } from "./_core/test-caller";

// Full rationale for what gets mocked below (and why ./_core/trpc doesn't
// need to be) lives on server/_core/test-caller.ts, next to makeCaller â€”
// mock every _core module routers.ts touches.
vi.mock("./_core/auth", () => {
  class AuthError extends Error {}
  return {
    authProvider: () => ({ login: vi.fn(), logout: vi.fn(), getSession: vi.fn() }),
    registerLocalUser: vi.fn(),
    AuthError,
    EmailTakenError: class EmailTakenError extends AuthError {},
  };
});

vi.mock("./_core/storage", () => ({
  storageCommit: vi.fn(),
  storageDeleteOwned: vi.fn(),
  storageListByOwner: vi.fn(),
  storagePutUrl: vi.fn(),
  StorageError: class StorageError extends Error {
    code: string;
    constructor(message: string, code: string) {
      super(message);
      this.code = code;
    }
  },
}));

vi.mock("./db", () => {
  class DomainError extends Error {
    code: string;
    constructor(code: string, message: string) {
      super(message);
      this.code = code;
    }
  }
  return {
    DomainError,
    listItemsByOwner: vi.fn(),
    createItem: vi.fn(),
    deleteItem: vi.fn(),
    createOrder: vi.fn(),
    updateOrderStatus: vi.fn(),
    writeAudit: vi.fn(),
    listOrders: vi.fn(),
    listOrderHistory: vi.fn(),
    getOrderDetail: vi.fn(),
    listServiceRequests: vi.fn(),
    resolveServiceRequest: vi.fn(),
    reviewCancellationRequest: vi.fn(),
    submitFeedback: vi.fn(),
    createServiceRequest: vi.fn(),
    listPayments: vi.fn(),
    verifyWalletPayment: vi.fn(),
    rejectWalletPayment: vi.fn(),
    markCounterPaid: vi.fn(),
    refundPayment: vi.fn(),
    listCategories: vi.fn(),
    upsertCategory: vi.fn(),
    deleteCategory: vi.fn(),
    listMenuItems: vi.fn(),
    getMenuItemById: vi.fn(),
    getMenuItemBySlug: vi.fn(),
    upsertMenuItem: vi.fn(),
    deleteMenuItem: vi.fn(),
    replaceItemOptions: vi.fn(),
    listGallery: vi.fn(),
    countGallery: vi.fn(),
    upsertGalleryImage: vi.fn(),
    deleteGalleryImage: vi.fn(),
    listMenuItemsWithOptions: vi.fn(),
    reorderMenuItems: vi.fn(),
    reorderGalleryImages: vi.fn(),
    reorderCategories: vi.fn(),
    getSiteContent: vi.fn(),
    setSiteContent: vi.fn(),
    listActiveOffers: vi.fn(),
    upsertOffer: vi.fn(),
    deleteOffer: vi.fn(),
    listCustomers: vi.fn(),
    listIngredients: vi.fn(),
    upsertIngredient: vi.fn(),
    recordInventoryTransaction: vi.fn(),
    listInventoryTransactions: vi.fn(),
    listRecipes: vi.fn(),
    upsertRecipe: vi.fn(),
    deleteRecipe: vi.fn(),
    getDashboard: vi.fn(),
    getSalesReport: vi.fn(),
    listAuditLogs: vi.fn(),
    listStaff: vi.fn(),
    updateStaffRole: vi.fn(),
    getSetting: vi.fn(),
    setSetting: vi.fn(),
    listTables: vi.fn(),
    listActiveTables: vi.fn(),
    getActiveTableById: vi.fn(),
    createTable: vi.fn(),
    updateTable: vi.fn(),
    regenerateTableToken: vi.fn(),
    resolveTableToken: vi.fn(),
  };
});

const { sanitizeBasename } = await import("./routers");
const { storageDeleteOwned, StorageError } = await import("./_core/storage");
const { listPayments, verifyWalletPayment, rejectWalletPayment } = await import("./db");
const { registerLocalUser, EmailTakenError } = await import("./_core/auth");

// C1c: uploadUrl's key is `${uuid}-${sanitizeBasename(name)}`. The uuid prefix
// only makes the key unguessable if the REST of the key isn't
// attacker-controlled â€” sanitizeBasename is what stops a caller-supplied
// `name` like "/../report.pdf" from steering path segments into someone
// else's key (which canonicalKey in storage.ts would then reject outright,
// but the point of sanitizing here is to never construct that key at all).
describe("tables shared QR entry", () => {
  it("lists only active-table fields without exposing QR tokens", async () => {
    vi.mocked(db.listActiveTables).mockResolvedValueOnce([
      { id: "11111111-1111-4111-8111-111111111111", tableNumber: "01", label: "Window" },
    ] as never);

    const caller = makeCaller({ c: {} as never, db: {} as never, user: null });
    const result = await caller.tables.available();

    expect(result).toEqual([
      { id: "11111111-1111-4111-8111-111111111111", tableNumber: "01", label: "Window" },
    ]);
    expect(JSON.stringify(result)).not.toContain("qrToken");
  });

  it("returns the selected active table token only after selection", async () => {
    vi.mocked(db.getActiveTableById).mockResolvedValueOnce({
      id: "11111111-1111-4111-8111-111111111111",
      tableNumber: "01",
      label: "Window",
      qrToken: "active-table-token-123456789",
    } as never);

    const caller = makeCaller({ c: {} as never, db: {} as never, user: null });
    const result = await caller.tables.select({ id: "11111111-1111-4111-8111-111111111111" });

    expect(result).toEqual({
      token: "active-table-token-123456789",
      tableNumber: "01",
      label: "Window",
    });
  });

  it("rejects an inactive or unknown selected table", async () => {
    vi.mocked(db.getActiveTableById).mockResolvedValueOnce(null as never);

    const caller = makeCaller({ c: {} as never, db: {} as never, user: null });
    const error = await caller.tables
      .select({ id: "11111111-1111-4111-8111-111111111111" })
      .catch((e) => e);

    expect(error).toBeInstanceOf(TRPCError);
    expect((error as TRPCError).code).toBe("NOT_FOUND");
  });
});

describe("sanitizeBasename", () => {
  it("passes a normal filename through unchanged", () => {
    expect(sanitizeBasename("report.pdf")).toBe("report.pdf");
  });

  it("takes only the last path segment, dropping any directory traversal", () => {
    expect(sanitizeBasename("/../report.pdf")).toBe("report.pdf");
    expect(sanitizeBasename("a/b/../evil.png")).toBe("evil.png");
    expect(sanitizeBasename("../../etc/passwd")).toBe("passwd");
  });

  it("strips characters outside [A-Za-z0-9._-]", () => {
    expect(sanitizeBasename("my file (final)!.png")).toBe("myfilefinal.png");
    expect(sanitizeBasename("hÃ©llo.png")).toBe("hllo.png");
  });

  it("collapses leading dots so a bare '.' or '..' basename can't survive", () => {
    expect(sanitizeBasename("..")).toBe("upload");
    expect(sanitizeBasename(".")).toBe("upload");
    // "upload.hidden", not "hidden": the leading dots are still gone (that is
    // the security property), but the last dot is now read as the extension
    // separator rather than deleted along with them.
    expect(sanitizeBasename("...hidden")).toBe("upload.hidden");
  });

  // Regression (observed 2026-08, published app gallery-app-gpkd51ak): a file
  // named é£Žæ™¯.png landed in storage as "<uuid>-png" â€” no dot, no extension.
  // Two rules compounded. The allowlist is ASCII-only, so a stem written
  // entirely in CJK is deleted, leaving ".png"; the leading-dot strip that
  // follows then ate the dot, because by that point the only dot left in the
  // string is the extension separator, not a dotfile prefix.
  //
  // The trigger is a stem with NO surviving ASCII, which is the common case for
  // Chinese/Japanese/Korean filenames â€” "å¾®ä¿¡å›¾ç‰‡_2026.png" was always fine,
  // because "_2026" survives and keeps a stem in front of the dot. That is why
  // this went unnoticed.
  it("keeps the extension when the stem is entirely non-ASCII", () => {
    expect(sanitizeBasename("é£Žæ™¯.png")).toBe("upload.png");
    expect(sanitizeBasename("æ—¥æœ¬èªž.jpeg")).toBe("upload.jpeg");
    expect(sanitizeBasename("í•œê¸€.png")).toBe("upload.png");
    expect(sanitizeBasename("ç›¸å†Œ/é£Žæ™¯.png")).toBe("upload.png");
  });

  it("keeps the extension on names that already sanitized cleanly", () => {
    expect(sanitizeBasename("å¾®ä¿¡å›¾ç‰‡_2026.png")).toBe("_2026.png");
    expect(sanitizeBasename("IMG_1234.PNG")).toBe("IMG_1234.PNG");
    expect(sanitizeBasename("archive.tar.gz")).toBe("archive.tar.gz");
  });

  // A dotfile has no extension to preserve â€” the whole name is the stem.
  it("treats a leading-dot name as a stem, not as a bare extension", () => {
    expect(sanitizeBasename(".png")).toBe("png");
    expect(sanitizeBasename(".gitignore")).toBe("gitignore");
  });

  // The key is `${uuid}-${basename}`, so a "/" or "\\" surviving here would
  // steer path segments; an over-long extension would pad the key for no gain.
  it("never emits a path separator, and caps the extension", () => {
    expect(sanitizeBasename("C:\\photos\\é£Žæ™¯.png")).toBe("upload.png");
    expect(sanitizeBasename("x." + "a".repeat(40))).toBe("x." + "a".repeat(10));
  });

  it("falls back to a constant when nothing survives sanitization", () => {
    expect(sanitizeBasename("???")).toBe("upload");
    expect(sanitizeBasename("")).toBe("upload");
    expect(sanitizeBasename("///")).toBe("upload");
  });
});

// C1d (regression): storageDeleteOwned runs the key through canonicalKey,
// which throws StorageError("forbidden") for a malformed key (e.g. a
// "../"-traversal segment) BEFORE any db/network access. files.remove had no
// try/catch, so that throw used to escape as a raw StorageError, which tRPC
// wraps as an opaque INTERNAL_SERVER_ERROR (500) for what is plainly bad
// client input. Exercise the real router (only auth/storage/db are mocked â€”
// ./_core/trpc is real) via makeCaller so this asserts the actual error the
// client would receive, not a re-implementation of the mapping.
describe("files.remove", () => {
  it("maps a malformed key (StorageError forbidden) to TRPCError BAD_REQUEST, not a raw throw", async () => {
    vi.mocked(storageDeleteOwned).mockRejectedValueOnce(
      new StorageError("unsafe storage key (diverges from platform normalization): ../evil.pdf", "forbidden"),
    );
    const caller = makeCaller({
      c: {} as never,
      db: {} as never,
      user: { id: "user-1" } as never,
    });

    const err = await caller.files.remove({ key: "../evil.pdf" }).catch((e) => e);

    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("BAD_REQUEST");
  });
});

// Regression (observed 2026-08-26, published app): signing up twice with the
// same email answered 500 INTERNAL_SERVER_ERROR whose message was the raw
// Drizzle failure â€” the INSERT statement plus every bound param, bcrypt hash
// included â€” which the signup form then printed at the user. The mapping now
// hangs off a type (EmailTakenError from _core/auth), not a regex over a
// driver-specific message.
describe("auth.signup", () => {
  const anonymous = { c: {} as never, db: {} as never, user: null };

  it("maps an already-registered email to TRPCError CONFLICT, not a 500", async () => {
    vi.mocked(registerLocalUser).mockRejectedValueOnce(
      new EmailTakenError("That email is already registered â€” try logging in instead."),
    );
    const caller = makeCaller(anonymous);

    const err = await caller.auth
      .signup({ email: "asce1885@gmail.com", password: "hunter2hunter2", name: "asce" })
      .catch((e) => e);

    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("CONFLICT");
    expect((err as TRPCError).message).toMatch(/already registered/i);
    expect((err as TRPCError).message).not.toMatch(/insert into|Failed query|params:|\$2b\$/);
  });
});

// â”€â”€ ORO Roasters business rules â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const db = await import("./db");

describe("orders.create", () => {
  it("rejects an order without a valid table token", async () => {
    vi.mocked(db.createOrder).mockRejectedValueOnce(new db.DomainError("BAD_REQUEST", "This table QR code is not valid or has been deactivated."));
    const caller = makeCaller({ c: {} as never, db: {} as never, user: null });
    const err = await caller.orders
      .create({
        checkoutAttemptKey: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        paymentAccessToken: "a".repeat(64),
        qrToken: "invalid-token-123",
        customerName: "Test Customer",
        customerPhone: "01712345678",
        lines: [{ menuItemId: "22222222-2222-4222-8222-222222222201", addonIds: [], quantity: 1 }],
        paymentMethod: "counter",
      })
      .catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("BAD_REQUEST");
  });

  it("does not accept a client-supplied price â€” totals come from the server", async () => {
    vi.mocked(db.createOrder).mockResolvedValueOnce({ orderId: "11111111-1111-4111-8111-111111111111", orderNumber: "ORO-TEST", total: 33600 });
    const caller = makeCaller({ c: {} as never, db: {} as never, user: null });
    const res = await caller.orders.create({
      checkoutAttemptKey: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      paymentAccessToken: "b".repeat(64),
      qrToken: "orotbl01a7f3c9d2e4b6a8c0d1e2f3a4b5c6",
      customerName: "Test Customer",
      customerPhone: "01712345678",
      lines: [{ menuItemId: "22222222-2222-4222-8222-222222222201", addonIds: [], quantity: 1 }],
      paymentMethod: "counter",
    });
    expect(res.total).toBe(33600);
    const arg = vi.mocked(db.createOrder).mock.calls.at(-1)?.[0] as Record<string, unknown>;
    expect(arg).not.toHaveProperty("total");
    expect(arg).not.toHaveProperty("price");
    expect(arg.checkoutAttemptKey).toBe("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
  });

  it("allows a direct website order without a table", async () => {
    vi.mocked(db.createOrder).mockResolvedValueOnce({ orderId: "44444444-4444-4444-8444-444444444444", orderNumber: "ORO-DIRECT", total: 16800 });
    const caller = makeCaller({ c: {} as never, db: {} as never, user: null });
    const res = await caller.orders.create({
      checkoutAttemptKey: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      paymentAccessToken: "d".repeat(64),
      customerName: "Direct Customer",
      customerPhone: "01712345678",
      lines: [{ menuItemId: "22222222-2222-4222-8222-222222222201", addonIds: [], quantity: 1 }],
      paymentMethod: "counter",
    });
    expect(res.orderNumber).toBe("ORO-DIRECT");
    expect(db.createOrder).toHaveBeenCalledWith(expect.not.objectContaining({ qrToken: expect.anything() }));
  });

  it("rejects missing mandatory customer fields", async () => {
    const caller = makeCaller({ c: {} as never, db: {} as never, user: null });
    const err = await caller.orders.create({
      checkoutAttemptKey: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
      paymentAccessToken: "e".repeat(64),
      customerName: " ",
      customerPhone: "",
      lines: [{ menuItemId: "22222222-2222-4222-8222-222222222201", addonIds: [], quantity: 1 }],
      paymentMethod: "counter",
    }).catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
  });
});

describe("orders.serviceRequest", () => {
  it("accepts a cancellation request", async () => {
    vi.mocked(db.createServiceRequest).mockResolvedValueOnce({ id: "33333333-3333-4333-8333-333333333333" } as never);
    const caller = makeCaller({ c: {} as never, db: {} as never, user: null });
    const res = await caller.orders.serviceRequest({
      qrToken: "orotbl01a7f3c9d2e4b6a8c0d1e2f3a4b5c6",
      type: "request_cancellation",
      orderId: "11111111-1111-4111-8111-111111111111",
    });
    expect(res.id).toBe("33333333-3333-4333-8333-333333333333");
    expect(db.createServiceRequest).toHaveBeenCalledWith({
      qrToken: "orotbl01a7f3c9d2e4b6a8c0d1e2f3a4b5c6",
      type: "request_cancellation",
      orderId: "11111111-1111-4111-8111-111111111111",
    });
  });

  it("allows staff to review cancellation requests", async () => {
    vi.mocked(db.reviewCancellationRequest).mockResolvedValueOnce({ id: "33333333-3333-4333-8333-333333333333", status: "approved" } as never);
    const caller = makeCaller({ c: {} as never, db: {} as never, user: { id: "u2", role: "manager" } as never });
    const res = await caller.orders.resolveServiceRequest({
      id: "33333333-3333-4333-8333-333333333333",
      decision: "approved",
    });
    expect(res.status).toBe("approved");
  });
});

describe("orders.updateStatus", () => {
  it("forbids a non-staff caller from changing order status", async () => {
    const caller = makeCaller({ c: {} as never, db: {} as never, user: { id: "u1", role: "user" } as never });
    const err = await caller.orders.updateStatus({ orderId: "11111111-1111-4111-8111-111111111111", toStatus: "accepted" }).catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("FORBIDDEN");
  });

  it("allows kitchen staff to accept an order", async () => {
    vi.mocked(db.updateOrderStatus).mockResolvedValueOnce({ ok: true, status: "accepted" });
    const caller = makeCaller({ c: {} as never, db: {} as never, user: { id: "u2", role: "kitchen" } as never });
    const res = await caller.orders.updateStatus({ orderId: "11111111-1111-4111-8111-111111111111", toStatus: "accepted" });
    expect(res.status).toBe("accepted");
  });

  it("loads paginated historical order sections for staff", async () => {
    vi.mocked(db.listOrderHistory).mockResolvedValueOnce({
      orders: [{ id: "11111111-1111-4111-8111-111111111111", status: "served" }],
      nextCursor: null,
    } as never);
    const caller = makeCaller({ c: {} as never, db: {} as never, user: { id: "u2", role: "manager" } as never });
    const res = await caller.orders.history({ status: "served", limit: 50 });
    expect(res.orders).toHaveLength(1);
    expect(db.listOrderHistory).toHaveBeenCalledWith({ status: "served", cursor: undefined, limit: 50 });
  });

  it("forbids unauthenticated and customer callers from historical order sections", async () => {
    vi.mocked(db.listOrderHistory).mockClear();
    for (const user of [null, { id: "customer-user", role: "user" }]) {
      const caller = makeCaller({ c: {} as never, db: {} as never, user: user as never });
      const err = await caller.orders.history({ status: "served", limit: 50 }).catch((error) => error);
      expect(err).toBeInstanceOf(TRPCError);
    }
    expect(db.listOrderHistory).not.toHaveBeenCalled();
  });
});

describe("payments", () => {
  it("allows payment staff to reject a wallet payment", async () => {
    vi.mocked(rejectWalletPayment).mockResolvedValueOnce({ ok: true } as never);
    const caller = makeCaller({ c: {} as never, db: {} as never, user: { id: "u-wallet-staff", role: "manager" } as never });
    const result = await caller.payments.rejectWallet({
      paymentId: "11111111-1111-4111-8111-111111111111",
      reason: "Transaction reference not found",
    });
    expect(result).toEqual({ ok: true });
  });

  it("reports online payment as not configured", async () => {
    const caller = makeCaller({ c: {} as never, db: {} as never, user: null });
    const res = await caller.payments.gatewayStatus();
    expect(res.configured).toBe(false);
    expect(res.message).toMatch(/not configured/i);
  });

  it("forbids a cashier from refunding a payment", async () => {
    const caller = makeCaller({ c: {} as never, db: {} as never, user: { id: "u3", role: "cashier" } as never });
    const err = await caller.payments.refund({ paymentId: "11111111-1111-4111-8111-111111111111", reason: "test" }).catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("FORBIDDEN");
  });
  it("allows super_admin, manager, and cashier to list and verify wallet payments", async () => {
    vi.mocked(listPayments).mockResolvedValue([] as never);
    vi.mocked(verifyWalletPayment).mockResolvedValue({ ok: true } as never);

    const paymentId = "11111111-1111-4111-8111-111111111111";
    const roles = ["super_admin", "manager", "cashier"];

    for (const [index, role] of roles.entries()) {
      const userId = `payment-staff-${index}`;
      const caller = makeCaller({
        c: {} as never,
        db: {} as never,
        user: { id: userId, role } as never,
      });

      await caller.payments.list();
      const result = await caller.payments.verifyWallet({ paymentId });

      expect(result).toEqual({ ok: true });
    }

    expect(listPayments).toHaveBeenCalledTimes(3);
    expect(verifyWalletPayment).toHaveBeenCalledTimes(3);
    for (const [index] of roles.entries()) {
      expect(verifyWalletPayment).toHaveBeenCalledWith({
        paymentId,
        userId: `payment-staff-${index}`,
      });
    }
  });

  it("forbids kitchen staff and unauthenticated users from listing or verifying payments", async () => {
    vi.mocked(listPayments).mockClear();
    vi.mocked(verifyWalletPayment).mockClear();

    const paymentId = "11111111-1111-4111-8111-111111111111";
    const users = [
      null,
      { id: "kitchen-user", role: "kitchen" },
    ] as const;

    for (const user of users) {
      const caller = makeCaller({
        c: {} as never,
        db: {} as never,
        user: user as never,
      });
      const expectedCode = user === null ? "UNAUTHORIZED" : "FORBIDDEN";

      const listError = await caller.payments.list().catch((error) => error);
      expect(listError).toBeInstanceOf(TRPCError);
      expect((listError as TRPCError).code).toBe(expectedCode);

      const verifyError = await caller.payments
        .verifyWallet({ paymentId })
        .catch((error) => error);
      expect(verifyError).toBeInstanceOf(TRPCError);
      expect((verifyError as TRPCError).code).toBe(expectedCode);
    }

    expect(listPayments).not.toHaveBeenCalled();
    expect(verifyWalletPayment).not.toHaveBeenCalled();
  });
});

describe("admin access control", () => {
  it("forbids a cashier from admin-only mutations", async () => {
    const caller = makeCaller({ c: {} as never, db: {} as never, user: { id: "u4", role: "cashier" } as never });
    const err = await caller.admin.saveCategory({ name: "Test", slug: "test" }).catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("FORBIDDEN");
  });

  it("forbids a manager from staff role management", async () => {
    const caller = makeCaller({ c: {} as never, db: {} as never, user: { id: "u5", role: "manager" } as never });
    const err = await caller.admin.staff().catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("FORBIDDEN");
  });

  it("forbids a cashier from gallery management", async () => {
    const caller = makeCaller({ c: {} as never, db: {} as never, user: { id: "u6", role: "cashier" } as never });
    const err = await caller.admin.saveGalleryImage({ title: "x", imageUrl: "/x.jpg" }).catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("FORBIDDEN");
  });

  it("allows a manager to save a gallery image with category and featured flag", async () => {
    vi.mocked(db.upsertGalleryImage).mockResolvedValueOnce({ id: "g1" } as never);
    const caller = makeCaller({ c: {} as never, db: {} as never, user: { id: "u7", role: "manager" } as never });
    const res = await caller.admin.saveGalleryImage({ title: "Latte", imageUrl: "/app-storage/x.jpg", category: "Coffee", isFeatured: true });
    expect(res).toEqual({ id: "g1" });
    const arg = vi.mocked(db.upsertGalleryImage).mock.calls.at(-1)?.[0] as Record<string, unknown>;
    expect(arg.category).toBe("Coffee");
    expect(arg.isFeatured).toBe(true);
  });

  it("allows a manager to reorder menu items", async () => {
    vi.mocked(db.reorderMenuItems).mockResolvedValueOnce({ ok: true });
    const caller = makeCaller({ c: {} as never, db: {} as never, user: { id: "u8", role: "manager" } as never });
    const res = await caller.admin.reorderMenu({ ids: ["11111111-1111-4111-8111-111111111111"] });
    expect(res.ok).toBe(true);
  });

  it("forbids a cashier from reordering categories", async () => {
    const caller = makeCaller({ c: {} as never, db: {} as never, user: { id: "u9", role: "cashier" } as never });
    const err = await caller.admin.reorderCategories({ ids: ["11111111-1111-4111-8111-111111111111"] }).catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("FORBIDDEN");
  });
});

