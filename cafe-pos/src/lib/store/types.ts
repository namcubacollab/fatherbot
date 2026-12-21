import type {
  Ingredient,
  MovementReason,
  Order,
  OrderStatus,
  PlaceOrderInput,
  Product,
  RecipeItem,
  Scope,
  Snapshot,
} from "../types";

export type StoreMode = "demo" | "supabase";

export interface DataStore {
  mode: StoreMode;
  load(scope: Scope): Promise<Snapshot>;
  /** Gọi cb khi dữ liệu đổi ở bất kỳ đâu (tab khác, thiết bị khác qua realtime) */
  subscribe(scope: Scope, cb: () => void): () => void;

  placeOrder(input: PlaceOrderInput): Promise<Order>;
  setOrderStatus(id: string, status: OrderStatus): Promise<void>;
  setOrderPaid(id: string, paid: boolean): Promise<void>;

  adjustStock(ingredientId: string, delta: number, reason: MovementReason, note?: string): Promise<void>;
  saveIngredient(ing: Ingredient): Promise<void>;
  deleteIngredient(id: string): Promise<void>;

  saveProduct(product: Product, recipe: RecipeItem[]): Promise<void>;
  deleteProduct(id: string): Promise<void>;

  fetchOrders(from: Date, to: Date): Promise<Order[]>;

  // Đăng nhập nhân viên (chỉ Supabase)
  getUserEmail(): Promise<string | null>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;

  /** Chỉ chế độ Demo: xoá dữ liệu, nạp lại dữ liệu mẫu */
  resetDemo?(): Promise<void>;
}
