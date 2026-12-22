// â”€â”€ AGENT-OWNED: tRPC API surface â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, protectedProcedure } from "./_core/trpc";
import { authProvider, registerLocalUser, AuthError, EmailTakenError } from "./_core/auth";
import { storageCommit, storageDeleteOwned, storageListByOwner, storagePutUrl, StorageError } from "./_core/storage";
import * as q from "./db";
import { DomainError } from "./db";

function mapDomainError(e: unknown): never {
  if (e instanceof DomainError) throw new TRPCError({ code: e.code, message: e.message });
  throw e;
}

const STAFF = ["super_admin", "manager", "cashier", "kitchen"];
const MANAGERS = ["super_admin", "manager"];

const staffProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (!STAFF.includes(ctx.user.role)) throw new TRPCError({ code: "FORBIDDEN", message: "Staff access required." });
  return next({ ctx });
});

const managerProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (!MANAGERS.includes(ctx.user.role)) throw new TRPCError({ code: "FORBIDDEN", message: "Manager access required." });
  return next({ ctx });
});

const superAdminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "super_admin") throw new TRPCError({ code: "FORBIDDEN", message: "Super Admin access required." });
  return next({ ctx });
});
const PAYMENT_STAFF = ["super_admin", "manager", "cashier"];
const paymentStaffProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (!PAYMENT_STAFF.includes(ctx.user.role)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Payment staff access required." });
  }
  return next({ ctx });
});

const authRouter = router({
  me: publicProcedure.query(({ ctx }) => ctx.user),

  signup: publicProcedure
    .input(z.object({ email: z.email(), password: z.string().min(8).max(200), name: z.string().max(100).optional() }))
    .mutation(async ({ ctx, input }) => {
      try {
        const user = await registerLocalUser(input.email, input.password, input.name);
        await authProvider().login(ctx.c, input.email, input.password);
        return user;
      } catch (e: unknown) {
        if (e instanceof EmailTakenError) throw new TRPCError({ code: "CONFLICT", message: e.message });
        throw e;
      }
    }),

  login: publicProcedure
    .input(z.object({ email: z.email(), password: z.string().max(200) }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await authProvider().login(ctx.c, input.email, input.password);
      } catch (e) {
        if (e instanceof AuthError) throw new TRPCError({ code: "UNAUTHORIZED", message: e.message });
        throw e;
      }
    }),

  logout: publicProcedure.mutation(async ({ ctx }) => {
    await authProvider().logout(ctx.c);
    return { ok: true };
  }),
});

// â”€â”€ public catalog â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const catalogRouter = router({
  categories: publicProcedure.query(() => q.listCategories(false)),
  menu: publicProcedure
    .input(z.object({ categorySlug: z.string().max(80).optional(), search: z.string().max(80).optional() }).optional())
    .query(({ input }) => q.listMenuItems({ categorySlug: input?.categorySlug, search: input?.search })),
  menuItem: publicProcedure
    .input(z.object({ slug: z.string().max(120) }))
    .query(async ({ input }) => {
      const item = await q.getMenuItemBySlug(input.slug);
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Menu item not found" });
      return item;
    }),
  gallery: publicProcedure
    .input(z.object({ category: z.string().max(60).optional(), limit: z.number().int().min(1).max(200).optional(), offset: z.number().int().min(0).optional() }).optional())
    .query(async ({ input }) => {
      const items = await q.listGallery(false, { category: input?.category, limit: input?.limit, offset: input?.offset });
      const total = await q.countGallery(false, input?.category);
      return { items, total };
    }),
  galleryCategories: publicProcedure.query(async () => {
    const rows = await q.listGallery(false);
    return [...new Set(rows.map((r) => r.category))];
  }),
  offers: publicProcedure.query(() => q.listActiveOffers()),
  content: publicProcedure.query(() => q.getSiteContent()),
  settings: publicProcedure.query(async () => ({
    taxPercent: await q.getSetting<number>("tax_percent", 5),
    serviceChargePercent: await q.getSetting<number>("service_charge_percent", 0),
    restaurantName: await q.getSetting<string>("restaurant_name", "ORO Roasters"),
    facebookUrl: await q.getSetting<string>("facebook_url", "https://www.facebook.com/orochittagong/"),
    instagramUrl: await q.getSetting<string>("instagram_url", "https://www.instagram.com/orochittagong/"),
  })),
});

