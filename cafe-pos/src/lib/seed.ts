// Dữ liệu mẫu cho chế độ Demo. ID phải khớp với supabase/seed.sql.

import { DEFAULT_ICE, DEFAULT_SUGAR, addDays, lineIngredients, lineUnitPrice, startOfDay, unitCost } from "./domain";
import type { Category, Ingredient, Order, OrderItem, Product, RecipeItem, StockMovement, Topping } from "./types";

export const CATEGORIES: Category[] = [
  { id: "coffee", name: "Cà phê", sort: 1, icon: "☕" },
  { id: "tea", name: "Trà trái cây", sort: 2, icon: "🍑" },
  { id: "matcha", name: "Matcha & Đá xay", sort: 3, icon: "🍵" },
  { id: "bakery", name: "Bánh", sort: 4, icon: "🥐" },
];

const M_L = [
  { id: "M", label: "M", priceDelta: 0, multiplier: 1 },
  { id: "L", label: "L", priceDelta: 8000, multiplier: 1.4 },
];
const ONE = [{ id: "S", label: "Tiêu chuẩn", priceDelta: 0, multiplier: 1 }];

export const TOPPINGS: Topping[] = [
  { id: "t_pearl", name: "Trân châu trắng", price: 8000, ingredientId: "i_pearl", qty: 30 },
  { id: "t_peachjelly", name: "Thạch đào", price: 8000, ingredientId: "i_jelly", qty: 30 },
  { id: "t_saltcream", name: "Kem muối", price: 10000, ingredientId: "i_saltcream", qty: 30 },
  { id: "t_shot", name: "Thêm shot espresso", price: 12000, ingredientId: "i_arabica", qty: 9 },
];

type P = Omit<Product, "sort" | "active"> & { active?: boolean };
const p = (x: P, i: number): Product => ({ active: true, ...x, sort: i });

