import { randomUUID, timingSafeEqual } from "node:crypto";
// â”€â”€ AGENT-OWNED: business data-access â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
import { and, asc, desc, eq, gte, ilike, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";
import { createHash } from "node:crypto";
import { atomic, db } from "./_core/db";
import { isUniqueViolation } from "./_core/db-errors";
import {
  auditLogs,
  categories,
  customers,
  feedback,
  galleryImages,
  ingredients,
  inventoryTransactions,
  menuItemAddons,
  menuItemSizes,
  menuItems,
  offers,
  orderItems,
  orderStatusHistory,
  orders,
  payments,
  recipeIngredients,
  recipes,
  serviceRequests,
  settings,
  siteContent,
  tables,
  users,
} from "../drizzle/schema";

export class DomainError extends Error {
  code: "BAD_REQUEST" | "NOT_FOUND" | "CONFLICT" | "FORBIDDEN";
  constructor(code: DomainError["code"], message: string) {
    super(message);
    this.code = code;
  }
}

// â”€â”€ helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function writeAudit(input: {
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  meta?: unknown;
}) {
  await db.insert(auditLogs).values({
    userId: input.userId ?? null,
    action: input.action,
    entity: input.entity,
    entityId: input.entityId ?? null,
    metaJson: (input.meta ?? null) as never,
  });
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const [row] = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
  return (row?.valueJson as T) ?? fallback;
}

export async function setSetting(key: string, value: unknown) {
  await db
    .insert(settings)
    .values({ key, valueJson: value as never })
    .onConflictDoUpdate({ target: settings.key, set: { valueJson: value as never, updatedAt: new Date() } });
}

export async function getSiteContent() {
  const rows = await db.select().from(siteContent);
  const out: Record<string, unknown> = {};
  for (const r of rows) out[r.key] = r.valueJson;
  return out;
}

export async function setSiteContent(key: string, value: unknown) {
  await db
    .insert(siteContent)
    .values({ key, valueJson: value as never })
    .onConflictDoUpdate({ target: siteContent.key, set: { valueJson: value as never, updatedAt: new Date() } });
}

// â”€â”€ public catalog â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function listCategories(includeInactive = false) {
  const q = db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name));
  return includeInactive ? q : q.where(eq(categories.active, true));
}

export async function listMenuItems(opts: { categorySlug?: string; search?: string; includeUnavailable?: boolean } = {}) {
  const conds = [];
  if (!opts.includeUnavailable) {
    conds.push(eq(menuItems.available, true));
    conds.push(eq(menuItems.published, true));
  }
  if (opts.search) conds.push(or(ilike(menuItems.name, `%${opts.search}%`), ilike(menuItems.description, `%${opts.search}%`))!);
  if (opts.categorySlug) {
    const [cat] = await db.select().from(categories).where(eq(categories.slug, opts.categorySlug)).limit(1);
    if (!cat) return [];
    conds.push(eq(menuItems.categoryId, cat.id));
  }
  const rows = await db
    .select({ item: menuItems, categoryName: categories.name, categorySlug: categories.slug })
    .from(menuItems)
    .leftJoin(categories, eq(menuItems.categoryId, categories.id))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(asc(menuItems.sortOrder), asc(menuItems.name))
    .limit(200);
  return rows.map((r) => ({ ...r.item, categoryName: r.categoryName, categorySlug: r.categorySlug }));
}

export async function getMenuItemBySlug(slug: string) {
  const [row] = await db
    .select({ item: menuItems, categoryName: categories.name, categorySlug: categories.slug })
    .from(menuItems)
    .leftJoin(categories, eq(menuItems.categoryId, categories.id))
    .where(and(eq(menuItems.slug, slug), eq(menuItems.published, true)))
    .limit(1);
  if (!row) return null;
  const [sizes, addons] = await Promise.all([
    db.select().from(menuItemSizes).where(eq(menuItemSizes.menuItemId, row.item.id)),
    db.select().from(menuItemAddons).where(and(eq(menuItemAddons.menuItemId, row.item.id), eq(menuItemAddons.active, true))),
  ]);
  return { ...row.item, categoryName: row.categoryName, categorySlug: row.categorySlug, sizes, addons };
}

export async function getMenuItemById(id: string) {
  const [item] = await db.select().from(menuItems).where(eq(menuItems.id, id)).limit(1);
  if (!item) return null;
  const [sizes, addons] = await Promise.all([
    db.select().from(menuItemSizes).where(eq(menuItemSizes.menuItemId, id)),
    db.select().from(menuItemAddons).where(eq(menuItemAddons.menuItemId, id)),
  ]);
  return { ...item, sizes, addons };
}

export async function listGallery(includeInactive = false, opts: { category?: string; limit?: number; offset?: number } = {}) {
  const conds = [];
  if (!includeInactive) conds.push(eq(galleryImages.active, true));
  if (opts.category) conds.push(eq(galleryImages.category, opts.category));
  const base = db
    .select()
    .from(galleryImages)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(asc(galleryImages.sortOrder), desc(galleryImages.createdAt));
  if (opts.limit) return base.limit(Math.min(200, Math.max(1, opts.limit))).offset(Math.max(0, opts.offset ?? 0));
  return base;
}

export async function countGallery(includeInactive = false, category?: string) {
  const conds = [];
  if (!includeInactive) conds.push(eq(galleryImages.active, true));
  if (category) conds.push(eq(galleryImages.category, category));
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(galleryImages).where(conds.length ? and(...conds) : undefined);
  return row?.n ?? 0;
}

export async function listActiveOffers() {
  const now = new Date();
  return db
    .select()
    .from(offers)
    .where(
      and(
        eq(offers.active, true),
        or(isNull(offers.startsAt), lte(offers.startsAt, now)),
        or(isNull(offers.endsAt), gte(offers.endsAt, now)),
      ),
    )
    .limit(50);
}

// â”€â”€ tables / QR â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function resolveTableToken(token: string) {
  const [row] = await db
    .select()
    .from(tables)
    .where(and(eq(tables.qrToken, token), eq(tables.active, true)))
    .limit(1);
  return row ?? null;
}

// Public customer-facing list: never expose QR tokens.
export async function listActiveTables() {
  return db
    .select({
      id: tables.id,
      tableNumber: tables.tableNumber,
      label: tables.label,
    })
    .from(tables)
    .where(eq(tables.active, true))
    .orderBy(asc(tables.tableNumber));
}

// Return a token only after a customer selects one active table.
export async function getActiveTableById(id: string) {
  const [row] = await db
    .select({
      id: tables.id,
      tableNumber: tables.tableNumber,
      label: tables.label,
      qrToken: tables.qrToken,
    })
    .from(tables)
    .where(and(eq(tables.id, id), eq(tables.active, true)))
    .limit(1);
  return row ?? null;
}

export async function listTables() {
  return db.select().from(tables).orderBy(asc(tables.tableNumber));
}

export async function createTable(input: { tableNumber: string; label?: string }) {
  const qrToken = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().slice(0, 8);
  const [row] = await db
    .insert(tables)
    .values({ tableNumber: input.tableNumber, label: input.label ?? null, qrToken })
    .returning();
  return row;
}

export async function updateTable(id: string, patch: { label?: string; active?: boolean }) {
  const [row] = await db.update(tables).set(patch).where(eq(tables.id, id)).returning();
  if (!row) throw new DomainError("NOT_FOUND", "Table not found");
  return row;
}

export async function regenerateTableToken(id: string) {
  const qrToken = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().slice(0, 8);
  const [row] = await db.update(tables).set({ qrToken }).where(eq(tables.id, id)).returning();
  if (!row) throw new DomainError("NOT_FOUND", "Table not found");
  return row;
}

// â”€â”€ orders â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export interface OrderLineInput {
  menuItemId: string;
  sizeId?: string | null;
  addonIds: string[];
  quantity: number;
  instructions?: string;
}