// â”€â”€ tables / QR â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const tablesRouter = router({
  resolve: publicProcedure
    .input(z.object({ token: z.string().min(8).max(120) }))
    .query(async ({ input }) => {
      const t = await q.resolveTableToken(input.token);
      if (!t) throw new TRPCError({ code: "NOT_FOUND", message: "This table QR code is not valid or has been deactivated." });
      return { id: t.id, tableNumber: t.tableNumber, label: t.label };
    }),

  // Safe public list for the shared restaurant QR entry page.
  available: publicProcedure.query(() => q.listActiveTables()),

  // A table token is disclosed only for the active table explicitly selected.
  select: publicProcedure
    .input(z.object({ id: z.uuid() }))
    .query(async ({ input }) => {
      const t = await q.getActiveTableById(input.id);
      if (!t) throw new TRPCError({ code: "NOT_FOUND", message: "This table is unavailable. Please choose an active table." });
      return { token: t.qrToken, tableNumber: t.tableNumber, label: t.label };
    }),

  list: managerProcedure.query(() => q.listTables()),
  create: managerProcedure
    .input(z.object({ tableNumber: z.string().min(1).max(20), label: z.string().max(60).optional() }))
    .mutation(async ({ ctx, input }) => {
      try {
        const row = await q.createTable(input);
        await q.writeAudit({ userId: ctx.user.id, action: "table.created", entity: "table", entityId: row.id });
        return row;
      } catch (e) {
        mapDomainError(e);
      }
    }),
  update: managerProcedure
    .input(z.object({ id: z.uuid(), label: z.string().max(60).optional(), active: z.boolean().optional() }))
    .mutation(async ({ ctx, input }) => {
      try {
        const row = await q.updateTable(input.id, { label: input.label, active: input.active });
        await q.writeAudit({ userId: ctx.user.id, action: "table.updated", entity: "table", entityId: row.id, meta: { active: row.active } });
        return row;
      } catch (e) {
        mapDomainError(e);
      }
    }),
  regenerate: managerProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(async ({ ctx, input }) => {
      try {
        const row = await q.regenerateTableToken(input.id);
        await q.writeAudit({ userId: ctx.user.id, action: "table.qr_regenerated", entity: "table", entityId: row.id });
        return row;
      } catch (e) {
        mapDomainError(e);
      }
    }),
});

