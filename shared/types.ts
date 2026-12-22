import type { UserRole } from "./constants";

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  role: UserRole;
}

export interface CartLine {
  menuItemId: string;
  name: string;
  imageUrl?: string | null;
  sizeId?: string | null;
  sizeLabel?: string | null;
  addonIds: string[];
  addonNames: string[];
  unitPrice: number;
  quantity: number;
  instructions?: string;
}

export function formatBDT(poisha: number): string {
  const taka = poisha / 100;
  return `\u09f3${taka.toLocaleString("en-BD", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}