export async function getWalletPaymentConfig() {
  function receiver(name: string) {
    const value = process.env[name]?.trim().replace(/[\s-]/g, "") ?? "";
    return /^(?:01[3-9]\d{8}|\+8801[3-9]\d{8})$/.test(value) ? value : null;
  }

  const envBkash = receiver("BKASH_RECEIVER_NUMBER");
  const envNagad = receiver("NAGAD_RECEIVER_NUMBER");
  const bkashNumber = await getSetting<string>("wallet_bkash_receiver_number", envBkash ?? "");
  const nagadNumber = await getSetting<string>("wallet_nagad_receiver_number", envNagad ?? "");
  const bkashEnabled = await getSetting<boolean>("wallet_bkash_enabled", Boolean(envBkash));
  const nagadEnabled = await getSetting<boolean>("wallet_nagad_enabled", Boolean(envNagad));
  const bkash = /^(?:01[3-9]\d{8}|\+8801[3-9]\d{8})$/.test(bkashNumber) ? bkashNumber : null;
  const nagad = /^(?:01[3-9]\d{8}|\+8801[3-9]\d{8})$/.test(nagadNumber) ? nagadNumber : null;

  return {
    bkash: { configured: Boolean(bkashEnabled && bkash), enabled: bkashEnabled, ...(bkash ? { receiverNumber: bkash } : {}) },
    nagad: { configured: Boolean(nagadEnabled && nagad), enabled: nagadEnabled, ...(nagad ? { receiverNumber: nagad } : {}) },
    online: { configured: false },
    card: { configured: false },
  };
}