export const PRODUCTS: Product[] = ([
  { id: "p_den", categoryId: "coffee", name: "Cà phê đen đá", description: "Robusta Đắk Lắk rang mộc, đậm và hậu ngọt.", price: 25000, art: { kind: "iced", base: "#2b1a12" }, sizes: M_L, toppingIds: ["t_saltcream", "t_shot"], allowSugar: true, allowIce: true },
  { id: "p_sua", categoryId: "coffee", name: "Cà phê sữa đá", description: "Phin truyền thống, sữa đặc béo ngậy.", price: 29000, art: { kind: "iced", base: "#6b3f24", top: "#c79a6b" }, sizes: M_L, toppingIds: ["t_saltcream", "t_shot"], allowSugar: false, allowIce: true, badge: "Bán chạy" },
  { id: "p_bacxiu", categoryId: "coffee", name: "Bạc xỉu", description: "Nhiều sữa, ít cà phê, thơm dịu cho buổi chiều.", price: 35000, art: { kind: "iced", base: "#e8d2b4", top: "#8a5a3a" }, sizes: M_L, toppingIds: ["t_saltcream", "t_shot"], allowSugar: false, allowIce: true },
  { id: "p_muoi", categoryId: "coffee", name: "Cà phê muối", description: "Lớp kem muối mằn mặn trên nền cà phê sữa.", price: 39000, art: { kind: "iced", base: "#5a321d", top: "#f3e6cf" }, sizes: M_L, toppingIds: ["t_shot"], allowSugar: false, allowIce: true, badge: "Mới" },
  { id: "p_espresso", categoryId: "coffee", name: "Espresso", description: "Một shot Arabica Cầu Đất, crema dày.", price: 35000, art: { kind: "hot", base: "#3a2216", top: "#b07a4f" }, sizes: ONE, toppingIds: [], allowSugar: true, allowIce: false },
  { id: "p_latte", categoryId: "coffee", name: "Latte nóng", description: "Espresso cùng sữa tươi đánh mịn.", price: 45000, art: { kind: "hot", base: "#c99a6e", top: "#f6ead8" }, sizes: ONE, toppingIds: ["t_shot"], allowSugar: true, allowIce: false },
  { id: "p_coldbrew", categoryId: "coffee", name: "Cold brew cam sả", description: "Ủ lạnh 16 giờ, cam vàng và sả tươi.", price: 49000, art: { kind: "tea", base: "#7a3e14", accent: "#f2a33a" }, sizes: M_L, toppingIds: [], allowSugar: true, allowIce: true },

  { id: "p_dao", categoryId: "tea", name: "Trà đào cam sả", description: "Trà đen ủ lạnh, đào ngâm giòn, cam sả thơm.", price: 45000, art: { kind: "tea", base: "#e98a3f", accent: "#f7c873" }, sizes: M_L, toppingIds: ["t_peachjelly", "t_pearl"], allowSugar: true, allowIce: true, badge: "Bán chạy" },
  { id: "p_vai", categoryId: "tea", name: "Trà vải hoa hồng", description: "Vải thiều ngọt thanh cùng hương hồng nhẹ.", price: 45000, art: { kind: "tea", base: "#f0a6a8", accent: "#fbeef0" }, sizes: M_L, toppingIds: ["t_peachjelly", "t_pearl"], allowSugar: true, allowIce: true },
  { id: "p_olong", categoryId: "tea", name: "Trà sữa ô long", description: "Ô long rang lửa, sữa tươi, ít ngọt.", price: 42000, art: { kind: "iced", base: "#b98455", top: "#efe0c8" }, sizes: M_L, toppingIds: ["t_pearl", "t_saltcream"], allowSugar: true, allowIce: true },
  { id: "p_sen", categoryId: "tea", name: "Trà sen vàng", description: "Trà ướp sen, hạt sen bùi, kem sữa.", price: 49000, art: { kind: "tea", base: "#e7c76a", accent: "#fff6d8" }, sizes: M_L, toppingIds: ["t_pearl"], allowSugar: true, allowIce: true },

  { id: "p_matcha", categoryId: "matcha", name: "Matcha latte", description: "Matcha Uji pha tay cùng sữa tươi.", price: 49000, art: { kind: "iced", base: "#f1ead8", top: "#7aa257" }, sizes: M_L, toppingIds: ["t_saltcream", "t_pearl"], allowSugar: true, allowIce: true },
  { id: "p_matchafrappe", categoryId: "matcha", name: "Matcha đá xay", description: "Mát lạnh, phủ kem tươi.", price: 55000, art: { kind: "blended", base: "#8cb36a", top: "#fbf7ee" }, sizes: M_L, toppingIds: ["t_pearl"], allowSugar: true, allowIce: false },
  { id: "p_cookiefrappe", categoryId: "matcha", name: "Cookie đá xay", description: "Bánh quy socola xay cùng sữa và kem.", price: 55000, art: { kind: "blended", base: "#8a6a55", top: "#fbf7ee", accent: "#3b2418" }, sizes: M_L, toppingIds: ["t_pearl"], allowSugar: true, allowIce: false },

  { id: "p_croissant", categoryId: "bakery", name: "Croissant bơ", description: "Bơ Pháp, nướng mới mỗi sáng.", price: 32000, art: { kind: "croissant", base: "#d9963f" }, sizes: ONE, toppingIds: [], allowSugar: false, allowIce: false },
  { id: "p_tiramisu", categoryId: "bakery", name: "Tiramisu", description: "Mascarpone, cacao và cà phê Arabica.", price: 45000, art: { kind: "cake", base: "#f1e2c8", top: "#5a3524" }, sizes: ONE, toppingIds: [], allowSugar: false, allowIce: false },
  { id: "p_banana", categoryId: "bakery", name: "Bánh chuối nướng", description: "Chuối sứ chín, quế và óc chó.", price: 29000, art: { kind: "loaf", base: "#a8692f" }, sizes: ONE, toppingIds: [], allowSugar: false, allowIce: false },
  { id: "p_cookie", categoryId: "bakery", name: "Cookie socola", description: "Giòn rìa, dẻo tâm, socola đen 70%.", price: 25000, art: { kind: "cookie", base: "#c58a4e", accent: "#3b2418" }, sizes: ONE, toppingIds: [], allowSugar: false, allowIce: false },
] as P[]).map(p);

