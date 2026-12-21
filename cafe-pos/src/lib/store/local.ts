// Chế độ Demo: lưu toàn bộ dữ liệu trong localStorage của trình duyệt.
// Các tab cùng trình duyệt đồng bộ với nhau qua sự kiện "storage"
// (mở /kiosk ở một tab và /orders ở tab khác là thấy đơn chạy sang ngay).

import { computeAvailability, prepareOrder, startOfDay, uid } from "../domain";
import { CATEGORIES, INGREDIENTS, PRODUCTS, RECIPES, TOPPINGS, generateHistory, generateLiveOrders, seedMovements } from "../seed";
import type {
  Category,
  Ingredient,
  MovementReason,
  Order,
  OrderStatus,
  PlaceOrderInput,
  Product,
  RecipeItem,
  Scope,
  Snapshot,
  StockMovement,
  Topping,
} from "../types";
import type { DataStore } from "./types";

const KEY = "cafe-pos:demo:v1";

type DB = {
  categories: Category[];
  products: Product[];
  toppings: Topping[];
  ingredients: Ingredient[];
  recipes: RecipeItem[];
  orders: Order[];
  movements: StockMovement[];
  seededAt: string;
};

function freshDB(): DB {
  const now = new Date();
  const history = generateHistory(now);
  const todayStart = startOfDay(now).getTime();
  const todayCount = history.filter((o) => new Date(o.createdAt).getTime() >= todayStart).length;
  return {
    categories: structuredClone(CATEGORIES),
    products: structuredClone(PRODUCTS),
    toppings: structuredClone(TOPPINGS),
    ingredients: structuredClone(INGREDIENTS),
    recipes: structuredClone(RECIPES),
    orders: [...history, ...generateLiveOrders(todayCount + 1, now)],
    movements: seedMovements(now),
    seededAt: now.toISOString(),
  };
}

export class LocalStore implements DataStore {
  mode = "demo" as const;
  private db: DB | null = null;
  private listeners = new Set<() => void>();

  constructor() {
    if (typeof window !== "undefined") {
      window.addEventListener("storage", (e) => {
        if (e.key === KEY) {
          this.db = null;
          this.emit();
        }
      });
    }
  }

