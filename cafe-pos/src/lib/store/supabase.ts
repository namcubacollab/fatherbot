// Chế độ Supabase: dữ liệu dùng chung cho mọi thiết bị (iPad khách, máy quầy, điện thoại chủ quán).

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { computeAvailability, startOfDay } from "../domain";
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

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const mapCategory = (r: Row): Category => ({ id: r.id, name: r.name, sort: r.sort, icon: r.icon });
const mapTopping = (r: Row): Topping => ({
  id: r.id,
  name: r.name,
  price: Number(r.price),
  ingredientId: r.ingredient_id,
  qty: r.qty == null ? null : Number(r.qty),
});
const mapProduct = (r: Row): Product => ({
  id: r.id,
  categoryId: r.category_id,
  name: r.name,
  description: r.description ?? "",
  price: Number(r.price),
  art: r.art,
  sizes: r.sizes ?? [],
  toppingIds: r.topping_ids ?? [],
  allowSugar: r.allow_sugar,
  allowIce: r.allow_ice,
  active: r.active,
  badge: r.badge,
  sort: r.sort,
});
const productRow = (p: Product): Row => ({
  id: p.id,
  category_id: p.categoryId,
  name: p.name,
  description: p.description,
  price: p.price,
  art: p.art,
  sizes: p.sizes,
  topping_ids: p.toppingIds,
  allow_sugar: p.allowSugar,
  allow_ice: p.allowIce,
  active: p.active,
  badge: p.badge ?? null,
  sort: p.sort,
});
const mapIngredient = (r: Row): Ingredient => ({
  id: r.id,
  name: r.name,
  unit: r.unit,
  stock: Number(r.stock),
  lowThreshold: Number(r.low_threshold),
  costPerUnit: Number(r.cost_per_unit),
});
const mapRecipe = (r: Row): RecipeItem => ({ productId: r.product_id, ingredientId: r.ingredient_id, qty: Number(r.qty) });
export const mapOrder = (r: Row): Order => ({
  id: r.id,
  number: r.number,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  status: r.status,
  items: r.items ?? [],
  total: Number(r.total),
  source: r.source,
  dining: r.dining,
  table: r.table_label,
  customerName: r.customer_name,
  note: r.note,
  payment: r.payment,
  paid: r.paid,
});
export const orderRow = (o: Order): Row => ({
  number: o.number,
  created_at: o.createdAt,
  updated_at: o.updatedAt,
  status: o.status,
  items: o.items,
  total: o.total,
  source: o.source,
  dining: o.dining,
  table_label: o.table ?? null,
  customer_name: o.customerName ?? null,
  note: o.note ?? null,
  payment: o.payment,
  paid: o.paid,
});
const mapMovement = (r: Row): StockMovement => ({
  id: r.id,
  ingredientId: r.ingredient_id,
  delta: Number(r.delta),
  reason: r.reason,
  orderId: r.order_id,
  note: r.note,
  createdAt: r.created_at,
});

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return (res.data ?? []) as T;
}

export class SupabaseStore implements DataStore {
  mode = "supabase" as const;
  sb: SupabaseClient;