export const INGREDIENTS: Ingredient[] = [
  { id: "i_robusta", name: "Cà phê Robusta", unit: "g", stock: 4200, lowThreshold: 1000, costPerUnit: 260 },
  { id: "i_arabica", name: "Cà phê Arabica", unit: "g", stock: 1600, lowThreshold: 800, costPerUnit: 520 },
  { id: "i_condensed", name: "Sữa đặc", unit: "ml", stock: 5200, lowThreshold: 1500, costPerUnit: 70 },
  { id: "i_milk", name: "Sữa tươi", unit: "ml", stock: 9000, lowThreshold: 3000, costPerUnit: 38 },
  { id: "i_cream", name: "Kem tươi", unit: "ml", stock: 1800, lowThreshold: 500, costPerUnit: 120 },
  { id: "i_saltcream", name: "Kem muối", unit: "ml", stock: 950, lowThreshold: 400, costPerUnit: 110 },
  { id: "i_blacktea", name: "Trà đen", unit: "g", stock: 900, lowThreshold: 200, costPerUnit: 300 },
  { id: "i_oolong", name: "Trà ô long", unit: "g", stock: 520, lowThreshold: 150, costPerUnit: 420 },
  { id: "i_lotustea", name: "Trà sen", unit: "g", stock: 120, lowThreshold: 120, costPerUnit: 900 },
  { id: "i_peach", name: "Đào ngâm", unit: "cái", stock: 140, lowThreshold: 40, costPerUnit: 3500 },
  { id: "i_lychee", name: "Vải ngâm", unit: "cái", stock: 34, lowThreshold: 60, costPerUnit: 1500 },
  { id: "i_syrup", name: "Siro đường", unit: "ml", stock: 6000, lowThreshold: 1500, costPerUnit: 25 },
  { id: "i_matcha", name: "Bột matcha", unit: "g", stock: 380, lowThreshold: 150, costPerUnit: 1100 },
  { id: "i_cookiecrumb", name: "Bánh quy nghiền", unit: "g", stock: 600, lowThreshold: 200, costPerUnit: 160 },
  { id: "i_pearl", name: "Trân châu trắng", unit: "g", stock: 2200, lowThreshold: 600, costPerUnit: 90 },
  { id: "i_jelly", name: "Thạch đào", unit: "g", stock: 1500, lowThreshold: 500, costPerUnit: 80 },
  { id: "i_cup", name: "Ly nhựa 500ml", unit: "cái", stock: 420, lowThreshold: 150, costPerUnit: 1200 },
  { id: "i_croissant", name: "Croissant (nướng sẵn)", unit: "cái", stock: 18, lowThreshold: 8, costPerUnit: 14000 },
  { id: "i_tiramisu", name: "Tiramisu (phần)", unit: "cái", stock: 3, lowThreshold: 4, costPerUnit: 21000 },
  { id: "i_banana", name: "Bánh chuối (lát)", unit: "cái", stock: 0, lowThreshold: 4, costPerUnit: 11000 },
  { id: "i_cookie", name: "Cookie socola", unit: "cái", stock: 26, lowThreshold: 10, costPerUnit: 9000 },
];

const r = (productId: string, ingredientId: string, qty: number): RecipeItem => ({ productId, ingredientId, qty });

export const RECIPES: RecipeItem[] = [
  r("p_den", "i_robusta", 20), r("p_den", "i_syrup", 15), r("p_den", "i_cup", 1),
  r("p_sua", "i_robusta", 20), r("p_sua", "i_condensed", 35), r("p_sua", "i_cup", 1),
  r("p_bacxiu", "i_robusta", 12), r("p_bacxiu", "i_condensed", 30), r("p_bacxiu", "i_milk", 80), r("p_bacxiu", "i_cup", 1),
  r("p_muoi", "i_robusta", 20), r("p_muoi", "i_condensed", 30), r("p_muoi", "i_saltcream", 40), r("p_muoi", "i_cup", 1),
  r("p_espresso", "i_arabica", 18),
  r("p_latte", "i_arabica", 18), r("p_latte", "i_milk", 180),
  r("p_coldbrew", "i_arabica", 25), r("p_coldbrew", "i_syrup", 20), r("p_coldbrew", "i_cup", 1),
  r("p_dao", "i_blacktea", 6), r("p_dao", "i_peach", 3), r("p_dao", "i_syrup", 30), r("p_dao", "i_cup", 1),
  r("p_vai", "i_blacktea", 6), r("p_vai", "i_lychee", 4), r("p_vai", "i_syrup", 30), r("p_vai", "i_cup", 1),
  r("p_olong", "i_oolong", 8), r("p_olong", "i_milk", 120), r("p_olong", "i_syrup", 20), r("p_olong", "i_cup", 1),
  r("p_sen", "i_lotustea", 8), r("p_sen", "i_cream", 30), r("p_sen", "i_syrup", 25), r("p_sen", "i_cup", 1),
  r("p_matcha", "i_matcha", 6), r("p_matcha", "i_milk", 160), r("p_matcha", "i_syrup", 15), r("p_matcha", "i_cup", 1),
  r("p_matchafrappe", "i_matcha", 8), r("p_matchafrappe", "i_milk", 150), r("p_matchafrappe", "i_cream", 30), r("p_matchafrappe", "i_cup", 1),
  r("p_cookiefrappe", "i_cookiecrumb", 30), r("p_cookiefrappe", "i_milk", 150), r("p_cookiefrappe", "i_cream", 30), r("p_cookiefrappe", "i_cup", 1),
  r("p_croissant", "i_croissant", 1),
  r("p_tiramisu", "i_tiramisu", 1),
  r("p_banana", "i_banana", 1),
  r("p_cookie", "i_cookie", 1),
];