export async function createOrder(input: {
  checkoutAttemptKey: string;
  paymentAccessToken: string;
  qrToken?: string;
  lines: OrderLineInput[];
  customerName: string;
  customerPhone: string;
  paymentMethod: string;
  offerCode?: string;
  specialInstructions?: string;
}) {
  const name = input.customerName?.trim();
  if (!name) throw new DomainError("BAD_REQUEST", "Your name is required.");
  const phone = input.customerPhone?.trim().replace(/[\s-]/g, "");
  if (!phone || !/^(?:01[3-9]\d{8}|\+8801[3-9]\d{8})$/.test(phone)) {
    throw new DomainError("BAD_REQUEST", "A valid Bangladesh phone number is required.");
  }
  const walletConfig = await getWalletPaymentConfig();
  if (input.paymentMethod === "bkash" && !walletConfig.bkash.configured) {
    throw new DomainError("BAD_REQUEST", "bKash payment is not configured. Choose another payment method.");
  }
  if (input.paymentMethod === "nagad" && !walletConfig.nagad.configured) {
    throw new DomainError("BAD_REQUEST", "Nagad payment is not configured. Choose another payment method.");
  }
  if (input.paymentMethod === "online" || input.paymentMethod === "card") {
    throw new DomainError("BAD_REQUEST", "This online payment method is not available yet.");
  }

  const paymentAccessTokenHash = createHash("sha256")
    .update(input.paymentAccessToken)
    .digest("hex");

  // A stable fingerprint makes retries safe and prevents one key from being
  // reused for different checkout details or payment access credentials.
  const checkoutPayloadHash = createHash("sha256")
    .update(
      JSON.stringify({
        qrToken: input.qrToken,
        lines: input.lines.map((line) => ({
          menuItemId: line.menuItemId,
          sizeId: line.sizeId ?? null,
          addonIds: line.addonIds ?? [],
          quantity: line.quantity,
          instructions: line.instructions ?? null,
        })),
        customerName: input.customerName?.trim() || null,
        customerPhone: input.customerPhone?.trim() || null,
        paymentMethod: input.paymentMethod,
        paymentAccessToken: input.paymentAccessToken,
        offerCode: input.offerCode?.trim().toUpperCase() || null,
        specialInstructions: input.specialInstructions?.trim() || null,
      }),
    )
    .digest("hex");

  // Fast path: a completed checkout retry returns the original order.
  const [previousOrder] = await db
    .select()
    .from(orders)
    .where(eq(orders.checkoutAttemptKey, input.checkoutAttemptKey))
    .limit(1);

  if (previousOrder) {
    if (previousOrder.checkoutPayloadHash !== checkoutPayloadHash) {
      throw new DomainError("CONFLICT", "This checkout attempt was already used for different order details.");
    }
    return {
      orderId: previousOrder.id,
      orderNumber: previousOrder.orderNumber,
      total: previousOrder.total,
    };
  }

  const table = input.qrToken ? await resolveTableToken(input.qrToken) : null;
  if (input.qrToken && !table) throw new DomainError("BAD_REQUEST", "This table QR code is not valid or has been deactivated.");
  if (!input.lines.length) throw new DomainError("BAD_REQUEST", "Your cart is empty.");

  const itemIds = [...new Set(input.lines.map((l) => l.menuItemId))];
  const dbItems = await db.select().from(menuItems).where(inArray(menuItems.id, itemIds));
  const itemMap = new Map(dbItems.map((i) => [i.id, i]));
  const sizeRows = await db.select().from(menuItemSizes).where(inArray(menuItemSizes.menuItemId, itemIds));
  const addonRows = await db.select().from(menuItemAddons).where(inArray(menuItemAddons.menuItemId, itemIds));

  const computed: {
    menuItemId: string;
    nameSnapshot: string;
    sizeLabel: string | null;
    unitPrice: number;
    quantity: number;
    addonsJson: { name: string; price: number }[];
    instructions: string | null;
    lineTotal: number;
  }[] = [];

  for (const line of input.lines) {
    const item = itemMap.get(line.menuItemId);
    if (!item || !item.available) throw new DomainError("BAD_REQUEST", "One of the items in your cart is no longer available.");
    const qty = Math.max(1, Math.min(50, Math.floor(line.quantity)));
    let unit = item.price;
    let sizeLabel: string | null = null;

    if (line.sizeId) {
      const size = sizeRows.find((s) => s.id === line.sizeId && s.menuItemId === item.id);
      if (!size) throw new DomainError("BAD_REQUEST", "Invalid size selection.");
      unit += size.priceDelta;
      sizeLabel = size.label;
    }

    const addons = (line.addonIds ?? [])
      .map((id) => addonRows.find((a) => a.id === id && a.menuItemId === item.id && a.active))
      .filter((a): a is (typeof addonRows)[number] => Boolean(a));

    for (const a of addons) unit += a.price;

    computed.push({
      menuItemId: item.id,
      nameSnapshot: item.name,
      sizeLabel,
      unitPrice: unit,
      quantity: qty,
      addonsJson: addons.map((a) => ({ name: a.name, price: a.price })),
      instructions: line.instructions?.slice(0, 300) ?? null,
      lineTotal: unit * qty,
    });
  }

  const subtotal = computed.reduce((s, l) => s + l.lineTotal, 0);
  const taxPercent = await getSetting<number>("tax_percent", 5);
  const servicePercent = await getSetting<number>("service_charge_percent", 0);
  let discount = 0;
  let offerCode: string | null = null;

  if (input.offerCode) {
    const [offer] = await db.select().from(offers).where(eq(offers.code, input.offerCode.toUpperCase())).limit(1);
    const now = new Date();

    if (
      offer &&
      offer.active &&
      (!offer.startsAt || offer.startsAt <= now) &&
      (!offer.endsAt || offer.endsAt >= now) &&
      subtotal >= offer.minOrder
    ) {
      discount = offer.discountType === "percent" ? Math.round((subtotal * offer.discountValue) / 100) : offer.discountValue;
      discount = Math.min(discount, subtotal);
      offerCode = offer.code;
    }
  }

  const taxable = subtotal - discount;
  const taxAmount = Math.round((taxable * taxPercent) / 100);
  const serviceCharge = Math.round((taxable * servicePercent) / 100);
  const total = taxable + taxAmount + serviceCharge;

  const orderNumber = `ORO-${Date.now().toString(36).toUpperCase().slice(-5)}${crypto.randomUUID().slice(0, 4).toUpperCase()}`;
  const orderId = crypto.randomUUID();
  const paymentId = crypto.randomUUID();
  const isCounter = input.paymentMethod === "counter";

  let customerId: string | null = null;
  if (input.customerPhone) {
    const phone = input.customerPhone.trim().slice(0, 30);
    const [existing] = await db.select().from(customers).where(eq(customers.phone, phone)).limit(1);

    if (existing) {
      customerId = existing.id;
      if (input.customerName && !existing.name) {
        await db.update(customers).set({ name: input.customerName.slice(0, 100) }).where(eq(customers.id, existing.id));
      }
    } else {
      const [created] = await db
        .insert(customers)
        .values({ phone, name: input.customerName?.slice(0, 100) ?? null })
        .onConflictDoNothing({ target: customers.phone })
        .returning();

      if (created) {
        customerId = created.id;
      } else {
        // Another simultaneous checkout may have created this customer.
        const [concurrentCustomer] = await db
          .select()
          .from(customers)
          .where(eq(customers.phone, phone))
          .limit(1);

        customerId = concurrentCustomer?.id ?? null;
      }
    }
  }

  try {
    await atomic((d) => [
      d.insert(orders).values({
        id: orderId,
        orderNumber,
        checkoutAttemptKey: input.checkoutAttemptKey,
        checkoutPayloadHash,
        paymentAccessTokenHash,
        tableId: table?.id ?? null,
        customerId,
        customerName: input.customerName?.slice(0, 100) ?? null,
        customerPhone: input.customerPhone?.slice(0, 30) ?? null,
        status: "pending",
        subtotal,
        taxAmount,
        serviceCharge,
        discountAmount: discount,
        total,
        paymentMethod: input.paymentMethod,
        paymentStatus: isCounter ? "unpaid" : "pending",
        offerCode,
        specialInstructions: input.specialInstructions?.slice(0, 500) ?? null,
      }),
      d.insert(orderItems).values(computed.map((c) => ({ ...c, orderId }))),
      d.insert(orderStatusHistory).values({ orderId, fromStatus: null, toStatus: "pending", note: "Order placed" }),
      d.insert(payments).values({
        id: paymentId,
        orderId,
        provider: input.paymentMethod,
        amount: total,
        status: isCounter ? "pending" : "initiated",
        idempotencyKey: `order:${orderId}`,
      }),
    ]);
  } catch (error) {
    // Only this named constraint means another request won this checkout key.
    if (!isUniqueViolation(error, "orders_checkout_attempt_key_unique")) {
      throw error;
    }

    const [concurrentOrder] = await db
      .select()
      .from(orders)
      .where(eq(orders.checkoutAttemptKey, input.checkoutAttemptKey))
      .limit(1);

    if (!concurrentOrder) {
      // Do not hide an unrelated or unexpected database failure.
      throw error;
    }

    if (concurrentOrder.checkoutPayloadHash !== checkoutPayloadHash) {
      throw new DomainError("CONFLICT", "This checkout attempt was already used for different order details.");
    }

    return {
      orderId: concurrentOrder.id,
      orderNumber: concurrentOrder.orderNumber,
      total: concurrentOrder.total,
    };
  }

  return { orderId, orderNumber, total };
}
export async function getOrderByNumber(orderNumber: string, accessToken: string) {
  const [order] = await db.select().from(orders)
    .where(eq(orders.orderNumber, orderNumber)).limit(1);
  if (!order) return null;

  if (!order.paymentAccessTokenHash || typeof accessToken !== "string") {
    throw new DomainError("FORBIDDEN", "A valid order access token is required.");
  }

  const suppliedHash = createHash("sha256").update(accessToken).digest();
  const storedHash = Buffer.from(order.paymentAccessTokenHash, "hex");
  if (storedHash.length !== suppliedHash.length || !timingSafeEqual(storedHash, suppliedHash)) {
    throw new DomainError("FORBIDDEN", "A valid order access token is required.");
  }

  const [items, history, table, walletPayment, cancellationRequests] = await Promise.all([
    db.select({
      id: orderItems.id,
      nameSnapshot: orderItems.nameSnapshot,
      sizeLabel: orderItems.sizeLabel,
      unitPrice: orderItems.unitPrice,
      quantity: orderItems.quantity,
      addonsJson: orderItems.addonsJson,
      instructions: orderItems.instructions,
      lineTotal: orderItems.lineTotal,
    }).from(orderItems).where(eq(orderItems.orderId, order.id)),
    db.select({
      fromStatus: orderStatusHistory.fromStatus,
      toStatus: orderStatusHistory.toStatus,
      note: orderStatusHistory.note,
      createdAt: orderStatusHistory.createdAt,
    }).from(orderStatusHistory)
      .where(eq(orderStatusHistory.orderId, order.id))
      .orderBy(asc(orderStatusHistory.createdAt)),
    order.tableId
      ? db.select({ tableNumber: tables.tableNumber }).from(tables)
          .where(eq(tables.id, order.tableId)).limit(1)
      : Promise.resolve([]),
    db.select({
      provider: payments.provider,
      status: payments.status,
      submittedAt: payments.submittedAt,
      rawPayloadJson: payments.rawPayloadJson,
    }).from(payments)
      .where(eq(payments.orderId, order.id))
      .orderBy(desc(payments.createdAt)).limit(1),
    db.select({ status: serviceRequests.status })
      .from(serviceRequests)
      .where(and(eq(serviceRequests.orderId, order.id), eq(serviceRequests.type, "request_cancellation")))
      .orderBy(desc(serviceRequests.createdAt))
      .limit(1),
  ]);

  const wallet = walletPayment[0]?.provider === "bkash" || walletPayment[0]?.provider === "nagad"
    ? walletPayment[0]
    : null;

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    tableNumber: table[0]?.tableNumber ?? null,
    subtotal: order.subtotal,
    taxAmount: order.taxAmount,
    serviceCharge: order.serviceCharge,
    discountAmount: order.discountAmount,
    total: order.total,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    createdAt: order.createdAt,
    items,
    history,
    walletPaymentStatus: wallet?.status ?? null,
    walletSubmittedAt: wallet?.submittedAt ?? null,
    walletRejectionReason: wallet?.rawPayloadJson && typeof wallet.rawPayloadJson === "object"
      ? (wallet.rawPayloadJson as { rejectionReason?: string }).rejectionReason ?? null
      : null,
    cancellationRequestStatus: cancellationRequests[0]?.status ?? null,
  };
}
export async function listOrders(opts: { status?: string; limit?: number } = {}) {
  const limit = Math.min(opts.limit ?? 100, 200);
  const statusFilter = orderStatusSectionFilter(opts.status);
  const rows = await db
    .select({ order: orders, tableNumber: tables.tableNumber })
    .from(orders)
    .leftJoin(tables, eq(orders.tableId, tables.id))
    .where(statusFilter)
    .orderBy(desc(orders.createdAt))
    .limit(limit);
  const mapped = rows.map((r) => ({ ...r.order, tableNumber: r.tableNumber }));
  const ids = mapped.map((r) => r.id);
  const history = ids.length
    ? await db.select().from(orderStatusHistory)
        .where(inArray(orderStatusHistory.orderId, ids))
        .orderBy(asc(orderStatusHistory.createdAt))
    : [];
  return mapped.map((r) => ({
    ...r,
    statusHistory: history.filter((h) => h.orderId === r.id),
  }));
}

