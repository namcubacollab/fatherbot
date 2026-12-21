// Sinh supabase/seed.sql từ src/lib/seed.ts để dữ liệu mẫu hai chế độ luôn khớp nhau.
// Chạy: npm run gen:seed
import { writeFileSync } from "node:fs";
import { CATEGORIES, INGREDIENTS, PRODUCTS, RECIPES, TOPPINGS } from "../src/lib/seed";

const q = (v: unknown): string => {
  if (v === null || v === undefined) return "null";
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v) && v.every((x) => typeof x === "string")) return `array[${v.map(q).join(",")}]::text[]`;
  if (typeof v === "object") return `${q(JSON.stringify(v))}::jsonb`;
  return `'${String(v).replace(/'/g, "''")}'`;
};
const rows = (table: string, cols: string[], data: unknown[][], conflict: string) =>
  `insert into public.${table} (${cols.join(", ")}) values\n${data.map((r) => `  (${r.map(q).join(", ")})`).join(",\n")}\non conflict (${conflict}) do nothing;\n`;

const sql = [
  "-- Thực đơn, kho và công thức mẫu. Sinh tự động bởi scripts/gen-seed-sql.ts, đừng sửa tay.",
  "-- Chạy sau schema.sql. Chạy lại nhiều lần không sao (bỏ qua dòng đã có).\n",
  rows("categories", ["id", "name", "sort", "icon"], CATEGORIES.map((c) => [c.id, c.name, c.sort, c.icon]), "id"),
  rows("ingredients", ["id", "name", "unit", "stock", "low_threshold", "cost_per_unit"], INGREDIENTS.map((i) => [i.id, i.name, i.unit, i.stock, i.lowThreshold, i.costPerUnit]), "id"),
  rows("toppings", ["id", "name", "price", "ingredient_id", "qty"], TOPPINGS.map((t) => [t.id, t.name, t.price, t.ingredientId ?? null, t.qty ?? null]), "id"),
  rows(
    "products",
    ["id", "category_id", "name", "description", "price", "art", "sizes", "topping_ids", "allow_sugar", "allow_ice", "active", "badge", "sort"],
    PRODUCTS.map((p) => [p.id, p.categoryId, p.name, p.description, p.price, p.art, p.sizes, p.toppingIds, p.allowSugar, p.allowIce, p.active, p.badge ?? null, p.sort]),
    "id",
  ),
  rows("recipes", ["product_id", "ingredient_id", "qty"], RECIPES.map((r) => [r.productId, r.ingredientId, r.qty]), "product_id, ingredient_id"),
].join("\n");

writeFileSync(new URL("../supabase/seed.sql", import.meta.url), sql);
console.log("Đã ghi supabase/seed.sql");