// ---- Lịch sử bán hàng giả lập (tất định) để báo cáo có dữ liệu so sánh ----

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HOUR_WEIGHTS: Record<number, number> = {
  7: 7, 8: 10, 9: 8, 10: 5, 11: 4, 12: 5, 13: 4, 14: 5, 15: 7, 16: 6, 17: 4, 18: 3, 19: 4, 20: 4, 21: 2,
};

const POPULARITY: Record<string, number> = {
  p_sua: 16, p_bacxiu: 11, p_den: 9, p_muoi: 9, p_dao: 12, p_vai: 6, p_olong: 7, p_sen: 4,
  p_matcha: 7, p_matchafrappe: 4, p_cookiefrappe: 4, p_latte: 4, p_espresso: 2, p_coldbrew: 3,
  p_croissant: 5, p_tiramisu: 3, p_banana: 3, p_cookie: 4,
};

function pick<T>(rand: () => number, entries: [T, number][]): T {
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let x = rand() * total;
  for (const [v, w] of entries) {
    x -= w;
    if (x <= 0) return v;
  }
  return entries[entries.length - 1][0];
}

export function generateHistory(now = new Date(), days = 45): Order[] {
  const rand = mulberry32(20261221);
  const orders: Order[] = [];
  const today = startOfDay(now);
  const hours = Object.entries(HOUR_WEIGHTS).map(([h, w]) => [Number(h), w] as [number, number]);
  const pop = Object.entries(POPULARITY) as [string, number][];
  const ctx = { products: PRODUCTS, toppings: TOPPINGS, recipes: RECIPES, ingredients: INGREDIENTS };

  for (let d = days; d >= 0; d--) {
    const day = addDays(today, -d);
    const dow = day.getDay();
    const weekend = dow === 0 || dow === 6;
    const growth = 1 + (days - d) * 0.005;
    // Tuần trước có một ngày mưa lớn, khách giảm (tạo biến động có ý nghĩa để so sánh)
    const rainy = d === 9 ? 0.62 : 1;
    const count = Math.round((weekend ? 72 : 54) * growth * rainy * (0.88 + rand() * 0.24));
    const stamps: number[] = [];
    for (let k = 0; k < count; k++) {
      const h = pick(rand, hours);
      stamps.push(new Date(day).setHours(h, Math.floor(rand() * 60), Math.floor(rand() * 60)));
    }
    stamps.sort((a, b) => a - b);
    let num = 0;
    for (const ts of stamps) {
      if (ts > now.getTime() - 16 * 60000) continue;
      num++;
      const nLines = pick(rand, [[1, 62], [2, 28], [3, 10]] as [number, number][]);
      const items: OrderItem[] = [];
      for (let l = 0; l < nLines; l++) {
        // Matcha tăng dần ở tháng gần đây, trà vải giảm: xu hướng để báo cáo thể hiện
        const weights = pop.map(([id, w]) => {
          let ww = w;
          if (id === "p_matcha" || id === "p_muoi") ww *= 0.7 + (days - d) / days;
          if (id === "p_vai") ww *= 1.4 - (days - d) / days;
          return [id, ww] as [string, number];
        });
        const pid = pick(rand, weights);
        const prod = PRODUCTS.find((x) => x.id === pid)!;
        const size = prod.sizes.length > 1 && rand() < 0.36 ? prod.sizes[1] : prod.sizes[0];
        const tops = prod.toppingIds.filter(() => rand() < 0.12);
        const need = lineIngredients(prod, size.id, tops, ctx.recipes, ctx.toppings);
        items.push({
          productId: prod.id,
          name: prod.name,
          categoryId: prod.categoryId,
          sizeLabel: prod.sizes.length > 1 ? size.label : null,
          multiplier: size.multiplier,
          toppings: tops.map((id) => {
            const t = TOPPINGS.find((x) => x.id === id)!;
            return { id, name: t.name, price: t.price };
          }),
          sugar: prod.allowSugar ? DEFAULT_SUGAR : null,
          ice: prod.allowIce ? DEFAULT_ICE : null,
          note: null,
          qty: rand() < 0.12 ? 2 : 1,
          unitPrice: lineUnitPrice(prod, size.id, tops, ctx.toppings),
          unitCost: unitCost(need, ctx.ingredients),
        });
      }
      const iso = new Date(ts).toISOString();
      orders.push({
        id: `h_${d}_${num}`,
        number: num,
        createdAt: iso,
        updatedAt: iso,
        status: "done",
        items,
        total: items.reduce((s, i) => s + i.unitPrice * i.qty, 0),
        source: rand() < 0.64 ? "kiosk" : "counter",
        dining: rand() < 0.58 ? "here" : "togo",
        table: null,
        customerName: null,
        note: null,
        payment: rand() < 0.55 ? "transfer" : "counter",
        paid: true,
      });
    }
  }
  return orders;
}