  private get(): DB {
    if (this.db) return this.db;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        this.db = JSON.parse(raw) as DB;
        return this.db;
      }
    } catch {
      /* dữ liệu hỏng -> tạo lại */
    }
    this.db = freshDB();
    this.persist(false);
    return this.db;
  }

  private persist(emit = true) {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.db));
    } catch {
      // Đầy bộ nhớ: bỏ bớt lịch sử cũ nhất rồi thử lại
      if (this.db && this.db.orders.length > 500) {
        this.db.orders = this.db.orders.slice(Math.floor(this.db.orders.length / 3));
        localStorage.setItem(KEY, JSON.stringify(this.db));
      }
    }
    if (emit) this.emit();
  }

  private emit() {
    for (const l of this.listeners) l();
  }

  async load(scope: Scope): Promise<Snapshot> {
    const db = this.get();
    const availability = computeAvailability(db.products, db.recipes, db.ingredients);
    const base = {
      ready: true,
      categories: [...db.categories].sort((a, b) => a.sort - b.sort),
      toppings: db.toppings,
      availability,
    };
    if (scope === "menu") {
      return {
        ...base,
        products: db.products.filter((p) => p.active).sort((a, b) => a.sort - b.sort),
        ingredients: [],
        recipes: [],
        orders: [],
        movements: [],
      };
    }
    const todayStart = startOfDay(new Date()).getTime();
    return {
      ...base,
      products: [...db.products].sort((a, b) => a.sort - b.sort),
      ingredients: db.ingredients,
      recipes: db.recipes,
      orders: db.orders.filter(
        (o) => new Date(o.createdAt).getTime() >= todayStart || ["new", "preparing", "ready"].includes(o.status),
      ),
      movements: [...db.movements].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 300),
    };
  }

  subscribe(_scope: Scope, cb: () => void) {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  async placeOrder(input: PlaceOrderInput): Promise<Order> {
    this.db = null; // đọc lại bản mới nhất (tab khác có thể vừa trừ kho)
    const db = this.get();
    const { items, total, need } = prepareOrder(input.lines, db);
    const now = new Date();
    const todayStart = startOfDay(now).getTime();
    const number =
      db.orders.filter((o) => new Date(o.createdAt).getTime() >= todayStart).reduce((m, o) => Math.max(m, o.number), 0) + 1;
    const order: Order = {
      id: uid("o"),
      number,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      status: "new",
      items,
      total,
      source: input.source,
      dining: input.dining,
      table: input.dining === "here" ? input.table?.trim() || null : null,
      customerName: input.customerName?.trim().slice(0, 40) || null,
      note: input.note?.trim().slice(0, 200) || null,
      payment: input.payment,
      paid: input.source === "counter",
    };
    for (const [id, q] of need) {
      const ing = db.ingredients.find((i) => i.id === id)!;
      ing.stock = Math.round((ing.stock - q) * 100) / 100;
      db.movements.push({ id: uid("m"), ingredientId: id, delta: -q, reason: "order", orderId: order.id, createdAt: order.createdAt });
    }
    db.orders.push(order);
    this.persist();
    return order;
  }

  async setOrderStatus(id: string, status: OrderStatus) {
    this.db = null;
    const db = this.get();
    const o = db.orders.find((x) => x.id === id);
    if (!o || o.status === status) return;
    if (status === "cancelled" && o.status !== "cancelled") {
      // Hoàn nguyên liệu nếu huỷ đơn chưa giao
      const used = db.movements.filter((m) => m.orderId === id && m.reason === "order");
      for (const m of used) {
        const ing = db.ingredients.find((i) => i.id === m.ingredientId);
        if (ing) ing.stock = Math.round((ing.stock - m.delta) * 100) / 100;
        db.movements.push({ id: uid("m"), ingredientId: m.ingredientId, delta: -m.delta, reason: "cancel", orderId: id, createdAt: new Date().toISOString() });
      }
    }
    o.status = status;
    o.updatedAt = new Date().toISOString();
    this.persist();
  }

  async setOrderPaid(id: string, paid: boolean) {
    this.db = null;
    const o = this.get().orders.find((x) => x.id === id);
    if (!o) return;
    o.paid = paid;
    o.updatedAt = new Date().toISOString();
    this.persist();
  }

  async adjustStock(ingredientId: string, delta: number, reason: MovementReason, note?: string) {
    this.db = null;
    const db = this.get();
    const ing = db.ingredients.find((i) => i.id === ingredientId);
    if (!ing) throw new Error("Không tìm thấy nguyên liệu");
    const next = Math.round((ing.stock + delta) * 100) / 100;
    if (next < 0) throw new Error("Tồn kho không thể âm");
    ing.stock = next;
    db.movements.push({ id: uid("m"), ingredientId, delta, reason, note: note || null, createdAt: new Date().toISOString() });
    this.persist();
  }

  async saveIngredient(ing: Ingredient) {
    this.db = null;
    const db = this.get();
    const i = db.ingredients.findIndex((x) => x.id === ing.id);
    if (i >= 0) db.ingredients[i] = { ...ing, stock: db.ingredients[i].stock };
    else db.ingredients.push(ing);
    this.persist();
  }

  async deleteIngredient(id: string) {
    this.db = null;
    const db = this.get();
    if (db.recipes.some((r) => r.ingredientId === id)) throw new Error("Nguyên liệu đang dùng trong công thức, hãy gỡ khỏi món trước");
    db.ingredients = db.ingredients.filter((x) => x.id !== id);
    this.persist();
  }

  async saveProduct(product: Product, recipe: RecipeItem[]) {
    this.db = null;
    const db = this.get();
    const i = db.products.findIndex((x) => x.id === product.id);
    if (i >= 0) db.products[i] = product;
    else db.products.push({ ...product, sort: db.products.length + 1 });
    db.recipes = [...db.recipes.filter((r) => r.productId !== product.id), ...recipe.filter((r) => r.qty > 0)];
    this.persist();
  }

  async deleteProduct(id: string) {
    this.db = null;
    const db = this.get();
    db.products = db.products.filter((x) => x.id !== id);
    db.recipes = db.recipes.filter((r) => r.productId !== id);
    this.persist();
  }

  async fetchOrders(from: Date, to: Date): Promise<Order[]> {
    const a = from.getTime();
    const b = to.getTime();
    return this.get().orders.filter((o) => {
      const t = new Date(o.createdAt).getTime();
      return t >= a && t < b;
    });
  }

  async getUserEmail() {
    return "demo@quan.local";
  }
  async signIn() {}
  async signOut() {}

  async resetDemo() {
    this.db = freshDB();
    this.persist();
  }
}