export async function listOrderHistory(opts: { status?: string; cursor?: string; limit?: number } = {}) {
  const limit = Math.min(opts.limit ?? 50, 200);

  let cursorDate: Date | undefined;
  let cursorId: string | undefined;
  if (opts.cursor) {
    const separator = opts.cursor.lastIndexOf("|");
    if (separator <= 0) throw new DomainError("BAD_REQUEST", "Invalid history cursor.");
    cursorDate = new Date(opts.cursor.slice(0, separator));
    cursorId = opts.cursor.slice(separator + 1);
    if (Number.isNaN(cursorDate.getTime()) || !cursorId) {
      throw new DomainError("BAD_REQUEST", "Invalid history cursor.");
    }
  }

  const statusFilter = orderStatusSectionFilter(opts.status);
  const cursorFilter = cursorDate && cursorId
    ? or(
        lt(orders.createdAt, cursorDate),
        and(eq(orders.createdAt, cursorDate), sql`${orders.id} < ${cursorId}::uuid`),
      )
    : undefined;

  const rows = await db
    .select({ order: orders, tableNumber: tables.tableNumber })
    .from(orders)
    .leftJoin(tables, eq(orders.tableId, tables.id))
    .where(and(statusFilter, cursorFilter))
    .orderBy(desc(orders.createdAt), desc(orders.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);
  const ids = page.map((r) => r.order.id);
  const history = ids.length
    ? await db.select().from(orderStatusHistory)
        .where(inArray(orderStatusHistory.orderId, ids))
        .orderBy(asc(orderStatusHistory.createdAt))
    : [];
  const ordersPage = page.map((r) => ({
    ...r.order,
    tableNumber: r.tableNumber,
    statusHistory: history.filter((h) => h.orderId === r.order.id),
  }));

  const last = page.at(-1)?.order;
  return {
    orders: ordersPage,
    nextCursor: hasMore && last
      ? `${last.createdAt.toISOString()}|${last.id}`
      : null,
  };
}

function orderStatusSectionFilter(status?: string) {
  if (!status) return undefined;
  if (status === "pending") return eq(orders.status, "pending");
  return sql`(
    ${orders.status} = ${status}
    OR exists (
      select 1 from order_status_history reached
      where reached.order_id = ${orders.id}
        and reached.to_status = ${status}
    )
  )`;
}

export async function getOrderDetail(id: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) throw new DomainError("NOT_FOUND", "Order not found");
  const [items, history, pays, table] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, id)),
    db.select().from(orderStatusHistory).where(eq(orderStatusHistory.orderId, id)).orderBy(asc(orderStatusHistory.createdAt)),
    db.select().from(payments).where(eq(payments.orderId, id)).orderBy(desc(payments.createdAt)),
    order.tableId ? db.select().from(tables).where(eq(tables.id, order.tableId)).limit(1) : Promise.resolve([]),
  ]);
  return { ...order, items, history, payments: pays, tableNumber: table[0]?.tableNumber ?? null };
}

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  pending: ["accepted", "cancelled"],
  accepted: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["served"],
  served: [],
  cancelled: [],
};

export async function updateOrderStatus(input: {
  orderId: string;
  toStatus: string;
  userId: string;
  userRole: string;
  note?: string;
  cancelReason?: string;
}) {
  const [order] = await db.select().from(orders)
    .where(eq(orders.id, input.orderId)).limit(1);

  if (!order) throw new DomainError("NOT_FOUND", "Order not found");

  if (!ALLOWED_TRANSITIONS[order.status]?.includes(input.toStatus)) {
    throw new DomainError(
      "BAD_REQUEST",
      `Cannot move an order from ${order.status} to ${input.toStatus}.`
    );
  }

  if (input.userRole === "kitchen" &&
      !["accepted", "preparing", "ready"].includes(input.toStatus)) {
    throw new DomainError("FORBIDDEN",
      "Kitchen staff can only accept, start preparation, or mark orders ready.");
  }

  const shouldDeduct = input.toStatus === "accepted";
  const shouldRestore = input.toStatus === "cancelled" &&
    ["accepted", "preparing", "ready"].includes(order.status);

  const usage = new Map<string, number>();

  if (shouldDeduct) {
    const items = await db.select().from(orderItems)
      .where(eq(orderItems.orderId, order.id));

    const itemIds = items.map(i => i.menuItemId)
      .filter((id): id is string => Boolean(id));

    if (itemIds.length) {
      const activeRecipes = await db.select().from(recipes)
        .where(and(
          inArray(recipes.menuItemId, itemIds),
          eq(recipes.status, "active")
        ));

      const recipeIds = activeRecipes.map(r => r.id);
      const ings = recipeIds.length
        ? await db.select().from(recipeIngredients)
            .where(inArray(recipeIngredients.recipeId, recipeIds))
        : [];

      for (const item of items) {
        const recipe = activeRecipes.find(r => r.menuItemId === item.menuItemId);
        if (!recipe) continue;

        for (const ri of ings.filter(x => x.recipeId === recipe.id)) {
          const qty = Number(ri.qtyPerServing) * item.quantity /
            Math.max(1, recipe.yieldQty);

          usage.set(ri.ingredientId, (usage.get(ri.ingredientId) ?? 0) + qty);
        }
      }
    }
  }

  const consumption = [...usage.entries()].map(([ingredientId, qty]) => ({
    ingredient_id: ingredientId,
    qty_delta: (-qty).toFixed(3),
  }));

  const historyId = randomUUID();
  const now = new Date();
  const cancelledAt = input.toStatus === "cancelled" ? now : null;
  const cancelReason = input.toStatus === "cancelled"
    ? input.cancelReason?.slice(0, 300) ?? null
    : null;

  // One SQL statement: only the winning status update can create
  // history, inventory movements and stock changes.
  await db.execute(sql`
    WITH changed AS (
      UPDATE orders
      SET status = ${input.toStatus},
          updated_at = ${now},
          cancelled_at = CASE
            WHEN ${input.toStatus} = 'cancelled' THEN ${cancelledAt}::timestamptz
            ELSE cancelled_at END,
          cancel_reason = CASE
            WHEN ${input.toStatus} = 'cancelled' THEN ${cancelReason}::text
            ELSE cancel_reason END
      WHERE id = ${order.id}::uuid AND status = ${order.status}
      RETURNING id
    ),
    history AS (
      INSERT INTO order_status_history
        (id, order_id, from_status, to_status, changed_by_user_id, note)
      SELECT ${historyId}::uuid, id, ${order.status}, ${input.toStatus},
             ${input.userId}::uuid, ${input.note ?? null}::text
      FROM changed
      RETURNING id
    ),
    movements AS (
      INSERT INTO inventory_transactions
        (ingredient_id, type, qty_delta, order_id, note, created_by_user_id)
      SELECT u.ingredient_id, 'consumption', u.qty_delta::numeric,
             c.id, ${"consumption for order " + order.orderNumber},
             ${input.userId}::uuid
      FROM changed c
      CROSS JOIN jsonb_to_recordset(${JSON.stringify(consumption)}::jsonb)
        AS u(ingredient_id uuid, qty_delta numeric)
      WHERE ${shouldDeduct}
      UNION ALL
      SELECT t.ingredient_id, 'refund', -t.qty_delta,
             c.id, ${"refund for order " + order.orderNumber},
             ${input.userId}::uuid
      FROM changed c
      JOIN inventory_transactions t ON t.order_id = c.id
      WHERE ${shouldRestore} AND t.type = 'consumption'
      RETURNING ingredient_id, qty_delta
    ),
    stock_changes AS (
      SELECT ingredient_id, SUM(qty_delta) AS delta
      FROM movements
      GROUP BY ingredient_id
    )
    UPDATE ingredients i
    SET stock_qty = i.stock_qty + s.delta
    FROM stock_changes s
    WHERE i.id = s.ingredient_id
  `);

  // The history row exists only if this request won the transition.
  const [history] = await db.select().from(orderStatusHistory)
    .where(eq(orderStatusHistory.id, historyId)).limit(1);

  if (!history) {
    throw new DomainError(
      "CONFLICT",
      "This order was updated by another staff member. Refresh and try again."
    );
  }

  return { ok: true, status: input.toStatus };
}

export async function listPayments(limit = 100) {
  return db
    .select({
      id: payments.id,
      orderId: payments.orderId,
      provider: payments.provider,
      providerTxnId: payments.providerTxnId,
      amount: payments.amount,
      status: payments.status,
      verifiedAt: payments.verifiedAt,
      submittedAt: payments.submittedAt,
      refundedAt: payments.refundedAt,
      refundReason: payments.refundReason,
      rawPayloadJson: payments.rawPayloadJson,
      createdAt: payments.createdAt,
      orderNumber: orders.orderNumber,
      orderTotal: orders.total,
      orderStatus: orders.status,
      paymentStatus: orders.paymentStatus,
    })
    .from(payments)
    .leftJoin(orders, eq(payments.orderId, orders.id))
    .orderBy(desc(payments.createdAt))
    .limit(Math.min(limit, 200));
}

