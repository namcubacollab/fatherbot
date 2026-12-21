// Kiểu dữ liệu dùng chung cho cả chế độ Demo (lưu trên trình duyệt) và Supabase.

export type ArtKind = "iced" | "hot" | "tea" | "blended" | "cake" | "croissant" | "cookie" | "loaf";

export type ArtSpec = {
  kind: ArtKind;
  /** Màu chính của đồ uống / bánh */
  base: string;
  /** Lớp thứ hai (sữa, kem, lớp bánh) */
  top?: string;
  /** Điểm nhấn (lát trái cây, topping) */
  accent?: string;
};

export type Category = {
  id: string;
  name: string;
  sort: number;
  icon: string;
};

export type SizeOption = {
  id: string;
  label: string;
  priceDelta: number;
  /** Hệ số nhân định lượng công thức (L = 1.4 lần nguyên liệu) */
  multiplier: number;
};

export type Topping = {
  id: string;
  name: string;
  price: number;
  ingredientId?: string | null;
  qty?: number | null;
};

export type Product = {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  art: ArtSpec;
  sizes: SizeOption[];
  toppingIds: string[];
  allowSugar: boolean;
  allowIce: boolean;
  active: boolean;
  badge?: string | null;
  sort: number;
};

export type Unit = "g" | "ml" | "cái";

export type Ingredient = {
  id: string;
  name: string;
  unit: Unit;
  stock: number;
  lowThreshold: number;
  /** Giá vốn trên 1 đơn vị (đ/g, đ/ml, đ/cái) */
  costPerUnit: number;
};

export type RecipeItem = {
  productId: string;
  ingredientId: string;
  qty: number;
};

export type OrderStatus = "new" | "preparing" | "ready" | "done" | "cancelled";

export type OrderItem = {
  productId: string;
  name: string;
  categoryId: string;
  sizeLabel?: string | null;
  multiplier: number;
  toppings: { id: string; name: string; price: number }[];
  sugar?: string | null;
  ice?: string | null;
  note?: string | null;
  qty: number;
  unitPrice: number;
  unitCost: number;
};

export type PaymentMethod = "counter" | "transfer";
export type OrderSource = "kiosk" | "counter";
export type DiningMode = "here" | "togo";

export type Order = {
  id: string;
  number: number;
  createdAt: string;
  updatedAt: string;
  status: OrderStatus;
  items: OrderItem[];
  total: number;
  source: OrderSource;
  dining: DiningMode;
  table?: string | null;
  customerName?: string | null;
  note?: string | null;
  payment: PaymentMethod;
  paid: boolean;
};

export type MovementReason = "order" | "restock" | "waste" | "count" | "cancel";

export type StockMovement = {
  id: string;
  ingredientId: string;
  delta: number;
  reason: MovementReason;
  orderId?: string | null;
  note?: string | null;
  createdAt: string;
};

/** Một dòng trong giỏ hàng (phía khách) */
export type CartLine = {
  key: string;
  productId: string;
  sizeId?: string | null;
  toppingIds: string[];
  sugar?: string | null;
  ice?: string | null;
  note?: string | null;
  qty: number;
};

export type PlaceOrderInput = {
  lines: CartLine[];
  source: OrderSource;
  dining: DiningMode;
  table?: string | null;
  customerName?: string | null;
  note?: string | null;
  payment: PaymentMethod;
};

export type Scope = "menu" | "staff";

export type Snapshot = {
  ready: boolean;
  categories: Category[];
  products: Product[];
  toppings: Topping[];
  /** Số phần còn có thể làm của mỗi món; null = không giới hạn (chưa gắn công thức) */
  availability: Record<string, number | null>;
  ingredients: Ingredient[];
  recipes: RecipeItem[];
  /** Đơn đang xử lý + đơn hôm nay */
  orders: Order[];
  movements: StockMovement[];
};

export const EMPTY_SNAPSHOT: Snapshot = {
  ready: false,
  categories: [],
  products: [],
  toppings: [],
  availability: {},
  ingredients: [],
  recipes: [],
  orders: [],
  movements: [],
};
