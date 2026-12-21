"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { DrinkArt } from "@/components/DrinkArt";
import { PageHeader } from "@/components/staff/StaffShell";
import { useStore } from "@/components/StoreProvider";
import { Button, CloseButton, Field, Modal, Pill, cn, inputCls, useToast } from "@/components/ui";
import { formatVND, productCost, uid, unitCost } from "@/lib/domain";
import type { ArtKind, Product, RecipeItem } from "@/lib/types";

const ART_KINDS: { v: ArtKind; l: string }[] = [
  { v: "iced", l: "Ly đá" },
  { v: "hot", l: "Tách nóng" },
  { v: "tea", l: "Trà trái cây" },
  { v: "blended", l: "Đá xay" },
  { v: "cake", l: "Bánh lát" },
  { v: "croissant", l: "Croissant" },
  { v: "cookie", l: "Cookie" },
  { v: "loaf", l: "Bánh mì/loaf" },
];
const SWATCHES = ["#2b1a12", "#6b3f24", "#a8692f", "#c79a6b", "#e8d2b4", "#e98a3f", "#f0a6a8", "#e7c76a", "#8cb36a", "#7aa257", "#b98455", "#f1ead8"];

export default function MenuPage() {
  const { data, store } = useStore();
  const toast = useToast();
  const [editing, setEditing] = useState<{ p: Product; recipe: RecipeItem[]; isNew: boolean } | null>(null);

  const open = (p: Product) => setEditing({ p: structuredClone(p), recipe: data.recipes.filter((r) => r.productId === p.id).map((r) => ({ ...r })), isNew: false });
  const create = () => {
    const id = uid("p");
    setEditing({
      isNew: true,
      recipe: [],
      p: {
        id,
        categoryId: data.categories[0]?.id ?? "coffee",
        name: "",
        description: "",
        price: 35000,
        art: { kind: "iced", base: "#6b3f24", top: "#c79a6b" },
        sizes: [
          { id: "M", label: "M", priceDelta: 0, multiplier: 1 },
          { id: "L", label: "L", priceDelta: 8000, multiplier: 1.4 },
        ],
        toppingIds: [],
        allowSugar: true,
        allowIce: true,
        active: true,
        badge: null,
        sort: data.products.length + 1,
      },
    });
  };

  return (
    <div className="paper-grain min-h-dvh">
      <PageHeader title="Thực đơn" sub="Giá vốn tính tự động từ công thức. Ẩn món để tạm ngừng bán trên iPad.">
        <Button onClick={create}>
          <Plus className="size-4" /> Thêm món
        </Button>
      </PageHeader>

      <div className="space-y-8 px-5 pb-10 md:px-8">
        {data.categories.map((c) => {
          const list = data.products.filter((p) => p.categoryId === c.id);
          if (!list.length) return null;
          return (
            <section key={c.id}>
              <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
                <span aria-hidden>{c.icon}</span> {c.name} <span className="text-sm font-medium text-latte">{list.length}</span>
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {list.map((p) => {
                  const cost = productCost(p, data.recipes, data.ingredients);
                  const margin = p.price > 0 ? (p.price - cost) / p.price : 0;
                  const avail = data.availability[p.id];
                  return (
                    <div key={p.id} className={cn("flex gap-4 rounded-[24px] border border-line bg-paper p-4 shadow-card", !p.active && "opacity-60")}>
                      <button onClick={() => open(p)} className="press shrink-0" aria-label={`Sửa ${p.name}`}>
                        <DrinkArt art={p.art} className="size-24" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <button onClick={() => open(p)} className="text-left font-bold leading-tight hover:text-caramel-deep">{p.name}</button>
                          <span className="font-bold tabular">{formatVND(p.price)}</span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {!p.active ? <Pill>Đang ẩn</Pill> : avail === 0 ? <Pill tone="bad">Hết nguyên liệu</Pill> : avail != null && avail <= 5 ? <Pill tone="warn">Còn {avail} phần</Pill> : <Pill tone="good">Đang bán</Pill>}
                          {p.badge && <Pill tone="accent">{p.badge}</Pill>}
                        </div>
                        <p className="mt-2 text-sm text-mocha">
                          Giá vốn <b className="tabular text-espresso">{formatVND(cost)}</b> · Lãi gộp{" "}
                          <b className={cn("tabular", margin < 0.55 ? "text-honey" : "text-leaf")}>{Math.round(margin * 100)}%</b>
                        </p>
                        <div className="mt-2 flex gap-1">
                          <Button size="sm" variant="soft" onClick={() => open(p)}>Sửa</Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={async () => {
                              await store.saveProduct({ ...p, active: !p.active }, data.recipes.filter((r) => r.productId === p.id));
                              toast(p.active ? `Đã ẩn ${p.name} khỏi iPad` : `${p.name} đã bán trở lại`);
                            }}
                          >
                            {p.active ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                            {p.active ? "Ẩn" : "Hiện"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} label="Sửa món" side="right">
        {editing && <Editor key={editing.p.id} initial={editing} onClose={() => setEditing(null)} />}
      </Modal>
    </div>
  );
}

function Editor({ initial, onClose }: { initial: { p: Product; recipe: RecipeItem[]; isNew: boolean }; onClose: () => void }) {
  const { data, store } = useStore();
  const toast = useToast();
  const [p, setP] = useState(initial.p);
  const [recipe, setRecipe] = useState(initial.recipe);
  const [err, setErr] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const hasL = p.sizes.length > 1;

  useEffect(() => setErr(null), [p, recipe]);

  const need = new Map(recipe.map((r) => [r.ingredientId, r.qty] as [string, number]));
  const cost = unitCost(need, data.ingredients);
  const margin = p.price > 0 ? (p.price - cost) / p.price : 0;
  const set = <K extends keyof Product>(k: K, v: Product[K]) => setP((x) => ({ ...x, [k]: v }));

  const save = async () => {
    if (!p.name.trim()) return setErr("Cần nhập tên món");
    if (!(p.price >= 0)) return setErr("Giá không hợp lệ");
    try {
      await store.saveProduct({ ...p, name: p.name.trim() }, recipe.filter((r) => r.ingredientId && r.qty > 0).map((r) => ({ ...r, productId: p.id })));
      toast(initial.isNew ? `Đã thêm ${p.name}` : `Đã lưu ${p.name}`);
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Không lưu được");
    }
  };

  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-paper/95 px-6 py-4 backdrop-blur">
        <h2 className="font-display text-2xl font-semibold">{initial.isNew ? "Món mới" : "Sửa món"}</h2>
        <CloseButton onClick={onClose} className="ml-auto" />
      </div>
      <div className="flex-1 space-y-6 p-6">
        <div className="flex gap-4 rounded-3xl bg-foam/60 p-4">
          <DrinkArt art={p.art} animated className="size-32 shrink-0" />
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {ART_KINDS.map((k) => (
                <button key={k.v} onClick={() => set("art", { ...p.art, kind: k.v })} className={cn("press rounded-full px-3 py-1 text-xs font-semibold", p.art.kind === k.v ? "bg-espresso text-cream" : "bg-paper text-roast")}>
                  {k.l}
                </button>
              ))}
            </div>
            <ColorRow label="Màu chính" value={p.art.base} onChange={(c) => set("art", { ...p.art, base: c })} />
            <ColorRow label="Lớp phụ" value={p.art.top ?? "#f1ead8"} onChange={(c) => set("art", { ...p.art, top: c })} />
          </div>
        </div>

        <Field label="Tên món">
          <input className={inputCls} value={p.name} onChange={(e) => set("name", e.target.value)} placeholder="Ví dụ: Cà phê dừa" autoFocus={initial.isNew} />
        </Field>
        <Field label="Mô tả ngắn" hint="Hiện dưới tên món trên iPad, nên dưới 60 ký tự.">
          <input className={inputCls} value={p.description} onChange={(e) => set("description", e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nhóm">
            <select className={inputCls} value={p.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
              {data.categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Giá bán (đ)">
            <input inputMode="numeric" className={cn(inputCls, "tabular")} value={p.price} onChange={(e) => set("price", Number(e.target.value.replace(/\D/g, "")) || 0)} />
          </Field>
        </div>
        <Field label="Nhãn nổi bật" hint="Ví dụ: Bán chạy, Mới. Để trống nếu không cần.">
          <input className={inputCls} value={p.badge ?? ""} onChange={(e) => set("badge", e.target.value || null)} />
        </Field>

        <div className="space-y-2">
          <p className="text-sm font-semibold text-roast">Tuỳ chọn cho khách</p>
          <div className="flex flex-wrap gap-2">
            <Toggle
              on={hasL}
              onClick={() =>
                set(
                  "sizes",
                  hasL
                    ? [{ id: "S", label: "Tiêu chuẩn", priceDelta: 0, multiplier: 1 }]
                    : [
                        { id: "M", label: "M", priceDelta: 0, multiplier: 1 },
                        { id: "L", label: "L", priceDelta: 8000, multiplier: 1.4 },
                      ],
                )
              }
            >
              Có size M / L
            </Toggle>
            <Toggle on={p.allowSugar} onClick={() => set("allowSugar", !p.allowSugar)}>Chọn độ ngọt</Toggle>
            <Toggle on={p.allowIce} onClick={() => set("allowIce", !p.allowIce)}>Chọn lượng đá</Toggle>
          </div>
          {hasL && (
            <div className="grid grid-cols-2 gap-3 rounded-2xl bg-foam/60 p-3">
              <Field label="Size L cộng thêm (đ)">
                <input inputMode="numeric" className={inputCls} value={p.sizes[1].priceDelta} onChange={(e) => set("sizes", [p.sizes[0], { ...p.sizes[1], priceDelta: Number(e.target.value.replace(/\D/g, "")) || 0 }])} />
              </Field>
              <Field label="Nguyên liệu size L (lần)">
                <input inputMode="decimal" className={inputCls} value={p.sizes[1].multiplier} onChange={(e) => set("sizes", [p.sizes[0], { ...p.sizes[1], multiplier: Number(e.target.value.replace(/[^0-9.]/g, "")) || 1 }])} />
              </Field>
            </div>
          )}
          {data.toppings.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {data.toppings.map((t) => (
                <Toggle key={t.id} on={p.toppingIds.includes(t.id)} onClick={() => set("toppingIds", p.toppingIds.includes(t.id) ? p.toppingIds.filter((x) => x !== t.id) : [...p.toppingIds, t.id])}>
                  {t.name} +{formatVND(t.price)}
                </Toggle>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="mb-2 flex items-end justify-between">
            <div>
              <p className="text-sm font-semibold text-roast">Công thức (1 phần{hasL ? " size M" : ""})</p>
              <p className="text-xs text-mocha">Mỗi đơn sẽ trừ kho đúng theo định lượng này.</p>
            </div>
            <Button size="sm" variant="soft" onClick={() => setRecipe((r) => [...r, { productId: p.id, ingredientId: "", qty: 0 }])}>
              <Plus className="size-4" /> Nguyên liệu
            </Button>
          </div>
          <ul className="space-y-2">
            {recipe.map((r, k) => {
              const ing = data.ingredients.find((i) => i.id === r.ingredientId);
              return (
                <li key={k} className="grid grid-cols-[minmax(0,1fr)_110px_auto] items-center gap-2">
                  <select
                    aria-label="Nguyên liệu"
                    className={inputCls}
                    value={r.ingredientId}
                    onChange={(e) => setRecipe((xs) => xs.map((x, j) => (j === k ? { ...x, ingredientId: e.target.value } : x)))}
                  >
                    <option value="">Chọn nguyên liệu…</option>
                    {data.ingredients.map((i) => (
                      <option key={i.id} value={i.id} disabled={recipe.some((x, j) => j !== k && x.ingredientId === i.id)}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                  <div className="relative">
                    <input
                      aria-label="Định lượng"
                      inputMode="decimal"
                      className={cn(inputCls, "pr-10 tabular")}
                      value={r.qty || ""}
                      onChange={(e) => setRecipe((xs) => xs.map((x, j) => (j === k ? { ...x, qty: Number(e.target.value.replace(/[^0-9.]/g, "")) || 0 } : x)))}
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-mocha">{ing?.unit ?? ""}</span>
                  </div>
                  <button onClick={() => setRecipe((xs) => xs.filter((_, j) => j !== k))} className="press grid size-10 place-items-center rounded-full text-mocha hover:bg-berry-soft hover:text-berry" aria-label="Bỏ nguyên liệu">
                    <Trash2 className="size-4" />
                  </button>
                </li>
              );
            })}
            {recipe.length === 0 && <li className="rounded-2xl border-2 border-dashed border-line px-4 py-5 text-center text-sm text-mocha">Chưa có công thức: món sẽ không bị giới hạn bởi tồn kho.</li>}
          </ul>
          <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-espresso p-4 text-cream">
            <div>
              <p className="text-xs text-cream/70">Giá vốn</p>
              <p className="font-bold tabular">{formatVND(cost)}</p>
            </div>
            <div>
              <p className="text-xs text-cream/70">Lãi gộp / ly</p>
              <p className="font-bold tabular">{formatVND(p.price - cost)}</p>
            </div>
            <div>
              <p className="text-xs text-cream/70">Biên lãi gộp</p>
              <p className={cn("font-bold tabular", margin < 0.55 ? "text-[#f6c66a]" : "text-[#8fd6a5]")}>{Math.round(margin * 100)}%</p>
            </div>
          </div>
          {margin < 0.55 && p.price > 0 && <p className="mt-2 text-sm text-honey">Biên lãi gộp dưới 55%: cân nhắc tăng giá hoặc giảm định lượng.</p>}
        </div>
        {err && <p role="alert" className="rounded-2xl bg-berry-soft px-4 py-3 text-sm font-medium text-berry">{err}</p>}
      </div>
      <div className="sticky bottom-0 flex items-center gap-2 border-t border-line bg-paper px-6 py-4">
        {!initial.isNew &&
          (confirmDel ? (
            <Button
              variant="danger"
              onClick={async () => {
                await store.deleteProduct(p.id);
                toast(`Đã xoá ${p.name}`);
                onClose();
              }}
            >
              Bấm lần nữa để xoá
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => setConfirmDel(true)}>
              <Trash2 className="size-4" /> Xoá món
            </Button>
          ))}
        <div className="ml-auto flex gap-2">
          <Button variant="ghost" onClick={onClose}>Huỷ</Button>
          <Button onClick={save}>Lưu món</Button>
        </div>
      </div>
    </div>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn("press rounded-full border-2 px-3.5 py-1.5 text-sm font-semibold", on ? "border-caramel bg-caramel-soft text-caramel-deep" : "border-line text-mocha")}>
      {children}
    </button>
  );
}

function ColorRow({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-16 shrink-0 text-xs font-semibold text-mocha">{label}</span>
      <div className="flex flex-wrap gap-1">
        {SWATCHES.map((c) => (
          <button key={c} onClick={() => onChange(c)} aria-label={`Màu ${c}`} className={cn("size-6 rounded-full border-2", value === c ? "border-espresso" : "border-paper")} style={{ background: c }} />
        ))}
      </div>
    </div>
  );
}