export async function submitWalletTransaction(input: {
  orderNumber: string;
  accessToken: string;
  transactionId: string;
}) {
  const [order] = await db.select().from(orders)
    .where(eq(orders.orderNumber, input.orderNumber)).limit(1);

  if (!order) throw new DomainError("NOT_FOUND", "Order not found.");
  if (!order.paymentAccessTokenHash) {
    throw new DomainError("FORBIDDEN", "Payment submission is not available for this order.");
  }

  const suppliedHash = createHash("sha256").update(input.accessToken).digest();
  const storedHash = Buffer.from(order.paymentAccessTokenHash, "hex");
  if (storedHash.length !== suppliedHash.length || !timingSafeEqual(storedHash, suppliedHash)) {
    throw new DomainError("FORBIDDEN", "Invalid payment access token.");
  }

  if (order.paymentMethod !== "bkash" && order.paymentMethod !== "nagad") {
    throw new DomainError("BAD_REQUEST", "This order does not use a supported wallet payment.");
  }
  if (order.status === "cancelled" || order.paymentStatus !== "pending") {
    throw new DomainError("CONFLICT", "This order is not eligible for payment submission.");
  }

  const transactionId = input.transactionId.trim().toUpperCase();
  if (!/^[A-Z0-9]{6,40}$/.test(transactionId)) {
    throw new DomainError("BAD_REQUEST", "Enter a valid transaction ID using 6 to 40 letters or numbers.");
  }

  const [existing] = await db.select().from(payments)
    .where(eq(payments.orderId, order.id)).limit(1);
  if (!existing || existing.provider !== order.paymentMethod) {
    throw new DomainError("NOT_FOUND", "Payment record not found.");
  }

  if (existing.status === "submitted" && existing.providerTxnId === transactionId) {
    return { ok: true, submittedAt: existing.submittedAt };
  }
  if (existing.status !== "initiated" || existing.providerTxnId) {
    throw new DomainError("CONFLICT", "A transaction ID has already been submitted for this order.");
  }

  const now = new Date();
  const auditId = randomUUID();

  try {
    await db.execute(sql`
      WITH eligible_order AS (
        UPDATE orders
        SET updated_at = ${now}
        WHERE id = ${order.id}::uuid
          AND status <> 'cancelled'
          AND payment_status = 'pending'
          AND payment_method = ${order.paymentMethod}
        RETURNING id
      ),
      changed AS (
        UPDATE payments p
        SET provider_txn_id = ${transactionId},
            status = 'submitted',
            submitted_at = ${now}
        FROM eligible_order o
        WHERE p.order_id = o.id
          AND p.provider = ${order.paymentMethod}
          AND p.status = 'initiated'
          AND p.provider_txn_id IS NULL
        RETURNING p.id, p.provider
      ),
      audit AS (
        INSERT INTO audit_logs (id, user_id, action, entity, entity_id, meta_json)
        SELECT ${auditId}::uuid, NULL, 'payment.wallet_submitted',
               'payment', c.id::text,
               jsonb_build_object('provider', c.provider)
        FROM changed c
        RETURNING id
      )
      SELECT id FROM audit
    `);
  } catch (error) {
    if (isUniqueViolation(error, "payments_provider_txn_unique")) {
      throw new DomainError("CONFLICT", "This transaction ID has already been submitted.");
    }
    throw error;
  }

  const [updated] = await db.select({
    status: payments.status,
    providerTxnId: payments.providerTxnId,
    submittedAt: payments.submittedAt,
  }).from(payments).where(eq(payments.id, existing.id)).limit(1);

  if (updated?.status === "submitted" && updated.providerTxnId === transactionId) {
    return { ok: true, submittedAt: updated.submittedAt };
  }

  throw new DomainError("CONFLICT", "The order changed before the transaction could be submitted.");
}

export async function verifyWalletPayment(input: {
  paymentId: string;
  userId: string;
}) {
  const [payment] = await db.select().from(payments)
    .where(eq(payments.id, input.paymentId)).limit(1);

  if (!payment) throw new DomainError("NOT_FOUND", "Payment not found.");
  if (payment.provider !== "bkash" && payment.provider !== "nagad") {
    throw new DomainError("BAD_REQUEST", "Only bKash and Nagad payments can be verified here.");
  }
  if (payment.status !== "submitted" || !payment.providerTxnId) {
    throw new DomainError("CONFLICT", "This payment has no submitted transaction awaiting verification.");
  }

  const now = new Date();
  const auditId = randomUUID();

  await db.execute(sql`
    WITH changed_order AS (
      UPDATE orders o
      SET payment_status = 'paid', updated_at = ${now}
      WHERE o.id = ${payment.orderId}::uuid
        AND o.status <> 'cancelled'
        AND o.payment_status = 'pending'
        AND o.payment_method = ${payment.provider}
        AND EXISTS (
          SELECT 1 FROM payments p
          WHERE p.id = ${payment.id}::uuid
            AND p.order_id = o.id
            AND p.provider = ${payment.provider}
            AND p.status = 'submitted'
            AND p.provider_txn_id IS NOT NULL
        )
      RETURNING o.id
    ),
    changed_payment AS (
      UPDATE payments p
      SET status = 'verified', verified_at = ${now}
      FROM changed_order o
      WHERE p.id = ${payment.id}::uuid
        AND p.order_id = o.id
        AND p.status = 'submitted'
        AND p.provider_txn_id IS NOT NULL
      RETURNING p.id, p.amount, p.provider
    ),
    audit AS (
      INSERT INTO audit_logs (id, user_id, action, entity, entity_id, meta_json)
      SELECT ${auditId}::uuid, ${input.userId}::uuid,
             'payment.wallet_verified', 'payment', c.id::text,
             jsonb_build_object('amount', c.amount, 'provider', c.provider)
      FROM changed_payment c
      RETURNING id
    )
    SELECT id FROM audit
  `);

  const [audit] = await db.select({ id: auditLogs.id })
    .from(auditLogs).where(eq(auditLogs.id, auditId)).limit(1);

  if (!audit) {
    throw new DomainError(
      "CONFLICT",
      "The order or payment changed, or the order was cancelled. Refresh before trying again."
    );
  }

  return { ok: true };
}

export async function markCounterPaid(input: { orderId: string; userId: string }) {
  const [order] = await db.select().from(orders)
    .where(eq(orders.id, input.orderId)).limit(1);

  if (!order) throw new DomainError("NOT_FOUND", "Order not found");
  if (order.paymentStatus === "paid") {
    throw new DomainError("CONFLICT", "This order is already marked paid.");
  }
  if (order.status === "cancelled") {
    throw new DomainError("BAD_REQUEST", "Cannot take payment for a cancelled order.");
  }

  const now = new Date();
  const auditId = randomUUID();

  // Only the request that changes an eligible order can update its payments
  // and create the corresponding audit record.
  await db.execute(sql`
    WITH changed AS (
      UPDATE orders
      SET payment_status = 'paid', updated_at = ${now}
      WHERE id = ${order.id}::uuid
        AND payment_status <> 'paid'
        AND status <> 'cancelled'
      RETURNING id, total
    ),
    payment_updates AS (
      UPDATE payments p
      SET status = 'verified',
          verified_at = ${now},
          provider_txn_id = ${"counter-" + order.orderNumber}
      FROM changed c
      WHERE p.order_id = c.id
      RETURNING p.id
    ),
    audit AS (
      INSERT INTO audit_logs (id, user_id, action, entity, entity_id, meta_json)
      SELECT ${auditId}::uuid, ${input.userId}::uuid,
             'payment.counter_paid', 'order', c.id::text,
             jsonb_build_object('total', c.total)
      FROM changed c
      RETURNING id
    )
    SELECT id FROM audit
  `);

  const [audit] = await db.select({ id: auditLogs.id })
    .from(auditLogs).where(eq(auditLogs.id, auditId)).limit(1);

  if (!audit) {
    throw new DomainError(
      "CONFLICT",
      "This order was updated by another staff member. Refresh and try again."
    );
  }

  return { ok: true };
}