// â”€â”€ orders (public placement + tracking) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const ordersRouter = router({
  create: publicProcedure
    .input(
      z.object({
        checkoutAttemptKey: z.uuid(),
    paymentAccessToken: z.string().min(32).max(128),
        qrToken: z.string().min(8).max(120).optional(),
        lines: z
          .array(
            z.object({
              menuItemId: z.uuid(),
              sizeId: z.uuid().nullable().optional(),
              addonIds: z.array(z.uuid()).max(20).default([]),
              quantity: z.number().int().min(1).max(50),
              instructions: z.string().max(300).optional(),
            }),
          )
          .min(1)
          .max(50),
        customerName: z.string().trim().min(1).max(100),
        customerPhone: z.string().trim().min(1).max(30),
        paymentMethod: z.enum(["counter", "online", "bkash", "nagad", "card"]),
        offerCode: z.string().max(40).optional(),
        specialInstructions: z.string().max(500).optional(),
      }),
    )
    .mutation(async ({ input }) => {
      try {
        return await q.createOrder(input);
      } catch (e) {
        mapDomainError(e);
      }
    }),

  track: publicProcedure
    .input(z.object({
      orderNumber: z.string().min(4).max(40),
      accessToken: z.string().min(32).max(128),
    }))
    .query(async ({ input }) => {
      try {
        const order = await q.getOrderByNumber(input.orderNumber, input.accessToken);
        if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Order not found" });
        return order;
      } catch (e) {
        mapDomainError(e);
      }
    }),

  serviceRequest: publicProcedure
    .input(z.object({ qrToken: z.string().min(8).max(120), type: z.enum(["call_waiter", "request_bill", "request_cancellation"]), orderId: z.uuid().optional() }))
    .mutation(async ({ input }) => {
      try {
        return await q.createServiceRequest(input);
      } catch (e) {
        mapDomainError(e);
      }
    }),

  feedback: publicProcedure
    .input(z.object({ orderId: z.uuid().optional(), rating: z.number().int().min(1).max(5), comment: z.string().max(500).optional() }))
    .mutation(({ input }) => q.submitFeedback(input)),

  // staff
  list: staffProcedure
    .input(z.object({ status: z.string().max(20).optional(), limit: z.number().int().min(1).max(200).optional() }).optional())
    .query(({ input }) => q.listOrders({ status: input?.status, limit: input?.limit })),

  history: staffProcedure
    .input(z.object({
      status: z.string().max(20).optional(),
      cursor: z.string().max(100).optional(),
      limit: z.number().int().min(1).max(200).optional(),
    }).optional())
    .query(async ({ input }) => {
      try {
        return await q.listOrderHistory({
          status: input?.status,
          cursor: input?.cursor,
          limit: input?.limit,
        });
      } catch (e) {
        mapDomainError(e);
      }
    }),

  detail: staffProcedure
    .input(z.object({ id: z.uuid() }))
    .query(async ({ input }) => {
      try {
        return await q.getOrderDetail(input.id);
      } catch (e) {
        mapDomainError(e);
      }
    }),

  updateStatus: staffProcedure
    .input(
      z.object({
        orderId: z.uuid(),
        toStatus: z.enum(["accepted", "preparing", "ready", "served", "cancelled"]),
        note: z.string().max(300).optional(),
        cancelReason: z.string().max(300).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        const res = await q.updateOrderStatus({ ...input, userId: ctx.user.id, userRole: ctx.user.role });
        await q.writeAudit({ userId: ctx.user.id, action: "order.status_changed", entity: "order", entityId: input.orderId, meta: { to: input.toStatus } });
        return res;
      } catch (e) {
        mapDomainError(e);
      }
    }),

  serviceRequests: staffProcedure.query(() => q.listServiceRequests()),
  resolveServiceRequest: staffProcedure
    .input(z.object({ id: z.uuid(), decision: z.enum(["approved", "rejected"]).optional() }))
    .mutation(async ({ ctx, input }) => {
      try {
        if (input.decision) {
          const request = await q.reviewCancellationRequest({
            id: input.id,
            decision: input.decision,
            userId: ctx.user.id,
            userRole: ctx.user.role,
          });
          await q.writeAudit({
            userId: ctx.user.id,
            action: "service_request.cancellation_review",
            entity: "service_request",
            entityId: input.id,
            meta: { decision: input.decision },
          });
          return request;
        }
        return await q.resolveServiceRequest(input.id);
      } catch (e) {
        mapDomainError(e);
      }
    }),
});