  constructor(url: string, key: string) {
    this.sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });
  }

  async load(scope: Scope): Promise<Snapshot> {
    if (scope === "menu") {
      const data = check(await this.sb.rpc("get_menu")) as Row;
      return {
        ready: true,
        categories: (data.categories ?? []).map(mapCategory),
        toppings: (data.toppings ?? []).map(mapTopping),
        products: (data.products ?? []).map(mapProduct),
        availability: data.availability ?? {},
        ingredients: [],
        recipes: [],
        orders: [],
        movements: [],
      };
    }
    const today = startOfDay(new Date()).toISOString();
    const [c, t, p, i, r, o, m] = await Promise.all([
      this.sb.from("categories").select("*").order("sort"),
      this.sb.from("toppings").select("*"),
      this.sb.from("products").select("*").order("sort"),
      this.sb.from("ingredients").select("*").order("name"),
      this.sb.from("recipes").select("*"),
      this.sb
        .from("orders")
        .select("*")
        .or(`created_at.gte."${today}",status.in.(new,preparing,ready)`)
        .order("created_at", { ascending: true })
        .limit(2000),
      this.sb.from("stock_movements").select("*").order("created_at", { ascending: false }).limit(300),
    ]);
    const products = check(p).map(mapProduct);
    const ingredients = check(i).map(mapIngredient);
    const recipes = check(r).map(mapRecipe);
    return {
      ready: true,
      categories: check(c).map(mapCategory),
      toppings: check(t).map(mapTopping),
      products,
      ingredients,
      recipes,
      availability: computeAvailability(products, recipes, ingredients),
      orders: check(o).map(mapOrder),
      movements: check(m).map(mapMovement),
    };
  }

  subscribe(scope: Scope, cb: () => void) {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const fire = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(cb, 250);
    };
    const channel = this.sb.channel(`cafe-${scope}-${Math.random().toString(36).slice(2)}`);
    channel.on("postgres_changes", { event: "*", schema: "public", table: "products" }, fire);
    if (scope === "staff") {
      channel
        .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, fire)
        .on("postgres_changes", { event: "*", schema: "public", table: "ingredients" }, fire);
    }
    channel.subscribe();
    // Khách không có quyền nghe bảng kho, nên làm mới tình trạng "hết món" định kỳ
    const poll = setInterval(cb, scope === "menu" ? 20000 : 60000);
    return () => {
      clearInterval(poll);
      if (timer) clearTimeout(timer);
      this.sb.removeChannel(channel);
    };
  }

  async placeOrder(input: PlaceOrderInput): Promise<Order> {
    const data = check(await this.sb.rpc("place_order", { payload: input }));
    return mapOrder(data as Row);
  }

  async setOrderStatus(id: string, status: OrderStatus) {
    check(await this.sb.rpc("set_order_status", { p_id: id, p_status: status }));
  }

  async setOrderPaid(id: string, paid: boolean) {
    check(await this.sb.from("orders").update({ paid, updated_at: new Date().toISOString() }).eq("id", id));
  }

  async adjustStock(ingredientId: string, delta: number, reason: MovementReason, note?: string) {
    check(await this.sb.rpc("adjust_stock", { p_ingredient: ingredientId, p_delta: delta, p_reason: reason, p_note: note ?? null }));
  }

  async saveIngredient(ing: Ingredient) {
    const row = { id: ing.id, name: ing.name, unit: ing.unit, low_threshold: ing.lowThreshold, cost_per_unit: ing.costPerUnit };
    const exists = check(await this.sb.from("ingredients").select("id").eq("id", ing.id)).length > 0;
    if (exists) check(await this.sb.from("ingredients").update(row).eq("id", ing.id));
    else check(await this.sb.from("ingredients").insert({ ...row, stock: ing.stock }));
  }

  async deleteIngredient(id: string) {
    const used = check(await this.sb.from("recipes").select("product_id").eq("ingredient_id", id).limit(1));
    if (used.length) throw new Error("Nguyên liệu đang dùng trong công thức, hãy gỡ khỏi món trước");
    check(await this.sb.from("ingredients").delete().eq("id", id));
  }

  async saveProduct(product: Product, recipe: RecipeItem[]) {
    check(await this.sb.from("products").upsert(productRow(product)));
    check(await this.sb.from("recipes").delete().eq("product_id", product.id));
    const rows = recipe.filter((r) => r.qty > 0).map((r) => ({ product_id: product.id, ingredient_id: r.ingredientId, qty: r.qty }));
    if (rows.length) check(await this.sb.from("recipes").insert(rows));
  }

  async deleteProduct(id: string) {
    // Đơn cũ vẫn giữ tên món trong items, nên xoá món không làm mất báo cáo
    check(await this.sb.from("products").delete().eq("id", id));
  }

  async fetchOrders(from: Date, to: Date): Promise<Order[]> {
    const out: Order[] = [];
    const page = 1000;
    for (let offset = 0; offset < 50000; offset += page) {
      const rows = check(
        await this.sb
          .from("orders")
          .select("*")
          .gte("created_at", from.toISOString())
          .lt("created_at", to.toISOString())
          .order("created_at")
          .range(offset, offset + page - 1),
      );
      out.push(...rows.map(mapOrder));
      if (rows.length < page) break;
    }
    return out;
  }

  /** Nạp lịch sử bán hàng mẫu (chỉ dùng để thử báo cáo) */
  async importOrders(orders: Order[]) {
    for (let k = 0; k < orders.length; k += 500) {
      check(await this.sb.from("orders").insert(orders.slice(k, k + 500).map(orderRow)));
    }
  }

  async getUserEmail() {
    const { data } = await this.sb.auth.getSession();
    return data.session?.user.email ?? null;
  }

  async signIn(email: string, password: string) {
    const { error } = await this.sb.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message === "Invalid login credentials" ? "Sai email hoặc mật khẩu" : error.message);
  }

  async signOut() {
    await this.sb.auth.signOut();
  }
}