export async function rejectWalletPayment(input: {
  paymentId: string;
  userId: string;
  reason?: string;
}) {
  const [payment] = await db.select().from(payments)
    .where(eq(payments.id, input.paymentId)).limit(1);
  if (!payment) throw new DomainError("NOT_FOUND", "Payment not found.");
  if (payment.provider !== "bkash" && payment.provider !== "nagad") {
    throw new DomainError("BAD_REQUEST", "Only bKash and Nagad payments can be rejected here.");
  }
  if (payment.status !== "submitted" || !payment.providerTxnId) {
    throw new DomainError("CONFLICT", "This payment has no submitted transaction awaiting review.");
  }

  const now = new Date();
  const auditId = randomUUID();
  await db.execute(sql`
    WITH changed_order AS (
      UPDATE orders o
      SET payment_status = 'failed', updated_at = ${now}
      WHERE o.id = ${payment.orderId}::uuid
        AND o.payment_status = 'pending'
        AND o.status <> 'cancelled'
        AND EXISTS (
          SELECT 1 FROM payments p
          WHERE p.id = ${payment.id}::uuid
            AND p.order_id = o.id
            AND p.status = 'submitted'
            AND p.provider_txn_id IS NOT NULL
        )
      RETURNING o.id
    ),
    changed_payment AS (
      UPDATE payments p
    SET status = 'failed',
        raw_payload_json = jsonb_build_object('rejectionReason', ${input.reason?.slice(0, 300) ?? null}::text)
      FROM changed_order o
      WHERE p.id = ${payment.id}::uuid
        AND p.order_id = o.id
        AND p.status = 'submitted'
        AND p.provider_txn_id IS NOT NULL
      RETURNING p.id, p.amount, p.provider
    ),
    audit AS (
      INSERT INTO audit_logs (id, user_id, action, entity, entity_id, meta_json)
      SELECT ${auditId}::uuid, ${input.userId}::uuid,
             'payment.wallet_rejected', 'payment', c.id::text,
             jsonb_build_object('amount', c.amount, 'provider', c.provider, 'reason', ${input.reason?.slice(0, 300) ?? null}::text)
      FROM changed_payment c
      RETURNING id
    )
    SELECT id FROM audit
  `);

  const [updated] = await db.select({ status: payments.status })
    .from(payments).where(eq(payments.id, payment.id)).limit(1);
  if (updated?.status !== "failed") {
    throw new DomainError("CONFLICT", "The payment changed before it could be rejected.");
  }
  return { ok: true };
}

export async function refundPayment(input: {
  paymentId: string;
  userId: string;
  reason: string;
}) {
  const [pay] = await db.select().from(payments)
    .where(eq(payments.id, input.paymentId)).limit(1);

  if (!pay) throw new DomainError("NOT_FOUND", "Payment not found");
  if (pay.status !== "verified") {
    throw new DomainError("BAD_REQUEST", "Only verified payments can be refunded.");
  }

  const now = new Date();
  const refundReason = input.reason.slice(0, 300);
  const auditId = randomUUID();

  // A refund, its order status update, and its audit entry are conditional
  // on this request winning the verified -> refunded transition.
  await db.execute(sql`
    WITH changed AS (
      UPDATE payments
      SET status = 'refunded',
          refunded_at = ${now},
          refund_reason = ${refundReason}
      WHERE id = ${pay.id}::uuid AND status = 'verified'
      RETURNING id, order_id, amount
    ),
    order_update AS (
      UPDATE orders o
      SET payment_status = 'refunded', updated_at = ${now}
      FROM changed c
      WHERE o.id = c.order_id
      RETURNING o.id
    ),
    audit AS (
      INSERT INTO audit_logs (id, user_id, action, entity, entity_id, meta_json)
      SELECT ${auditId}::uuid, ${input.userId}::uuid,
             'payment.refunded', 'payment', c.id::text,
             jsonb_build_object(
               'amount', c.amount,
               'reason', ${input.reason}::text
             )
      FROM changed c
      RETURNING id
    )
    SELECT id FROM audit
  `);

  const [audit] = await db.select({ id: auditLogs.id })
    .from(auditLogs).where(eq(auditLogs.id, auditId)).limit(1);

  if (!audit) {
    throw new DomainError(
      "CONFLICT",
      "This payment was updated by another staff member. Refresh and try again."
    );
  }

  return { ok: true };
}

// â”€â”€ service requests & feedback â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function createServiceRequest(input: { qrToken: string; type: string; orderId?: string }) {
  const table = await resolveTableToken(input.qrToken);
  if (!table) throw new DomainError("BAD_REQUEST", "Invalid table QR code.");
  if (input.type === "request_cancellation") {
    if (!input.orderId) throw new DomainError("BAD_REQUEST", "An order is required for cancellation requests.");
    const [order] = await db.select({ id: orders.id, tableId: orders.tableId, status: orders.status })
      .from(orders).where(eq(orders.id, input.orderId)).limit(1);
    if (!order || order.tableId !== table.id) throw new DomainError("NOT_FOUND", "Order not found for this table.");
    if (!["pending", "accepted"].includes(order.status)) {
      throw new DomainError("BAD_REQUEST", "Cancellation requests are only available for pending or accepted orders.");
    }
  }
  const [row] = await db
    .insert(serviceRequests)
    .values({ tableId: table.id, orderId: input.orderId ?? null, type: input.type })
    .returning();
  return row;
}

export async function listServiceRequests() {
  const rows = await db
    .select({ req: serviceRequests, tableNumber: tables.tableNumber })
    .from(serviceRequests)
    .leftJoin(tables, eq(serviceRequests.tableId, tables.id))
    .where(eq(serviceRequests.status, "open"))
    .orderBy(desc(serviceRequests.createdAt))
    .limit(50);
  return rows.map((r) => ({ ...r.req, tableNumber: r.tableNumber }));
}

export async function resolveServiceRequest(id: string) {
  const [row] = await db
    .update(serviceRequests)
    .set({ status: "resolved", resolvedAt: new Date() })
    .where(eq(serviceRequests.id, id))
    .returning();
  if (!row) throw new DomainError("NOT_FOUND", "Request not found");
  return row;
}

export async function reviewCancellationRequest(input: {
  id: string;
  decision: "approved" | "rejected";
  userId: string;
  userRole: string;
}) {
  const [request] = await db.select().from(serviceRequests)
    .where(eq(serviceRequests.id, input.id)).limit(1);
  if (!request) throw new DomainError("NOT_FOUND", "Service request not found");
  if (request.type !== "request_cancellation") {
    throw new DomainError("BAD_REQUEST", "Only cancellation requests can be approved or rejected here.");
  }
  if (request.status !== "open") {
    throw new DomainError("CONFLICT", "This cancellation request has already been reviewed.");
  }
  if (!request.orderId) throw new DomainError("BAD_REQUEST", "Cancellation request has no associated order.");

  if (input.decision === "approved") {
    await updateOrderStatus({
      orderId: request.orderId,
      toStatus: "cancelled",
      userId: input.userId,
      userRole: input.userRole,
      cancelReason: "Cancellation approved by staff",
    });
  }

  const [row] = await db.update(serviceRequests)
    .set({ status: input.decision, resolvedAt: new Date() })
    .where(and(eq(serviceRequests.id, input.id), eq(serviceRequests.status, "open")))
    .returning();
  if (!row) throw new DomainError("CONFLICT", "This cancellation request was reviewed by another staff member.");
  return row;
}

export async function submitFeedback(input: { orderId?: string; rating: number; comment?: string }) {
  const [row] = await db
    .insert(feedback)
    .values({ orderId: input.orderId ?? null, rating: input.rating, comment: input.comment?.slice(0, 500) ?? null })
    .returning();
  return row;
}

