// Logic nghiệp vụ thuần (không phụ thuộc nơi lưu): giá, công thức, tồn kho.
// Supabase làm lại đúng logic này trong hàm SQL `place_order` để khách không sửa được giá.

import type {
  CartLine,
  Ingredient,
  Order,
  OrderItem,
  Product,
  RecipeItem,
  Topping,
} from "./types";

export const SUGAR_LEVELS = ["0%", "30%", "50%", "70%", "100%"] as const;
export const ICE_LEVELS = ["Không đá", "Ít đá", "Vừa", "Nhiều đá"] as const;
export const DEFAULT_SUGAR = "70%";
export const DEFAULT_ICE = "Vừa";

export function formatVND(n: number): string {
  return `${Math.round(n).toLocaleString("vi-VN")}đ`;
}

/** 45000 -> "45k" cho chỗ chật */
export function formatShortVND(n: number): string {
  if (Math.abs(n) >= 1_000_000) {
    const v = n / 1_000_000;
    return `${v.toLocaleString("vi-VN", { maximumFractionDigits: v >= 10 ? 1 : 2 })} tr`;
  }
  if (Math.abs(n) >= 1000) return `${Math.round(n / 1000).toLocaleString("vi-VN")}k`;
  return `${Math.round(n)}đ`;
}

export function formatQty(n: number, unit: string): string {
  if (unit === "g" && n >= 1000) return `${(n / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 2 })} kg`;
  if (unit === "ml" && n >= 1000) return `${(n / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 2 })} lít`;
  return `${Math.round(n * 10) / 10 === Math.round(n) ? Math.round(n).toLocaleString("vi-VN") : (Math.round(n * 10) / 10).toLocaleString("vi-VN")} ${unit}`;
}

export function uid(prefix = ""): string {
  const r =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return prefix ? `${prefix}_${r}` : r;
}

export function defaultSize(p: Product) {
  return p.sizes[0] ?? null;
}

export function lineUnitPrice(p: Product, sizeId: string | null | undefined, toppingIds: string[], toppings: Topping[]): number {
  const size = p.sizes.find((s) => s.id === sizeId) ?? defaultSize(p);
  const tp = toppingIds.reduce((sum, id) => sum + (toppings.find((t) => t.id === id)?.price ?? 0), 0);
  return p.price + (size?.priceDelta ?? 0) + tp;
}

/** Nguyên liệu cần cho 1 phần của dòng giỏ hàng */
export function lineIngredients(
  p: Product,
  sizeId: string | null | undefined,
  toppingIds: string[],
  recipes: RecipeItem[],
  toppings: Topping[],
  ingredients: Ingredient[] = [],
): Map<string, number> {
  const size = p.sizes.find((s) => s.id === sizeId) ?? defaultSize(p);
  const mult = size?.multiplier ?? 1;
  const need = new Map<string, number>();
  for (const r of recipes) {
    if (r.productId !== p.id) continue;
    // Nguyên liệu đếm theo "cái" (ly, bánh) không nhân theo size: size L vẫn là 1 ly
    const counted = ingredients.find((i) => i.id === r.ingredientId)?.unit === "cái";
    need.set(r.ingredientId, (need.get(r.ingredientId) ?? 0) + r.qty * (counted ? 1 : mult));
  }
  for (const id of toppingIds) {
    const t = toppings.find((x) => x.id === id);
    if (t?.ingredientId && t.qty) need.set(t.ingredientId, (need.get(t.ingredientId) ?? 0) + t.qty);
  }
  return need;
}

export function unitCost(need: Map<string, number>, ingredients: Ingredient[]): number {
  let c = 0;
  for (const [id, q] of need) c += q * (ingredients.find((i) => i.id === id)?.costPerUnit ?? 0);
  return Math.round(c);
}

/** Giá vốn công thức gốc (size mặc định) */
export function productCost(p: Product, recipes: RecipeItem[], ingredients: Ingredient[]): number {
  return unitCost(lineIngredients(p, defaultSize(p)?.id, [], recipes, [], ingredients), ingredients);
}

