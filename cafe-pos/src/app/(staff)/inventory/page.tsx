"use client";

import { useEffect, useMemo, useState } from "react";
import { ClipboardList, Copy, History, PackagePlus, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/staff/StaffShell";
import { useStore } from "@/components/StoreProvider";
import { Button, Field, Modal, Pill, cn, inputCls, useToast } from "@/components/ui";
import { addDays, formatQty, formatVND, stockLevel, uid } from "@/lib/domain";
import type { Ingredient, MovementReason, Order, Unit } from "@/lib/types";

const REASON_LABEL: Record<MovementReason, string> = {
  order: "Bán hàng",
  restock: "Nhập hàng",
  waste: "Hao hụt",
  count: "Kiểm kê",
  cancel: "Hoàn đơn huỷ",
};

export default function InventoryPage() {
  const { data, store } = useStore();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "attention">("all");
  const [tab, setTab] = useState<"stock" | "history">("stock");
  const [adjust, setAdjust] = useState<Ingredient | null>(null);
  const [edit, setEdit] = useState<Ingredient | null>(null);
  const [shopping, setShopping] = useState(false);
  const [week, setWeek] = useState<Order[] | null>(null);

  // Mức dùng trung bình 7 ngày qua để dự báo "đủ dùng bao lâu"
  useEffect(() => {
    const to = new Date();
    store.fetchOrders(addDays(to, -7), to).then(setWeek).catch(() => setWeek([]));
  }, [store, data.orders.length]);

  const daily = useMemo(() => {
    const use = new Map<string, number>();
    if (!week) return use;
    for (const o of week) {
      if (o.status === "cancelled") continue;
      for (const it of o.items) {
        for (const r of data.recipes) {
          if (r.productId !== it.productId) continue;
          const counted = data.ingredients.find((x) => x.id === r.ingredientId)?.unit === "cái";
          use.set(r.ingredientId, (use.get(r.ingredientId) ?? 0) + r.qty * (counted ? 1 : it.multiplier || 1) * it.qty);
        }
        for (const t of it.toppings) {
          const tp = data.toppings.find((x) => x.id === t.id);
          if (tp?.ingredientId && tp.qty) use.set(tp.ingredientId, (use.get(tp.ingredientId) ?? 0) + tp.qty * it.qty);
        }
      }
    }
    for (const [k, v] of use) use.set(k, v / 7);
    return use;
  }, [week, data.recipes, data.toppings, data.ingredients]);

  const rows = data.ingredients
    .filter((i) => i.name.toLowerCase().includes(q.trim().toLowerCase()))
    .filter((i) => filter === "all" || stockLevel(i) !== "ok" || daysLeft(i) < 3)
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "vi"));

  function daysLeft(i: Ingredient) {
    const d = daily.get(i.id) ?? 0;
    return d > 0 ? i.stock / d : Infinity;
  }
  function rank(i: Ingredient) {
    const l = stockLevel(i);
    return l === "out" ? 0 : l === "low" ? 1 : daysLeft(i) < 3 ? 2 : 3;
  }

  const value = data.ingredients.reduce((s, i) => s + i.stock * i.costPerUnit, 0);
  const lowCount = data.ingredients.filter((i) => stockLevel(i) === "low").length;
  const outCount = data.ingredients.filter((i) => stockLevel(i) === "out").length;
  const blocked = data.products.filter((p) => p.active && data.availability[p.id] === 0);

  const toBuy = data.ingredients
    .map((i) => {
      const target = Math.max(i.lowThreshold * 2, (daily.get(i.id) ?? 0) * 7 + i.lowThreshold);
      return { i, need: Math.max(0, target - i.stock) };
    })
    .filter((x) => x.need > 0 && (stockLevel(x.i) !== "ok" || daysLeft(x.i) < 4))
    .sort((a, b) => rank(a.i) - rank(b.i));

  return (
    <div className="paper-grain min-h-dvh">
      <PageHeader title="Kho nguyên liệu" sub="Tự trừ theo công thức mỗi khi có đơn, hoàn lại khi huỷ đơn.">
        <Button variant="outline" onClick={() => setShopping(true)}>
          <ClipboardList className="size-4" /> Danh sách cần nhập {toBuy.length > 0 && <Pill tone="warn">{toBuy.length}</Pill>}
        </Button>
        <Button onClick={() => setEdit({ id: uid("i"), name: "", unit: "g", stock: 0, lowThreshold: 0, costPerUnit: 0 })}>
          <Plus className="size-4" /> Thêm nguyên liệu
        </Button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 px-5 md:px-8 lg:grid-cols-4">
        <Kpi label="Giá trị tồn kho" value={formatVND(value)} note={`${data.ingredients.length} nguyên liệu`} />
        <Kpi label="Sắp hết" value={String(lowCount)} note="Dưới ngưỡng cảnh báo" tone={lowCount ? "warn" : "good"} />
        <Kpi label="Đã hết" value={String(outCount)} note="Cần nhập ngay" tone={outCount ? "bad" : "good"} />
        <Kpi
          label="Món đang tạm hết"
          value={String(blocked.length)}
          note={blocked.length ? blocked.map((p) => p.name).join(", ") : "Thực đơn đủ món"}
          tone={blocked.length ? "bad" : "good"}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 px-5 pt-6 md:px-8">
        <div className="flex rounded-full bg-foam p-1" role="tablist">
          {(
            [
              ["stock", "Tồn kho", PackagePlus],
              ["history", "Lịch sử nhập xuất", History],
            ] as const
          ).map(([v, l, Icon]) => (
            <button key={v} role="tab" aria-selected={tab === v} onClick={() => setTab(v)} className={cn("press flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold", tab === v ? "bg-paper shadow-card" : "text-mocha")}>
              <Icon className="size-4" /> {l}
            </button>
          ))}
        </div>
        {tab === "stock" && (
          <>
            <div className="relative ml-auto">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-latte" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm nguyên liệu" className={cn(inputCls, "h-11 w-56 rounded-full pl-9")} aria-label="Tìm nguyên liệu" />
            </div>
            <div className="flex rounded-full bg-foam p-1">
              {(
                [
                  ["all", "Tất cả"],
                  ["attention", "Cần chú ý"],
                ] as const
              ).map(([v, l]) => (
                <button key={v} aria-pressed={filter === v} onClick={() => setFilter(v)} className={cn("press h-9 rounded-full px-4 text-sm font-semibold", filter === v ? "bg-espresso text-cream" : "text-mocha")}>
                  {l}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {tab === "stock" ? (
        <div className="px-5 py-4 md:px-8">
          <div className="overflow-hidden rounded-[28px] border border-line bg-paper shadow-card">
            <div className="hidden grid-cols-[minmax(0,2.2fr)_minmax(0,2.4fr)_minmax(0,1.3fr)_minmax(0,1fr)_auto] gap-4 border-b border-line bg-foam/50 px-5 py-3 text-sm font-semibold text-mocha md:grid">
              <span>Nguyên liệu</span>
              <span>Tồn kho so với ngưỡng</span>
              <span>Đủ dùng</span>
              <span className="text-right">Giá trị</span>
              <span className="w-[178px]" />
            </div>
            <ul className="divide-y divide-line">
              {rows.map((i) => {
                const lvl = stockLevel(i);
                const dl = daysLeft(i);
                const scale = Math.max(i.lowThreshold * 3, i.stock, 1);
                return (
                  <li key={i.id} className="grid grid-cols-2 items-center gap-x-4 gap-y-2 px-5 py-3.5 md:grid-cols-[minmax(0,2.2fr)_minmax(0,2.4fr)_minmax(0,1.3fr)_minmax(0,1fr)_auto]">
                    <div className="col-span-2 min-w-0 md:col-span-1">
                      <p className="truncate font-semibold">{i.name}</p>
                      <p className="text-sm text-mocha">{formatVND(i.costPerUnit)}/{i.unit}</p>
                    </div>
                    <div className="col-span-2 md:col-span-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-bold tabular">{formatQty(i.stock, i.unit)}</span>
                        {lvl === "out" ? <Pill tone="bad">Hết hàng</Pill> : lvl === "low" ? <Pill tone="warn">Sắp hết</Pill> : <Pill tone="good">Đủ</Pill>}
                      </div>
                      <div className="relative mt-1.5 h-2 rounded-full bg-foam" role="meter" aria-valuemin={0} aria-valuemax={scale} aria-valuenow={i.stock} aria-label={`Tồn ${i.name}`}>
                        <div className={cn("h-2 rounded-full", lvl === "out" ? "bg-berry" : lvl === "low" ? "bg-honey" : "bg-leaf")} style={{ width: `${Math.min(100, (i.stock / scale) * 100)}%` }} />
                        <div className="absolute -top-1 h-4 w-0.5 rounded bg-espresso/50" style={{ left: `${Math.min(100, (i.lowThreshold / scale) * 100)}%` }} title={`Ngưỡng cảnh báo ${formatQty(i.lowThreshold, i.unit)}`} />
                      </div>
                    </div>
                    <div className="text-sm">
                      {week === null ? (
                        <span className="text-latte">Đang tính…</span>
                      ) : dl === Infinity ? (
                        <span className="text-mocha">Chưa dùng tuần này</span>
                      ) : (
                        <>
                          <span className={cn("font-semibold tabular", dl < 1 ? "text-berry" : dl < 3 ? "text-honey" : "text-espresso")}>
                            {dl < 1 ? "Dưới 1 ngày" : `~${dl >= 30 ? "30+" : Math.floor(dl)} ngày`}
                          </span>
                          <span className="block whitespace-nowrap text-mocha">dùng {formatQty(Math.round(daily.get(i.id) ?? 0), i.unit)}/ngày</span>
                        </>
                      )}
                    </div>
                    <div className="text-right text-sm font-semibold tabular">{formatVND(i.stock * i.costPerUnit)}</div>
                    <div className="col-span-2 flex justify-end gap-1 md:col-span-1">
                      <Button size="sm" variant={lvl === "ok" ? "soft" : "primary"} onClick={() => setAdjust(i)}>
                        <PackagePlus className="size-4" /> Nhập / Điều chỉnh
                      </Button>
                      <button onClick={() => setEdit(i)} className="press grid size-9 place-items-center rounded-full text-mocha hover:bg-foam" aria-label={`Sửa ${i.name}`}>
                        <Pencil className="size-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
              {rows.length === 0 && <li className="px-5 py-12 text-center text-mocha">Không có nguyên liệu nào khớp.</li>}
            </ul>
          </div>
        </div>
      ) : (
        <div className="px-5 py-4 md:px-8">
          <div className="overflow-hidden rounded-[28px] border border-line bg-paper shadow-card">
            <table className="w-full text-sm">
              <thead className="bg-foam/50 text-left text-mocha">
                <tr>
                  <th className="px-5 py-3 font-semibold">Thời gian</th>
                  <th className="px-5 py-3 font-semibold">Nguyên liệu</th>
                  <th className="px-5 py-3 font-semibold">Loại</th>
                  <th className="px-5 py-3 text-right font-semibold">Thay đổi</th>
                  <th className="hidden px-5 py-3 font-semibold md:table-cell">Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.movements.slice(0, 150).map((m) => {
                  const ing = data.ingredients.find((i) => i.id === m.ingredientId);
                  return (
                    <tr key={m.id}>
                      <td className="whitespace-nowrap px-5 py-2.5 tabular text-mocha">
                        {new Date(m.createdAt).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}
                      </td>
                      <td className="px-5 py-2.5 font-medium">{ing?.name ?? "—"}</td>
                      <td className="px-5 py-2.5">
                        <Pill tone={m.reason === "restock" || m.reason === "cancel" ? "good" : m.reason === "waste" ? "bad" : m.reason === "count" ? "info" : "neutral"}>{REASON_LABEL[m.reason]}</Pill>
                      </td>
                      <td className={cn("px-5 py-2.5 text-right font-semibold tabular", m.delta > 0 ? "text-leaf" : "text-espresso")}>
                        {m.delta > 0 ? "+" : "−"}
                        {formatQty(Math.abs(m.delta), ing?.unit ?? "")}
                      </td>
                      <td className="hidden px-5 py-2.5 text-mocha md:table-cell">{m.note ?? ""}</td>
                    </tr>
                  );
                })}
                {data.movements.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center text-mocha">Chưa có biến động kho.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <AdjustModal ing={adjust} onClose={() => setAdjust(null)} onDone={(msg) => toast(msg)} />
      <EditModal ing={edit} exists={!!edit && data.ingredients.some((i) => i.id === edit.id)} onClose={() => setEdit(null)} onDone={(msg) => toast(msg)} />

      <Modal open={shopping} onClose={() => setShopping(false)} label="Danh sách cần nhập" className="sm:max-w-lg">
        <div className="p-7">
          <h2 className="font-display text-2xl font-semibold">Danh sách cần nhập</h2>
          <p className="mt-1 text-sm text-mocha">Gợi ý đủ dùng 7 ngày tới (theo mức bán tuần qua) cộng thêm ngưỡng an toàn.</p>
          {toBuy.length === 0 ? (
            <p className="mt-6 rounded-2xl bg-leaf-soft px-4 py-4 font-medium text-leaf">Kho đang đủ, chưa cần nhập thêm.</p>
          ) : (
            <ul className="mt-5 divide-y divide-line rounded-2xl border border-line">
              {toBuy.map(({ i, need }) => (
                <li key={i.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span>
                    <span className="block font-semibold">{i.name}</span>
                    <span className="text-sm text-mocha">Còn {formatQty(i.stock, i.unit)}</span>
                  </span>
                  <span className="text-right">
                    <span className="block font-bold tabular">{formatQty(roundUp(need, i.unit), i.unit)}</span>
                    <span className="text-sm text-mocha tabular">~{formatVND(roundUp(need, i.unit) * i.costPerUnit)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-6 flex justify-between gap-2">
            <span className="self-center text-sm text-mocha">
              Tổng ước tính: <b className="text-espresso tabular">{formatVND(toBuy.reduce((s, x) => s + roundUp(x.need, x.i.unit) * x.i.costPerUnit, 0))}</b>
            </span>
            <Button
              variant="dark"
              disabled={!toBuy.length}
              onClick={async () => {
                const text = ["Danh sách nhập hàng · Mộc Café", ...toBuy.map(({ i, need }) => `- ${i.name}: ${formatQty(roundUp(need, i.unit), i.unit)}`)].join("\n");
                try {
                  await navigator.clipboard.writeText(text);
                  toast("Đã chép, dán vào Zalo gửi nhà cung cấp");
                } catch {
                  toast("Trình duyệt chặn sao chép", "bad");
                }
              }}
            >
              <Copy className="size-4" /> Chép để gửi
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function roundUp(n: number, unit: Unit) {
  const step = unit === "cái" ? 1 : n > 2000 ? 500 : 100;
  return Math.ceil(n / step) * step;
}

function Kpi({ label, value, note, tone }: { label: string; value: string; note: string; tone?: "good" | "warn" | "bad" }) {
  return (
    <div className="rounded-3xl border border-line/80 bg-paper px-5 py-4 shadow-card">
      <p className="text-sm text-mocha">{label}</p>
      <p className={cn("mt-1 font-display text-3xl font-semibold tabular", tone === "bad" && "text-berry", tone === "warn" && "text-honey")}>{value}</p>
      <p className="mt-0.5 line-clamp-1 text-sm text-mocha" title={note}>{note}</p>
    </div>
  );
}

function AdjustModal({ ing, onClose, onDone }: { ing: Ingredient | null; onClose: () => void; onDone: (m: string) => void }) {
  const { store } = useStore();
  const [mode, setMode] = useState<"restock" | "waste" | "count">("restock");
  const [val, setVal] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMode("restock");
    setVal("");
    setNote("");
    setErr(null);
  }, [ing?.id]);

  if (!ing) return <Modal open={false} onClose={onClose} label="">{null}</Modal>;
  const n = Number(val.replace(",", "."));
  const valid = val !== "" && Number.isFinite(n) && n >= 0;
  const delta = !valid ? 0 : mode === "restock" ? n : mode === "waste" ? -n : n - ing.stock;
  const after = ing.stock + delta;
  const quick = ing.unit === "cái" ? [5, 10, 24, 50] : ing.unit === "g" ? [100, 500, 1000, 2000] : [500, 1000, 2000, 5000];

  return (
    <Modal open onClose={onClose} label={`Điều chỉnh ${ing.name}`} className="sm:max-w-lg">
      <form
        className="p-7"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid || delta === 0) return;
          setBusy(true);
          setErr(null);
          try {
            await store.adjustStock(ing.id, Math.round(delta * 100) / 100, mode, note.trim() || undefined);
            onDone(`${ing.name}: ${delta > 0 ? "+" : "−"}${formatQty(Math.abs(delta), ing.unit)} → còn ${formatQty(after, ing.unit)}`);
            onClose();
          } catch (e2) {
            setErr(e2 instanceof Error ? e2.message : "Không lưu được");
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2 className="font-display text-2xl font-semibold">{ing.name}</h2>
        <p className="text-mocha">
          Đang có <b className="text-espresso tabular">{formatQty(ing.stock, ing.unit)}</b>
        </p>
        <div className="mt-5 grid grid-cols-3 gap-1 rounded-2xl bg-foam p-1">
          {(
            [
              ["restock", "Nhập hàng"],
              ["waste", "Hao hụt"],
              ["count", "Kiểm kê"],
            ] as const
          ).map(([v, l]) => (
            <button type="button" key={v} aria-pressed={mode === v} onClick={() => setMode(v)} className={cn("press h-11 rounded-xl text-sm font-semibold", mode === v ? "bg-paper shadow-card" : "text-mocha")}>
              {l}
            </button>
          ))}
        </div>
        <div className="mt-5">
          <Field label={mode === "restock" ? `Số lượng nhập thêm (${ing.unit})` : mode === "waste" ? `Số lượng bỏ đi (${ing.unit})` : `Số lượng thực tế đếm được (${ing.unit})`}>
            <input autoFocus inputMode="decimal" className={cn(inputCls, "h-14 text-2xl font-semibold tabular")} value={val} onChange={(e) => setVal(e.target.value.replace(/[^0-9.,]/g, ""))} placeholder="0" />
          </Field>
          {mode !== "count" && (
            <div className="mt-2 flex flex-wrap gap-2">
              {quick.map((x) => (
                <button type="button" key={x} onClick={() => setVal(String((valid ? n : 0) + x))} className="press rounded-full bg-foam px-3 py-1.5 text-sm font-semibold hover:bg-line">
                  +{formatQty(x, ing.unit)}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="mt-4">
          <Field label="Ghi chú">
            <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder={mode === "restock" ? "Nhà cung cấp, số hoá đơn…" : mode === "waste" ? "Lý do: hết hạn, đổ vỡ…" : "Kiểm kê cuối ngày"} />
          </Field>
        </div>
        <div className={cn("mt-5 flex items-center justify-between rounded-2xl px-4 py-3", after < 0 ? "bg-berry-soft text-berry" : "bg-foam")}>
          <span className="text-sm">Sau điều chỉnh</span>
          <span className="font-bold tabular">
            {after < 0 ? "Không thể âm" : formatQty(after, ing.unit)}
            {valid && delta !== 0 && after >= 0 && (
              <span className={cn("ml-2 text-sm", delta > 0 ? "text-leaf" : "text-berry")}>
                ({delta > 0 ? "+" : "−"}
                {formatQty(Math.abs(delta), ing.unit)})
              </span>
            )}
          </span>
        </div>
        {err && <p role="alert" className="mt-3 text-sm font-medium text-berry">{err}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Đóng</Button>
          <Button type="submit" disabled={busy || !valid || delta === 0 || after < 0}>Lưu</Button>
        </div>
      </form>
    </Modal>
  );
}

function EditModal({ ing, exists, onClose, onDone }: { ing: Ingredient | null; exists: boolean; onClose: () => void; onDone: (m: string) => void }) {
  const { store, data } = useStore();
  const [f, setF] = useState<Ingredient | null>(ing);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    setF(ing);
    setErr(null);
  }, [ing]);
  if (!f) return <Modal open={false} onClose={onClose} label="">{null}</Modal>;
  const usedIn = data.recipes.filter((r) => r.ingredientId === f.id).map((r) => data.products.find((p) => p.id === r.productId)?.name).filter(Boolean);
  return (
    <Modal open onClose={onClose} label={exists ? `Sửa ${f.name}` : "Thêm nguyên liệu"} className="sm:max-w-lg">
      <form
        className="space-y-4 p-7"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!f.name.trim()) return setErr("Cần nhập tên");
          try {
            await store.saveIngredient({ ...f, name: f.name.trim() });
            onDone(exists ? "Đã lưu nguyên liệu" : `Đã thêm ${f.name}`);
            onClose();
          } catch (e2) {
            setErr(e2 instanceof Error ? e2.message : "Không lưu được");
          }
        }}
      >
        <h2 className="font-display text-2xl font-semibold">{exists ? "Sửa nguyên liệu" : "Thêm nguyên liệu"}</h2>
        <Field label="Tên">
          <input autoFocus className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ví dụ: Sữa yến mạch" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Đơn vị">
            <select className={inputCls} value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value as Unit })} disabled={exists}>
              <option value="g">gram (g)</option>
              <option value="ml">mililít (ml)</option>
              <option value="cái">cái / phần</option>
            </select>
          </Field>
          <Field label={`Giá vốn (đ/${f.unit})`}>
            <input inputMode="decimal" className={inputCls} value={f.costPerUnit} onChange={(e) => setF({ ...f, costPerUnit: Number(e.target.value.replace(/[^0-9.]/g, "")) || 0 })} />
          </Field>
        </div>
        <Field label={`Ngưỡng cảnh báo sắp hết (${f.unit})`} hint="Khi tồn kho xuống dưới mức này, nguyên liệu được đánh dấu Sắp hết.">
          <input inputMode="decimal" className={inputCls} value={f.lowThreshold} onChange={(e) => setF({ ...f, lowThreshold: Number(e.target.value.replace(/[^0-9.]/g, "")) || 0 })} />
        </Field>
        {!exists && (
          <Field label={`Tồn kho ban đầu (${f.unit})`}>
            <input inputMode="decimal" className={inputCls} value={f.stock} onChange={(e) => setF({ ...f, stock: Number(e.target.value.replace(/[^0-9.]/g, "")) || 0 })} />
          </Field>
        )}
        {exists && usedIn.length > 0 && <p className="rounded-2xl bg-foam px-4 py-3 text-sm text-mocha">Dùng trong: {usedIn.join(", ")}</p>}
        {err && <p role="alert" className="text-sm font-medium text-berry">{err}</p>}
        <div className="flex items-center justify-between gap-2 pt-2">
          {exists ? (
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={async () => {
                try {
                  await store.deleteIngredient(f.id);
                  onDone(`Đã xoá ${f.name}`);
                  onClose();
                } catch (e2) {
                  setErr(e2 instanceof Error ? e2.message : "Không xoá được");
                }
              }}
            >
              <Trash2 className="size-4" /> Xoá
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Huỷ</Button>
            <Button type="submit">Lưu</Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