// â”€â”€ admin: categories â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function upsertCategory(input: {
  id?: string;
  name: string;
  slug: string;
  description?: string;
  sortOrder?: number;
  imageUrl?: string;
  active?: boolean;
}) {
  if (input.id) {
    const [row] = await db
      .update(categories)
      .set({
        name: input.name,
        slug: input.slug,
        description: input.description ?? null,
        sortOrder: input.sortOrder ?? 0,
        imageUrl: input.imageUrl ?? null,
        active: input.active ?? true,
      })
      .where(eq(categories.id, input.id))
      .returning();
    if (!row) throw new DomainError("NOT_FOUND", "Category not found");
    return row;
  }
  const [row] = await db
    .insert(categories)
    .values({
      name: input.name,
      slug: input.slug,
      description: input.description ?? null,
      sortOrder: input.sortOrder ?? 0,
      imageUrl: input.imageUrl ?? null,
      active: input.active ?? true,
    })
    .returning();
  return row;
}

export async function deleteCategory(id: string) {
  await db.delete(categories).where(eq(categories.id, id));
  return { ok: true };
}

// â”€â”€ admin: menu â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function upsertMenuItem(input: {
  id?: string;
  name: string;
  slug: string;
  description?: string;
  categoryId?: string | null;
  price: number;
  imageUrl?: string | null;
  available?: boolean;
  published?: boolean;
  isFeatured?: boolean;
  isBestseller?: boolean;
  imageCredit?: string | null;
  dietaryTags?: string | null;
  allergens?: string | null;
  prepMinutes?: number;
  sortOrder?: number;
}) {
  const values = {
    name: input.name,
    slug: input.slug,
    description: input.description ?? null,
    categoryId: input.categoryId ?? null,
    price: input.price,
    imageUrl: input.imageUrl ?? null,
    available: input.available ?? true,
    published: input.published ?? true,
    isFeatured: input.isFeatured ?? false,
    isBestseller: input.isBestseller ?? false,
    imageCredit: input.imageCredit ?? null,
    dietaryTags: input.dietaryTags ?? null,
    allergens: input.allergens ?? null,
    prepMinutes: input.prepMinutes ?? 10,
    sortOrder: input.sortOrder ?? 0,
  };
  if (input.id) {
    const [row] = await db.update(menuItems).set(values).where(eq(menuItems.id, input.id)).returning();
    if (!row) throw new DomainError("NOT_FOUND", "Menu item not found");
    return row;
  }
  const [row] = await db.insert(menuItems).values(values).returning();
  return row;
}

export async function deleteMenuItem(id: string) {
  await db.delete(menuItems).where(eq(menuItems.id, id));
  return { ok: true };
}

export async function listMenuItemsWithOptions() {
  const rows = await listMenuItems({ includeUnavailable: true });
  const ids = rows.map((r) => r.id);
  if (!ids.length) return [];
  const [sizes, addons] = await Promise.all([
    db.select().from(menuItemSizes).where(inArray(menuItemSizes.menuItemId, ids)),
    db.select().from(menuItemAddons).where(inArray(menuItemAddons.menuItemId, ids)),
  ]);
  return rows.map((r) => ({
    ...r,
    sizes: sizes.filter((s) => s.menuItemId === r.id),
    addons: addons.filter((a) => a.menuItemId === r.id),
  }));
}

export async function reorderMenuItems(ids: string[]) {
  for (let i = 0; i < ids.length; i++) {
    await db.update(menuItems).set({ sortOrder: i + 1 }).where(eq(menuItems.id, ids[i]));
  }
  return { ok: true };
}

export async function reorderGalleryImages(ids: string[]) {
  for (let i = 0; i < ids.length; i++) {
    await db.update(galleryImages).set({ sortOrder: i + 1 }).where(eq(galleryImages.id, ids[i]));
  }
  return { ok: true };
}

export async function reorderCategories(ids: string[]) {
  for (let i = 0; i < ids.length; i++) {
    await db.update(categories).set({ sortOrder: i + 1 }).where(eq(categories.id, ids[i]));
  }
  return { ok: true };
}

export async function replaceItemOptions(input: {
  menuItemId: string;
  sizes: { label: string; priceDelta: number; isDefault?: boolean }[];
  addons: { name: string; price: number; active?: boolean }[];
}) {
  await db.delete(menuItemSizes).where(eq(menuItemSizes.menuItemId, input.menuItemId));
  await db.delete(menuItemAddons).where(eq(menuItemAddons.menuItemId, input.menuItemId));
  if (input.sizes.length) {
    await db.insert(menuItemSizes).values(
      input.sizes.map((s) => ({ menuItemId: input.menuItemId, label: s.label, priceDelta: s.priceDelta, isDefault: s.isDefault ?? false })),
    );
  }
  if (input.addons.length) {
    await db.insert(menuItemAddons).values(
      input.addons.map((a) => ({ menuItemId: input.menuItemId, name: a.name, price: a.price, active: a.active ?? true })),
    );
  }
  return { ok: true };
}

// â”€â”€ admin: gallery / content / offers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function upsertGalleryImage(input: { id?: string; title: string; imageUrl: string; caption?: string; category?: string; isFeatured?: boolean; sourceUrl?: string; sortOrder?: number; active?: boolean }) {
  const values = {
    title: input.title,
    imageUrl: input.imageUrl,
    caption: input.caption ?? null,
    category: input.category ?? "Signature Dishes",
    isFeatured: input.isFeatured ?? false,
    sourceUrl: input.sourceUrl ?? null,
    sortOrder: input.sortOrder ?? 0,
    active: input.active ?? true,
  };
  if (input.id) {
    const [row] = await db.update(galleryImages).set(values).where(eq(galleryImages.id, input.id)).returning();
    if (!row) throw new DomainError("NOT_FOUND", "Image not found");
    return row;
  }
  const [row] = await db.insert(galleryImages).values(values).returning();
  return row;
}

export async function deleteGalleryImage(id: string) {
  await db.delete(galleryImages).where(eq(galleryImages.id, id));
  return { ok: true };
}

export async function upsertOffer(input: {
  id?: string;
  code: string;
  title: string;
  description?: string;
  discountType: string;
  discountValue: number;
  minOrder?: number;
  active?: boolean;
}) {
  const values = {
    code: input.code.toUpperCase(),
    title: input.title,
    description: input.description ?? null,
    discountType: input.discountType,
    discountValue: input.discountValue,
    minOrder: input.minOrder ?? 0,
    active: input.active ?? true,
  };
  if (input.id) {
    const [row] = await db.update(offers).set(values).where(eq(offers.id, input.id)).returning();
    if (!row) throw new DomainError("NOT_FOUND", "Offer not found");
    return row;
  }
  const [row] = await db.insert(offers).values(values).returning();
  return row;
}

export async function deleteOffer(id: string) {
  await db.delete(offers).where(eq(offers.id, id));
  return { ok: true };
}

// â”€â”€ admin: staff â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function listStaff() {
  return db
    .select({ id: users.id, email: users.email, name: users.name, role: users.role, createdAt: users.createdAt })
    .from(users)
    .orderBy(asc(users.createdAt));
}

export async function updateStaffRole(id: string, role: string) {
  const [row] = await db.update(users).set({ role }).where(eq(users.id, id)).returning();
  if (!row) throw new DomainError("NOT_FOUND", "User not found");
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

// â”€â”€ admin: customers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function listCustomers() {
  const rows = await db
    .select({
      customer: customers,
      orderCount: sql<number>`(select count(*)::int from ${orders} where ${orders.customerId} = ${customers.id})`,
      totalSpent: sql<number>`(select coalesce(sum(${orders.total}),0)::int from ${orders} where ${orders.customerId} = ${customers.id} and ${orders.status} <> 'cancelled')`,
    })
    .from(customers)
    .orderBy(desc(customers.createdAt))
    .limit(200);
  return rows.map((r) => ({ ...r.customer, orderCount: r.orderCount, totalSpent: r.totalSpent }));
}

