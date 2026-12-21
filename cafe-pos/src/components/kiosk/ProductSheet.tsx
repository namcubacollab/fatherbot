"use client";

import { useMemo, useState } from "react";
import { DrinkArt } from "@/components/DrinkArt";
import { Button, CheckChip, CloseButton, Modal, Segmented, Stepper, cn } from "@/components/ui";
import { DEFAULT_ICE, DEFAULT_SUGAR, ICE_LEVELS, SUGAR_LEVELS, formatVND, lineUnitPrice } from "@/lib/domain";
import type { CartLine, Product, Topping } from "@/lib/types";

const QUICK_NOTES = ["Ít ngọt", "Đá để riêng", "Nhiều sữa", "Không ống hút"];

export function ProductSheet({
  product,
  toppings,
  initial,
  maxQty,
  onClose,
  onSave,
}: {
  product: Product | null;
  toppings: Topping[];
  initial?: CartLine | null;
  maxQty: number;
  onClose: () => void;
  onSave: (line: Omit<CartLine, "key">) => void;
}) {
  return (
    <Modal open={!!product} onClose={onClose} label={product ? `Tuỳ chọn ${product.name}` : "Tuỳ chọn món"} className="sm:max-w-[960px]">
      {product && <SheetBody key={product.id + (initial?.key ?? "")} product={product} toppings={toppings} initial={initial} maxQty={maxQty} onClose={onClose} onSave={onSave} />}
    </Modal>
  );
}

function SheetBody({
  product: p,
  toppings,
  initial,
  maxQty,
  onClose,
  onSave,
}: {
  product: Product;
  toppings: Topping[];
  initial?: CartLine | null;
  maxQty: number;
  onClose: () => void;
  onSave: (line: Omit<CartLine, "key">) => void;
}) {
  const [sizeId, setSizeId] = useState(initial?.sizeId ?? p.sizes[0]?.id ?? null);
  const [sugar, setSugar] = useState(initial?.sugar ?? DEFAULT_SUGAR);
  const [ice, setIce] = useState(initial?.ice ?? DEFAULT_ICE);
  const [tops, setTops] = useState<string[]>(initial?.toppingIds ?? []);
  const [qty, setQty] = useState(initial?.qty ?? 1);
  const [note, setNote] = useState(initial?.note ?? "");
  const available = toppings.filter((t) => p.toppingIds.includes(t.id));
  const unit = useMemo(() => lineUnitPrice(p, sizeId, tops, toppings), [p, sizeId, tops, toppings]);
  const hasOptions = p.sizes.length > 1 || p.allowSugar || p.allowIce || available.length > 0;
  const cap = Math.max(1, Math.min(50, maxQty));

  const toggleNote = (n: string) => {
    const parts = note.split(",").map((s) => s.trim()).filter(Boolean);
    setNote(parts.includes(n) ? parts.filter((x) => x !== n).join(", ") : [...parts, n].join(", "));
  };

  return (
    <div className="grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="relative flex flex-col justify-between bg-foam/60 p-6 md:p-8">
        <CloseButton onClick={onClose} className="absolute right-4 top-4 md:hidden" />
        <DrinkArt art={p.art} animated className="mx-auto w-48 md:w-full md:max-w-[320px]" />
        <div className="mt-4">
          <h2 className="font-display text-3xl font-semibold leading-tight md:text-4xl">{p.name}</h2>
          <p className="mt-2 text-mocha">{p.description}</p>
          <p className="mt-3 text-lg font-semibold text-caramel-deep">từ {formatVND(p.price)}</p>
        </div>
      </div>

      <div className="flex max-h-[92dvh] flex-col">
        <div className="hidden justify-end p-4 pb-0 md:flex">
          <CloseButton onClick={onClose} />
        </div>
        <div className="flex-1 space-y-6 overflow-y-auto px-6 pb-4 pt-2 md:px-8">
          {p.sizes.length > 1 && (
            <Group title="Chọn size">
              <Segmented
                size="lg"
                label="Size"
                value={sizeId ?? ""}
                onChange={setSizeId}
                options={p.sizes.map((s) => ({ value: s.id, label: `Size ${s.label}`, hint: s.priceDelta ? `+${formatVND(s.priceDelta)}` : "Vừa đủ" }))}
              />
            </Group>
          )}
          {p.allowSugar && (
            <Group title="Độ ngọt">
              <Segmented size="lg" label="Độ ngọt" value={sugar} onChange={setSugar} options={SUGAR_LEVELS.map((s) => ({ value: s, label: s }))} />
            </Group>
          )}
          {p.allowIce && (
            <Group title="Lượng đá">
              <Segmented size="lg" label="Lượng đá" value={ice} onChange={setIce} options={ICE_LEVELS.map((s) => ({ value: s, label: s }))} />
            </Group>
          )}
          {available.length > 0 && (
            <Group title="Thêm topping" sub="Chọn bao nhiêu tuỳ thích">
              <div className="grid gap-2 sm:grid-cols-2">
                {available.map((t) => (
                  <CheckChip key={t.id} checked={tops.includes(t.id)} onChange={(v) => setTops((xs) => (v ? [...xs, t.id] : xs.filter((x) => x !== t.id)))} hint={`+${formatVND(t.price)}`}>
                    {t.name}
                  </CheckChip>
                ))}
              </div>
            </Group>
          )}
          <Group title="Ghi chú cho quầy" sub="Không bắt buộc">
            <div className="mb-2 flex flex-wrap gap-2">
              {QUICK_NOTES.map((n) => {
                const on = note.split(",").map((s) => s.trim()).includes(n);
                return (
                  <button key={n} onClick={() => toggleNote(n)} className={cn("press rounded-full border px-3.5 py-2 text-sm font-medium", on ? "border-caramel bg-caramel-soft text-caramel-deep" : "border-line bg-paper text-roast")}>
                    {n}
                  </button>
                );
              })}
            </div>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 140))}
              placeholder="Ví dụ: ít đá, mang đi cho bé…"
              className="w-full rounded-2xl border border-line bg-paper px-4 py-3 text-base outline-none focus:border-caramel"
            />
          </Group>
          {!hasOptions && <p className="rounded-2xl bg-foam px-4 py-3 text-mocha">Món này không cần tuỳ chọn thêm. Chọn số lượng rồi thêm vào đơn nhé.</p>}
        </div>

        <div className="flex items-center gap-3 border-t border-line bg-paper px-6 py-4 md:px-8">
          <Stepper size="lg" value={Math.min(qty, cap)} onChange={setQty} max={cap} label="Số lượng" />
          <Button
            size="xl"
            className="flex-1"
            onClick={() => onSave({ productId: p.id, sizeId, sugar: p.allowSugar ? sugar : null, ice: p.allowIce ? ice : null, toppingIds: tops, qty: Math.min(qty, cap), note: note.trim() || null })}
          >
            <span>{initial ? "Cập nhật" : "Thêm vào đơn"}</span>
            <span className="tabular opacity-90">· {formatVND(unit * Math.min(qty, cap))}</span>
          </Button>
        </div>
        {maxQty <= 5 && <p className="bg-honey-soft px-8 py-2 text-center text-sm font-medium text-honey">Quán chỉ còn đủ nguyên liệu cho {maxQty} phần món này</p>}
      </div>
    </div>
  );
}

function Group({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-2.5 flex items-baseline gap-2">
        <h3 className="text-lg font-bold">{title}</h3>
        {sub && <span className="text-sm text-mocha">{sub}</span>}
      </div>
      {children}
    </section>
  );
}