// â”€â”€ payments â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const paymentsRouter = router({
  list: paymentStaffProcedure
    .input(z.object({ limit: z.number().int().min(1).max(200).optional() }).optional())
    .query(({ input }) => q.listPayments(input?.limit)),

  walletConfig: publicProcedure.query(async () => await q.getWalletPaymentConfig()),

  submitWalletTransaction: publicProcedure
    .input(z.object({
      orderNumber: z.string().min(4).max(40),
      accessToken: z.string().min(32).max(128),
      transactionId: z.string().trim().min(6).max(40),
    }))
    .mutation(async ({ input }) => {
      try {
        return await q.submitWalletTransaction(input);
      } catch (e) {
        mapDomainError(e);
      }
    }),

  verifyWallet: paymentStaffProcedure
    .input(z.object({ paymentId: z.uuid() }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await q.verifyWalletPayment({ paymentId: input.paymentId, userId: ctx.user.id });
      } catch (e) {
        mapDomainError(e);
      }
    }),

  rejectWallet: paymentStaffProcedure
    .input(z.object({ paymentId: z.uuid(), reason: z.string().max(300).optional() }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await q.rejectWalletPayment({
          paymentId: input.paymentId,
          userId: ctx.user.id,
          reason: input.reason,
        });
      } catch (e) {
        mapDomainError(e);
      }
    }),

  markCounterPaid: staffProcedure
    .input(z.object({ orderId: z.uuid() }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await q.markCounterPaid({ orderId: input.orderId, userId: ctx.user.id });
      } catch (e) {
        mapDomainError(e);
      }
    }),

  refund: superAdminProcedure
    .input(z.object({ paymentId: z.uuid(), reason: z.string().min(2).max(300) }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await q.refundPayment({ paymentId: input.paymentId, userId: ctx.user.id, reason: input.reason });
      } catch (e) {
        mapDomainError(e);
      }
    }),

  // Online gateway status: reports whether merchant credentials are configured.
  gatewayStatus: publicProcedure.query(() => ({
    configured: false,
    message: "Online payment gateway is not configured yet. Please pay at the counter.",
  })),
});