/** Vài đơn đang chờ để màn hình quầy pha chế có dữ liệu ngay khi mở */
export function generateLiveOrders(startNumber: number, now = new Date()): Order[] {
  const mk = (n: number, minsAgo: number, status: Order["status"], lines: [string, string | null, number][], extra: Partial<Order> = {}): Order => {
    const items: OrderItem[] = lines.map(([pid, sizeId, qty]) => {
      const prod = PRODUCTS.find((x) => x.id === pid)!;
      const size = prod.sizes.find((s) => s.id === sizeId) ?? prod.sizes[0];
      const need = lineIngredients(prod, size.id, [], RECIPES, TOPPINGS);
      return {
        productId: pid, name: prod.name, categoryId: prod.categoryId,
        sizeLabel: prod.sizes.length > 1 ? size.label : null, multiplier: size.multiplier, toppings: [],
        sugar: prod.allowSugar ? DEFAULT_SUGAR : null, ice: prod.allowIce ? DEFAULT_ICE : null, note: null,
        qty, unitPrice: lineUnitPrice(prod, size.id, [], TOPPINGS), unitCost: unitCost(need, INGREDIENTS),
      };
    });
    const iso = new Date(now.getTime() - minsAgo * 60000).toISOString();
    return {
      id: `live_${n}`, number: n, createdAt: iso, updatedAt: iso, status, items,
      total: items.reduce((s, i) => s + i.unitPrice * i.qty, 0),
      source: "kiosk", dining: "here", table: null, customerName: null, note: null, payment: "counter", paid: false,
      ...extra,
    };
  };
  return [
    mk(startNumber, 13, "ready", [["p_sua", "L", 1], ["p_croissant", null, 1]], { dining: "togo", customerName: "Minh", paid: true, payment: "transfer" }),
    mk(startNumber + 1, 8, "preparing", [["p_dao", "M", 2], ["p_matcha", "L", 1]], { table: "5" }),
    mk(startNumber + 2, 4, "new", [["p_muoi", "M", 1]], { customerName: "Lan", note: "Ít ngọt giúp mình nha" }),
    mk(startNumber + 3, 1, "new", [["p_bacxiu", "M", 1], ["p_cookie", null, 2]], { table: "2", source: "counter", paid: true }),
  ];
}

export function seedMovements(now = new Date()): StockMovement[] {
  const ago = (h: number) => new Date(now.getTime() - h * 3600000).toISOString();
  return [
    { id: "m_seed_1", ingredientId: "i_robusta", delta: 3000, reason: "restock", note: "Nhập từ Đắk Lắk", createdAt: ago(30) },
    { id: "m_seed_2", ingredientId: "i_milk", delta: 6000, reason: "restock", note: "Sữa tươi giao sáng", createdAt: ago(6) },
    { id: "m_seed_3", ingredientId: "i_croissant", delta: 24, reason: "restock", note: "Mẻ bánh sáng", createdAt: ago(5) },
    { id: "m_seed_4", ingredientId: "i_banana", delta: -2, reason: "waste", note: "Bánh hôm qua, huỷ", createdAt: ago(4) },
  ];
}
