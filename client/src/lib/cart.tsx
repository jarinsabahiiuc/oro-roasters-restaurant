import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { CartLine } from "@shared/types";

interface CartContextValue {
  lines: CartLine[];
  add: (line: CartLine) => void;
  updateQty: (index: number, qty: number) => void;
  remove: (index: number) => void;
  clear: () => void;
  count: number;
  subtotal: number;
}

const CartContext = createContext<CartContextValue | null>(null);
const KEY = "oro_cart_v1";

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => {
    try {
      const raw = sessionStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as CartLine[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(lines));
    } catch {
      /* ignore quota errors */
    }
  }, [lines]);

  const value = useMemo<CartContextValue>(() => {
    const count = lines.reduce((s, l) => s + l.quantity, 0);
    const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
    return {
      lines,
      count,
      subtotal,
      add: (line) =>
        setLines((prev) => {
          const idx = prev.findIndex(
            (p) =>
              p.menuItemId === line.menuItemId &&
              p.sizeId === line.sizeId &&
              p.addonIds.join(",") === line.addonIds.join(",") &&
              (p.instructions ?? "") === (line.instructions ?? ""),
          );
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = { ...next[idx], quantity: Math.min(50, next[idx].quantity + line.quantity) };
            return next;
          }
          return [...prev, line];
        }),
      updateQty: (index, qty) =>
        setLines((prev) =>
          qty <= 0 ? prev.filter((_, i) => i !== index) : prev.map((l, i) => (i === index ? { ...l, quantity: Math.min(50, qty) } : l)),
        ),
      remove: (index) => setLines((prev) => prev.filter((_, i) => i !== index)),
      clear: () => setLines([]),
    };
  }, [lines]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}

// Table session: set by scanning a QR code, stored locally.
const TABLE_KEY = "oro_table_v1";
export interface TableSession {
  token: string;
  tableNumber: string;
  label?: string | null;
}

export function getTableSession(): TableSession | null {
  try {
    const raw = sessionStorage.getItem(TABLE_KEY);
    return raw ? (JSON.parse(raw) as TableSession) : null;
  } catch {
    return null;
  }
}

export function setTableSession(s: TableSession) {
  try {
    sessionStorage.setItem(TABLE_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

export function clearTableSession() {
  try {
    sessionStorage.removeItem(TABLE_KEY);
  } catch {
    /* ignore */
  }
}