/** Số phần tối đa còn làm được cho mỗi món (size mặc định, không topping) */
export function computeAvailability(
  products: Product[],
  recipes: RecipeItem[],
  ingredients: Ingredient[],
): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  const stock = new Map(ingredients.map((i) => [i.id, i.stock]));
  for (const p of products) {
    const need = lineIngredients(p, defaultSize(p)?.id, [], recipes, [], ingredients);
    if (need.size === 0) {
      out[p.id] = null;
      continue;
    }
    let min = Infinity;
    for (const [id, q] of need) {
      if (q <= 0) continue;
      min = Math.min(min, Math.floor((stock.get(id) ?? 0) / q + 1e-9));
    }
    out[p.id] = min === Infinity ? null : Math.max(0, min);
  }
  return out;
}

export class StockError extends Error {
  constructor(
    message: string,
    public productIds: string[] = [],
  ) {
    super(message);
  }
}

/** Kiểm tra tồn kho cho cả đơn, trả về tổng nguyên liệu cần trừ + các dòng đơn đã tính giá. */
export function prepareOrder(
  lines: CartLine[],
  ctx: { products: Product[]; toppings: Topping[]; recipes: RecipeItem[]; ingredients: Ingredient[] },
): { items: OrderItem[]; total: number; need: Map<string, number> } {
  if (!lines.length) throw new Error("Giỏ hàng đang trống");
  const total_need = new Map<string, number>();
  const items: OrderItem[] = [];
  const lineNeeds: { productId: string; need: Map<string, number>; qty: number }[] = [];
  for (const l of lines) {
    const p = ctx.products.find((x) => x.id === l.productId);
    if (!p || !p.active) throw new StockError("Có món vừa ngừng bán, vui lòng chọn lại", [l.productId]);
    const qty = Math.max(1, Math.min(50, Math.floor(l.qty)));
    const validTops = l.toppingIds.filter((id) => p.toppingIds.includes(id));
    const size = p.sizes.find((s) => s.id === l.sizeId) ?? defaultSize(p);
    const need = lineIngredients(p, size?.id, validTops, ctx.recipes, ctx.toppings, ctx.ingredients);
    lineNeeds.push({ productId: p.id, need, qty });
    for (const [id, q] of need) total_need.set(id, (total_need.get(id) ?? 0) + q * qty);
    items.push({
      productId: p.id,
      name: p.name,
      categoryId: p.categoryId,
      sizeLabel: p.sizes.length > 1 ? size?.label ?? null : null,
      multiplier: size?.multiplier ?? 1,
      toppings: validTops.map((id) => {
        const t = ctx.toppings.find((x) => x.id === id)!;
        return { id: t.id, name: t.name, price: t.price };
      }),
      sugar: p.allowSugar ? l.sugar ?? DEFAULT_SUGAR : null,
      ice: p.allowIce ? l.ice ?? DEFAULT_ICE : null,
      note: l.note?.trim() ? l.note.trim().slice(0, 140) : null,
      qty,
      unitPrice: lineUnitPrice(p, size?.id, validTops, ctx.toppings),
      unitCost: unitCost(need, ctx.ingredients),
    });
  }
  const short: string[] = [];
  for (const [id, q] of total_need) {
    const ing = ctx.ingredients.find((i) => i.id === id);
    if (!ing || ing.stock + 1e-9 < q) short.push(id);
  }
  if (short.length) {
    const bad = [...new Set(lineNeeds.filter((l) => [...l.need.keys()].some((k) => short.includes(k))).map((l) => l.productId))];
    const names = bad.map((id) => ctx.products.find((p) => p.id === id)?.name).filter(Boolean);
    throw new StockError(`Xin lỗi, quán vừa hết nguyên liệu cho: ${names.join(", ")}`, bad);
  }
  const total = items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  return { items, total, need: total_need };
}

export function orderCups(o: Order): number {
  return o.items.reduce((s, i) => s + i.qty, 0);
}

export function orderCost(o: Order): number {
  return o.items.reduce((s, i) => s + i.unitCost * i.qty, 0);
}

export function describeItem(i: OrderItem): string {
  const parts: string[] = [];
  if (i.sizeLabel) parts.push(`Size ${i.sizeLabel}`);
  if (i.sugar && i.sugar !== DEFAULT_SUGAR) parts.push(`Đường ${i.sugar}`);
  if (i.ice && i.ice !== DEFAULT_ICE) parts.push(i.ice);
  for (const t of i.toppings) parts.push(`+ ${t.name}`);
  return parts.join(" · ");
}

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function minutesSince(iso: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
}

export function stockLevel(i: Ingredient): "out" | "low" | "ok" {
  if (i.stock <= 0) return "out";
  if (i.stock <= i.lowThreshold) return "low";
  return "ok";
}