// â”€â”€ admin: categories / menu / gallery / content / offers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const adminRouter = router({
  categories: managerProcedure.query(() => q.listCategories(true)),
  saveCategory: managerProcedure
    .input(
      z.object({
        id: z.uuid().optional(),
        name: z.string().min(1).max(80),
        slug: z.string().min(1).max(80),
        description: z.string().max(300).optional(),
        sortOrder: z.number().int().min(0).max(999).optional(),
        imageUrl: z.string().max(500).optional(),
        active: z.boolean().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        const row = await q.upsertCategory(input);
        await q.writeAudit({ userId: ctx.user.id, action: "category.saved", entity: "category", entityId: row.id });
        return row;
      } catch (e) {
        mapDomainError(e);
      }
    }),
  deleteCategory: managerProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(async ({ ctx, input }) => {
      await q.deleteCategory(input.id);
      await q.writeAudit({ userId: ctx.user.id, action: "category.deleted", entity: "category", entityId: input.id });
      return { ok: true };
    }),

  menu: managerProcedure.query(() => q.listMenuItems({ includeUnavailable: true })),
  menuWithOptions: managerProcedure.query(() => q.listMenuItemsWithOptions()),
  menuItem: managerProcedure
    .input(z.object({ id: z.uuid() }))
    .query(async ({ input }) => {
      const item = await q.getMenuItemById(input.id);
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Menu item not found" });
      return item;
    }),
  saveMenuItem: managerProcedure
    .input(
      z.object({
        id: z.uuid().optional(),
        name: z.string().min(1).max(120),
        slug: z.string().min(1).max(120),
        description: z.string().max(1000).optional(),
        categoryId: z.uuid().nullable().optional(),
        price: z.number().int().min(0).max(10_000_000),
        imageUrl: z.string().max(500).nullable().optional(),
        available: z.boolean().optional(),
        published: z.boolean().optional(),
        isFeatured: z.boolean().optional(),
        isBestseller: z.boolean().optional(),
        imageCredit: z.string().max(300).nullable().optional(),
        dietaryTags: z.string().max(200).nullable().optional(),
        allergens: z.string().max(200).nullable().optional(),
        prepMinutes: z.number().int().min(0).max(240).optional(),
        sortOrder: z.number().int().min(0).max(999).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        const row = await q.upsertMenuItem(input);
        await q.writeAudit({ userId: ctx.user.id, action: "menu_item.saved", entity: "menu_item", entityId: row.id });
        return row;
      } catch (e) {
        mapDomainError(e);
      }
    }),
  deleteMenuItem: managerProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(async ({ ctx, input }) => {
      await q.deleteMenuItem(input.id);
      await q.writeAudit({ userId: ctx.user.id, action: "menu_item.deleted", entity: "menu_item", entityId: input.id });
      return { ok: true };
    }),
  saveItemOptions: managerProcedure
    .input(
      z.object({
        menuItemId: z.uuid(),
        sizes: z.array(z.object({ label: z.string().min(1).max(40), priceDelta: z.number().int().min(-1_000_000).max(1_000_000), isDefault: z.boolean().optional() })).max(10),
        addons: z.array(z.object({ name: z.string().min(1).max(60), price: z.number().int().min(0).max(1_000_000), active: z.boolean().optional() })).max(20),
      }),
    )
    .mutation(async ({ input }) => {
      await q.replaceItemOptions(input);
      return { ok: true };
    }),

  gallery: managerProcedure.query(() => q.listGallery(true)),
  galleryCount: managerProcedure.query(() => q.countGallery(true)),
  saveGalleryImage: managerProcedure
    .input(
      z.object({
        id: z.uuid().optional(),
        title: z.string().min(1).max(120),
        imageUrl: z.string().min(1).max(500),
        caption: z.string().max(300).optional(),
        category: z.string().max(60).optional(),
        isFeatured: z.boolean().optional(),
        sourceUrl: z.string().max(500).optional(),
        sortOrder: z.number().int().min(0).max(999).optional(),
        active: z.boolean().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const row = await q.upsertGalleryImage(input);
      await q.writeAudit({ userId: ctx.user.id, action: "gallery.saved", entity: "gallery_image", entityId: row.id });
      return row;
    }),
  deleteGalleryImage: managerProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(async ({ ctx, input }) => {
      await q.deleteGalleryImage(input.id);
      await q.writeAudit({ userId: ctx.user.id, action: "gallery.deleted", entity: "gallery_image", entityId: input.id });
      return { ok: true };
    }),
  // Copy a menu item's photograph into the public gallery (independent row; deleting the gallery entry never touches the menu item).
  addMenuItemToGallery: managerProcedure
    .input(z.object({ menuItemId: z.uuid(), category: z.string().max(60).optional() }))
    .mutation(async ({ ctx, input }) => {
      const item = await q.getMenuItemById(input.menuItemId);
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Menu item not found" });
      if (!item.imageUrl) throw new TRPCError({ code: "BAD_REQUEST", message: "This menu item has no photograph yet." });
      const row = await q.upsertGalleryImage({
        title: item.name,
        imageUrl: item.imageUrl,
        caption: item.description ?? undefined,
        category: input.category ?? "Signature Dishes",
        sourceUrl: item.imageCredit ?? undefined,
        active: true,
      });
      await q.writeAudit({ userId: ctx.user.id, action: "gallery.from_menu", entity: "gallery_image", entityId: row.id, meta: { menuItemId: item.id } });
      return row;
    }),
  reorderMenu: managerProcedure
    .input(z.object({ ids: z.array(z.uuid()).min(1).max(500) }))
    .mutation(async ({ ctx, input }) => {
      await q.reorderMenuItems(input.ids);
      await q.writeAudit({ userId: ctx.user.id, action: "menu.reordered", entity: "menu_item" });
      return { ok: true };
    }),
  reorderGallery: managerProcedure
    .input(z.object({ ids: z.array(z.uuid()).min(1).max(1000) }))
    .mutation(async ({ ctx, input }) => {
      await q.reorderGalleryImages(input.ids);
      await q.writeAudit({ userId: ctx.user.id, action: "gallery.reordered", entity: "gallery_image" });
      return { ok: true };
    }),
  reorderCategories: managerProcedure
    .input(z.object({ ids: z.array(z.uuid()).min(1).max(200) }))
    .mutation(async ({ ctx, input }) => {
      await q.reorderCategories(input.ids);
      await q.writeAudit({ userId: ctx.user.id, action: "categories.reordered", entity: "category" });
      return { ok: true };
    }),

  content: managerProcedure.query(() => q.getSiteContent()),
  saveContent: managerProcedure
    .input(z.object({ key: z.string().min(1).max(60), value: z.record(z.string(), z.unknown()) }))
    .mutation(async ({ ctx, input }) => {
      await q.setSiteContent(input.key, input.value);
      await q.writeAudit({ userId: ctx.user.id, action: "site_content.saved", entity: "site_content", entityId: input.key });
      return { ok: true };
    }),

  offers: managerProcedure.query(() => q.listActiveOffers()),
  allOffers: managerProcedure.query(async () => {
    const { db } = await import("./_core/db");
    const { offers } = await import("../drizzle/schema");
    return db.select().from(offers);
  }),
  saveOffer: managerProcedure
    .input(
      z.object({
        id: z.uuid().optional(),
        code: z.string().min(2).max(40),
        title: z.string().min(1).max(120),
        description: z.string().max(300).optional(),
        discountType: z.enum(["percent", "fixed"]),
        discountValue: z.number().int().min(0).max(10_000_000),
        minOrder: z.number().int().min(0).max(10_000_000).optional(),
        active: z.boolean().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const row = await q.upsertOffer(input);
      await q.writeAudit({ userId: ctx.user.id, action: "offer.saved", entity: "offer", entityId: row.id });
      return row;
    }),
  deleteOffer: managerProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(async ({ input }) => {
      await q.deleteOffer(input.id);
      return { ok: true };
    }),

  customers: managerProcedure.query(() => q.listCustomers()),

  // inventory & recipes
  ingredients: managerProcedure.query(() => q.listIngredients()),
  saveIngredient: managerProcedure
    .input(z.object({ id: z.uuid().optional(), name: z.string().min(1).max(80), unit: z.string().min(1).max(20), lowStockThreshold: z.number().min(0).max(1_000_000), costPerUnit: z.number().int().min(0).max(10_000_000) }))
    .mutation(async ({ ctx, input }) => {
      const row = await q.upsertIngredient(input);
      await q.writeAudit({ userId: ctx.user.id, action: "ingredient.saved", entity: "ingredient", entityId: row.id });
      return row;
    }),
  inventoryTransaction: managerProcedure
    .input(z.object({ ingredientId: z.uuid(), type: z.enum(["purchase", "wastage", "adjustment"]), qty: z.number().min(-1_000_000).max(1_000_000), note: z.string().max(300).optional() }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await q.recordInventoryTransaction({ ...input, userId: ctx.user.id });
      } catch (e) {
        mapDomainError(e);
      }
    }),
  inventoryTransactions: managerProcedure
    .input(z.object({ limit: z.number().int().min(1).max(200).optional() }).optional())
    .query(({ input }) => q.listInventoryTransactions(input?.limit)),

  recipes: managerProcedure.query(() => q.listRecipes()),
  saveRecipe: managerProcedure
    .input(
      z.object({
        id: z.uuid().optional(),
        menuItemId: z.uuid().nullable().optional(),
        name: z.string().min(1).max(120),
        status: z.enum(["draft", "active"]),
        yieldQty: z.number().int().min(1).max(1000),
        notes: z.string().max(500).optional(),
        ingredients: z.array(z.object({ ingredientId: z.uuid(), qtyPerServing: z.number().min(0).max(1_000_000) })).max(50),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const row = await q.upsertRecipe(input);
      await q.writeAudit({ userId: ctx.user.id, action: "recipe.saved", entity: "recipe", entityId: row.id });
      return row;
    }),
  deleteRecipe: managerProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(async ({ input }) => {
      await q.deleteRecipe(input.id);
      return { ok: true };
    }),

  dashboard: staffProcedure.query(() => q.getDashboard()),
  report: managerProcedure
    .input(z.object({ days: z.number().int().min(1).max(90).optional() }).optional())
    .query(({ input }) => q.getSalesReport(input?.days ?? 7)),
  auditLogs: managerProcedure
    .input(z.object({ limit: z.number().int().min(1).max(200).optional() }).optional())
    .query(({ input }) => q.listAuditLogs(input?.limit)),

  // staff & settings (super admin)
  staff: superAdminProcedure.query(() => q.listStaff()),
  setStaffRole: superAdminProcedure
    .input(z.object({ id: z.uuid(), role: z.enum(["user", "super_admin", "manager", "cashier", "kitchen"]) }))
    .mutation(async ({ ctx, input }) => {
      if (input.id === ctx.user.id && input.role !== "super_admin") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "You cannot remove your own Super Admin role." });
      }
      const row = await q.updateStaffRole(input.id, input.role);
      await q.writeAudit({ userId: ctx.user.id, action: "staff.role_changed", entity: "user", entityId: row.id, meta: { role: input.role } });
      return row;
    }),
  settings: superAdminProcedure.query(async () => ({
    taxPercent: await q.getSetting<number>("tax_percent", 5),
    serviceChargePercent: await q.getSetting<number>("service_charge_percent", 0),
    restaurantName: await q.getSetting<string>("restaurant_name", "ORO Roasters"),
    facebookUrl: await q.getSetting<string>("facebook_url", "https://www.facebook.com/orochittagong/"),
    instagramUrl: await q.getSetting<string>("instagram_url", "https://www.instagram.com/orochittagong/"),
    bkashReceiverNumber: await q.getSetting<string>("wallet_bkash_receiver_number", ""),
    bkashEnabled: await q.getSetting<boolean>("wallet_bkash_enabled", false),
    nagadReceiverNumber: await q.getSetting<string>("wallet_nagad_receiver_number", ""),
    nagadEnabled: await q.getSetting<boolean>("wallet_nagad_enabled", false),
  })),
  saveSettings: superAdminProcedure
    .input(z.object({
      taxPercent: z.number().min(0).max(50),
      serviceChargePercent: z.number().min(0).max(50),
      restaurantName: z.string().min(1).max(80),
      facebookUrl: z.string().url().max(500),
      instagramUrl: z.string().url().max(500),
      bkashReceiverNumber: z.string().max(20),
      bkashEnabled: z.boolean(),
      nagadReceiverNumber: z.string().max(20),
      nagadEnabled: z.boolean(),
    }).superRefine((input, ctx) => {
      const phonePattern = /^(?:01[3-9]\d{8}|\+8801[3-9]\d{8})$/;
      if (input.bkashEnabled && !phonePattern.test(input.bkashReceiverNumber.trim().replace(/[\s-]/g, ""))) {
        ctx.addIssue({ code: "custom", message: "A valid bKash receiving number is required when enabled.", path: ["bkashReceiverNumber"] });
      }
      if (input.nagadEnabled && !phonePattern.test(input.nagadReceiverNumber.trim().replace(/[\s-]/g, ""))) {
        ctx.addIssue({ code: "custom", message: "A valid Nagad receiving number is required when enabled.", path: ["nagadReceiverNumber"] });
      }
    }))
    .mutation(async ({ ctx, input }) => {
      await q.setSetting("tax_percent", input.taxPercent);
      await q.setSetting("service_charge_percent", input.serviceChargePercent);
      await q.setSetting("restaurant_name", input.restaurantName);
      await q.setSetting("facebook_url", input.facebookUrl);
      await q.setSetting("instagram_url", input.instagramUrl);
      await q.setSetting("wallet_bkash_receiver_number", input.bkashReceiverNumber.trim().replace(/[\s-]/g, ""));
      await q.setSetting("wallet_bkash_enabled", input.bkashEnabled);
      await q.setSetting("wallet_nagad_receiver_number", input.nagadReceiverNumber.trim().replace(/[\s-]/g, ""));
      await q.setSetting("wallet_nagad_enabled", input.nagadEnabled);

      await q.writeAudit({
        userId: ctx.user.id,
        action: "settings.saved",
        entity: "settings",
        entityId: "global",
      });

      return { ok: true };
    }),
});