// â”€â”€ admin: inventory & recipes â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function listIngredients() {
  return db.select().from(ingredients).orderBy(asc(ingredients.name));
}

export async function upsertIngredient(input: {
  id?: string;
  name: string;
  unit: string;
  lowStockThreshold: number;
  costPerUnit: number;
}) {
  const values = {
    name: input.name,
    unit: input.unit,
    lowStockThreshold: String(input.lowStockThreshold),
    costPerUnit: input.costPerUnit,
  };
  if (input.id) {
    const [row] = await db.update(ingredients).set(values).where(eq(ingredients.id, input.id)).returning();
    if (!row) throw new DomainError("NOT_FOUND", "Ingredient not found");
    return row;
  }
  const [row] = await db.insert(ingredients).values({ ...values, stockQty: "0" }).returning();
  return row;
}

export async function recordInventoryTransaction(input: {
  ingredientId: string;
  type: "purchase" | "wastage" | "adjustment";
  qty: number;
  note?: string;
  userId: string;
}) {
  const [ing] = await db.select().from(ingredients).where(eq(ingredients.id, input.ingredientId)).limit(1);
  if (!ing) throw new DomainError("NOT_FOUND", "Ingredient not found");
  const delta = input.type === "purchase" ? Math.abs(input.qty) : input.type === "wastage" ? -Math.abs(input.qty) : input.qty;
  await atomic((d) => [
    d
      .update(ingredients)
      .set({ stockQty: sql`${ingredients.stockQty} + ${delta.toFixed(3)}` })
      .where(eq(ingredients.id, ing.id)),
    d.insert(inventoryTransactions).values({
      ingredientId: ing.id,
      type: input.type,
      qtyDelta: delta.toFixed(3),
      note: input.note?.slice(0, 300) ?? null,
      createdByUserId: input.userId,
    }),
  ]);
  return { ok: true };
}

export async function listInventoryTransactions(limit = 100) {
  const rows = await db
    .select({ tx: inventoryTransactions, ingredientName: ingredients.name, unit: ingredients.unit })
    .from(inventoryTransactions)
    .leftJoin(ingredients, eq(inventoryTransactions.ingredientId, ingredients.id))
    .orderBy(desc(inventoryTransactions.createdAt))
    .limit(Math.min(limit, 200));
  return rows.map((r) => ({ ...r.tx, ingredientName: r.ingredientName, unit: r.unit }));
}

export async function listRecipes() {
  const rows = await db
    .select({ recipe: recipes, menuItemName: menuItems.name })
    .from(recipes)
    .leftJoin(menuItems, eq(recipes.menuItemId, menuItems.id))
    .orderBy(desc(recipes.createdAt));
  const ids = rows.map((r) => r.recipe.id);
  const ings = ids.length ? await db.select().from(recipeIngredients).where(inArray(recipeIngredients.recipeId, ids)) : [];
  const ingList = await db.select().from(ingredients);
  return rows.map((r) => ({
    ...r.recipe,
    menuItemName: r.menuItemName,
    ingredients: ings
      .filter((x) => x.recipeId === r.recipe.id)
      .map((x) => ({
        id: x.id,
        ingredientId: x.ingredientId,
        qtyPerServing: Number(x.qtyPerServing),
        name: ingList.find((i) => i.id === x.ingredientId)?.name ?? "Unknown",
        unit: ingList.find((i) => i.id === x.ingredientId)?.unit ?? "",
      })),
  }));
}

export async function upsertRecipe(input: {
  id?: string;
  menuItemId?: string | null;
  name: string;
  status: string;
  yieldQty: number;
  notes?: string;
  ingredients: { ingredientId: string; qtyPerServing: number }[];
}) {
  const values = {
    menuItemId: input.menuItemId ?? null,
    name: input.name,
    status: input.status,
    yieldQty: Math.max(1, input.yieldQty),
    notes: input.notes ?? null,
  };
  let recipeId = input.id;
  if (recipeId) {
    const [row] = await db.update(recipes).set(values).where(eq(recipes.id, recipeId)).returning();
    if (!row) throw new DomainError("NOT_FOUND", "Recipe not found");
    await db.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, recipeId));
  } else {
    const [row] = await db.insert(recipes).values(values).returning();
    recipeId = row.id;
  }
  if (input.ingredients.length) {
    await db.insert(recipeIngredients).values(
      input.ingredients.map((i) => ({ recipeId: recipeId!, ingredientId: i.ingredientId, qtyPerServing: String(i.qtyPerServing) })),
    );
  }
  return { id: recipeId };
}

export async function deleteRecipe(id: string) {
  await db.delete(recipes).where(eq(recipes.id, id));
  return { ok: true };
}

// â”€â”€ dashboard & reports â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function getDashboard() {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const [todayStats] = await db
    .select({
      orderCount: sql<number>`count(*)::int`,
      revenue: sql<number>`coalesce(sum(case when ${orders.status} <> 'cancelled' then ${orders.total} else 0 end),0)::int`,
      paidRevenue: sql<number>`coalesce(sum(case when ${orders.paymentStatus} = 'paid' then ${orders.total} else 0 end),0)::int`,
    })
    .from(orders)
    .where(gte(orders.createdAt, startOfDay));
  const [activeCount] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(orders)
    .where(inArray(orders.status, ["pending", "accepted", "preparing", "ready"]));
  const topItems = await db
    .select({ name: orderItems.nameSnapshot, qty: sql<number>`sum(${orderItems.quantity})::int` })
    .from(orderItems)
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .where(and(gte(orders.createdAt, startOfDay), sql`${orders.status} <> 'cancelled'`))
    .groupBy(orderItems.nameSnapshot)
    .orderBy(desc(sql`sum(${orderItems.quantity})`))
    .limit(5);
  const lowStock = await db
    .select()
    .from(ingredients)
    .where(sql`${ingredients.stockQty} <= ${ingredients.lowStockThreshold}`)
    .limit(20);
  const openRequests = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(serviceRequests)
    .where(eq(serviceRequests.status, "open"));
  return {
    today: todayStats ?? { orderCount: 0, revenue: 0, paidRevenue: 0 },
    activeOrders: activeCount?.n ?? 0,
    topItems,
    lowStock,
    openRequests: openRequests[0]?.n ?? 0,
  };
}

export async function getSalesReport(days = 7) {
  const since = new Date();
  since.setDate(since.getDate() - days + 1);
  since.setHours(0, 0, 0, 0);
  const daily = await db
    .select({
      day: sql<string>`to_char(${orders.createdAt}, 'YYYY-MM-DD')`,
      orderCount: sql<number>`count(*)::int`,
      revenue: sql<number>`coalesce(sum(case when ${orders.status} <> 'cancelled' then ${orders.total} else 0 end),0)::int`,
    })
    .from(orders)
    .where(gte(orders.createdAt, since))
    .groupBy(sql`to_char(${orders.createdAt}, 'YYYY-MM-DD')`)
    .orderBy(asc(sql`to_char(${orders.createdAt}, 'YYYY-MM-DD')`));
  const byPayment = await db
    .select({
      method: orders.paymentMethod,
      orderCount: sql<number>`count(*)::int`,
      revenue: sql<number>`coalesce(sum(case when ${orders.status} <> 'cancelled' then ${orders.total} else 0 end),0)::int`,
    })
    .from(orders)
    .where(gte(orders.createdAt, since))
    .groupBy(orders.paymentMethod);
  const byStatus = await db
    .select({ status: orders.status, n: sql<number>`count(*)::int` })
    .from(orders)
    .where(gte(orders.createdAt, since))
    .groupBy(orders.status);
  return { daily, byPayment, byStatus };
}

export async function listAuditLogs(limit = 100) {
  const rows = await db
    .select({ log: auditLogs, userName: users.name, userEmail: users.email })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.userId, users.id))
    .orderBy(desc(auditLogs.createdAt))
    .limit(Math.min(limit, 200));
  return rows.map((r) => ({ ...r.log, userName: r.userName, userEmail: r.userEmail }));
}