// â”€â”€ files â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export function sanitizeBasename(name: string): string {
  const last = name.split(/[/\\]/).pop() ?? "";
  const dot = last.lastIndexOf(".");
  const rawStem = dot > 0 ? last.slice(0, dot) : last;
  const rawExt = dot > 0 ? last.slice(dot + 1) : "";
  const stem = rawStem.replace(/[^A-Za-z0-9._-]/g, "").replace(/^\.+/, "") || "upload";
  const ext = rawExt.replace(/[^A-Za-z0-9]/g, "").slice(0, 10);
  return ext ? `${stem}.${ext}` : stem;
}

const filesRouter = router({
  // Server-side image upload: the browser posts base64 image data, the server validates it and
  // writes it to platform storage (avoids browser CORS on the object store). Staff only.
  uploadImage: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(200),
        contentType: z.string().min(1).max(100),
        dataBase64: z.string().min(1).max(12_000_000),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!STAFF.includes(ctx.user.role)) throw new TRPCError({ code: "FORBIDDEN", message: "Staff access required." });
      const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
      if (!allowed.includes(input.contentType)) throw new TRPCError({ code: "BAD_REQUEST", message: "Only JPG, PNG or WebP images are allowed." });
      const buf = Buffer.from(input.dataBase64, "base64");
      if (!buf.length) throw new TRPCError({ code: "BAD_REQUEST", message: "Empty image." });
      if (buf.length > 8 * 1024 * 1024) throw new TRPCError({ code: "BAD_REQUEST", message: "Image is too large (max 8 MB)." });
      const key = `images/${crypto.randomUUID()}-${sanitizeBasename(input.name)}`;
      try {
        const { uploadUrl, publicPath } = await storagePutUrl(key, input.contentType, { ownerId: ctx.user.id });
        const put = await fetch(uploadUrl, { method: "PUT", body: buf, headers: { "Content-Type": input.contentType } });
        if (!put.ok) throw new TRPCError({ code: "BAD_REQUEST", message: "Upload failed. Please try again." });
        await storageCommit(key, { ownerId: ctx.user.id, name: input.name });
        return { publicPath };
      } catch (e) {
        if (e instanceof TRPCError) throw e;
        if (e instanceof StorageError) throw new TRPCError({ code: "BAD_REQUEST", message: "Upload failed: storage unavailable." });
        throw e;
      }
    }),
  uploadUrl: protectedProcedure
    .input(z.object({ name: z.string().min(1).max(200), contentType: z.string().min(1).max(100) }))
    .mutation(async ({ ctx, input }) => {
      const key = `${crypto.randomUUID()}-${sanitizeBasename(input.name)}`;
      try {
        const { uploadUrl, publicPath } = await storagePutUrl(key, input.contentType, { ownerId: ctx.user.id });
        return { key, uploadUrl, publicPath };
      } catch (e) {
        if (e instanceof StorageError && e.code === "failed") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Upload rejected: unsupported file type." });
        }
        throw e;
      }
    }),
  commit: protectedProcedure
    .input(z.object({ key: z.string().min(1).max(300), name: z.string().min(1).max(200) }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await storageCommit(input.key, { ownerId: ctx.user.id, name: input.name });
      } catch (e) {
        if (e instanceof StorageError && e.code === "not_found") throw new TRPCError({ code: "NOT_FOUND", message: "Upload not found." });
        if (e instanceof StorageError && e.code === "forbidden") throw new TRPCError({ code: "FORBIDDEN", message: "That key belongs to another user." });
        throw e;
      }
    }),
  list: protectedProcedure.query(({ ctx }) => storageListByOwner(ctx.user.id)),
  remove: protectedProcedure
    .input(z.object({ key: z.string().min(1).max(300) }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await storageDeleteOwned(ctx.user.id, input.key);
      } catch (e) {
        if (e instanceof StorageError && e.code === "forbidden") throw new TRPCError({ code: "BAD_REQUEST", message: "Malformed key." });
        throw e;
      }
    }),
});

export const appRouter = router({
  auth: authRouter,
  catalog: catalogRouter,
  tables: tablesRouter,
  orders: ordersRouter,
  payments: paymentsRouter,
  admin: adminRouter,
  files: filesRouter,
});

export type AppRouter = typeof appRouter;

