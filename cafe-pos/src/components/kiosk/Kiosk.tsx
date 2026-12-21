"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bike, ChevronRight, Coffee, Pencil, ShoppingBag, Sparkles, Trash2, Utensils } from "lucide-react";
import { DrinkArt } from "@/components/DrinkArt";
import { ProductSheet } from "@/components/kiosk/ProductSheet";
import { useStore } from "@/components/StoreProvider";
import { Button, CloseButton, Modal, Pill, Stepper, cn, useToast } from "@/components/ui";
import { DEFAULT_ICE, DEFAULT_SUGAR, formatVND, lineUnitPrice, uid } from "@/lib/domain";
import type { CartLine, DiningMode, Order, PaymentMethod, Product, Topping } from "@/lib/types";

const IDLE_MS = 75_000;
const IDLE_COUNTDOWN = 15;
const DONE_SECONDS = 20;

type Stage = "welcome" | "menu" | "done";

export function Kiosk({ counter = false }: { counter?: boolean }) {
  const { store, data, error, refresh } = useStore();
  const toast = useToast();
  const [stage, setStage] = useState<Stage>(counter ? "menu" : "welcome");
  const [dining, setDining] = useState<DiningMode>("here");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [sheet, setSheet] = useState<{ product: Product; line?: CartLine | null } | null>(null);
  const [checkout, setCheckout] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [placed, setPlaced] = useState<Order | null>(null);
  const [idleAsk, setIdleAsk] = useState(false);
  const [bump, setBump] = useState(0);

  const products = data.products;
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const total = cart.reduce((s, l) => {
    const p = byId.get(l.productId);
    return p ? s + lineUnitPrice(p, l.sizeId, l.toppingIds, data.toppings) * l.qty : s;
  }, 0);
  const count = cart.reduce((s, l) => s + l.qty, 0);

  const reset = useCallback(() => {
    setCart([]);
    setSheet(null);
    setCheckout(false);
    setCartOpen(false);
    setPlaced(null);
    setIdleAsk(false);
    setStage(counter ? "menu" : "welcome");
    refresh();
  }, [counter, refresh]);

  // ---- Tự quay về màn chào khi khách bỏ đi giữa chừng ----
  const lastTouch = useRef(Date.now());
  useEffect(() => {
    if (counter) return;
    const touch = () => {
      lastTouch.current = Date.now();
    };
    window.addEventListener("pointerdown", touch, { passive: true });
    window.addEventListener("keydown", touch);
    const t = setInterval(() => {
      if (stage === "menu" && !idleAsk && Date.now() - lastTouch.current > IDLE_MS) {
        if (cart.length === 0 && !sheet) reset();
        else setIdleAsk(true);
      }
    }, 1000);
    return () => {
      window.removeEventListener("pointerdown", touch);
      window.removeEventListener("keydown", touch);
      clearInterval(t);
    };
  }, [counter, stage, idleAsk, cart.length, sheet, reset]);

  const remainingFor = (productId: string, exceptKey?: string) => {
    const a = data.availability[productId];
    if (a == null) return 50;
    const used = cart.filter((l) => l.productId === productId && l.key !== exceptKey).reduce((s, l) => s + l.qty, 0);
    return Math.max(0, a - used);
  };

  const addLine = (line: Omit<CartLine, "key">, key?: string) => {
    setCart((xs) => {
      if (key) return xs.map((x) => (x.key === key ? { ...line, key } : x));
      const same = xs.find(
        (x) =>
          x.productId === line.productId &&
          x.sizeId === line.sizeId &&
          x.sugar === line.sugar &&
          x.ice === line.ice &&
          (x.note ?? "") === (line.note ?? "") &&
          x.toppingIds.slice().sort().join() === line.toppingIds.slice().sort().join(),
      );
      if (same) return xs.map((x) => (x === same ? { ...x, qty: x.qty + line.qty } : x));
      return [...xs, { ...line, key: uid("l") }];
    });
    setBump((b) => b + 1);
  };

  const openProduct = (p: Product) => {
    const simple = p.sizes.length <= 1 && !p.allowIce && !p.allowSugar && p.toppingIds.length === 0;
    if (simple) {
      if (remainingFor(p.id) <= 0) return toast("Món này vừa hết", "bad");
      addLine({ productId: p.id, sizeId: p.sizes[0]?.id ?? null, toppingIds: [], sugar: null, ice: null, qty: 1, note: null });
      toast(`Đã thêm ${p.name}`);
      return;
    }
    setSheet({ product: p });
  };

  if (!data.ready) {
    return (
      <div className="grid min-h-dvh place-items-center bg-cream p-8 text-center">
        {error ? (
          <div className="max-w-md">
            <p className="font-display text-2xl">Chưa kết nối được dữ liệu</p>
            <p className="mt-2 text-mocha">{error}</p>
            <Button className="mt-6" onClick={refresh}>Thử lại</Button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 text-mocha">
            <Coffee className="size-10 animate-pulse" />
            Đang pha thực đơn…
          </div>
        )}
      </div>
    );
  }

  if (stage === "welcome") {
    return (
      <Welcome
        demo={store.mode === "demo"}
        products={products}
        onPick={(d) => {
          setDining(d);
          setStage("menu");
          lastTouch.current = Date.now();
        }}
      />
    );
  }

  if (stage === "done" && placed) {
    return <Done order={placed} counter={counter} onNew={reset} />;
  }

  const cartPanel = (
    <CartPanel
      cart={cart}
      byId={byId}
      toppings={data.toppings}
      total={total}
      count={count}
      onQty={(key, q) => setCart((xs) => xs.map((x) => (x.key === key ? { ...x, qty: q } : x)))}
      onRemove={(key) => setCart((xs) => xs.filter((x) => x.key !== key))}
      onEdit={(l) => {
        const p = byId.get(l.productId);
        if (p) setSheet({ product: p, line: l });
      }}
      onCheckout={() => {
        setCartOpen(false);
        setCheckout(true);
      }}
      remainingFor={remainingFor}
    />
  );

  return (
    <div className="kiosk flex h-dvh flex-col bg-cream">
      <header className="flex shrink-0 items-center gap-3 border-b border-line/70 bg-paper/80 px-4 py-3 backdrop-blur lg:px-6">
        {counter ? (
          <Link href="/orders" className="press grid size-11 place-items-center rounded-full bg-foam" aria-label="Về quầy pha chế">
            <ArrowLeft className="size-5" />
          </Link>
        ) : (
          <button onClick={reset} className="press grid size-11 place-items-center rounded-full bg-foam" aria-label="Huỷ và quay lại màn chào">
            <ArrowLeft className="size-5" />
          </button>
        )}
        <div className="leading-tight">
          <p className="font-display text-xl font-semibold">Mộc Café</p>
          <p className="text-xs text-mocha">{counter ? "Tạo đơn tại quầy" : "Chạm vào món để chọn"}</p>
        </div>
        <div className="ml-auto flex items-center gap-1 rounded-full bg-foam p-1" role="radiogroup" aria-label="Hình thức dùng">
          {(["here", "togo"] as const).map((d) => (
            <button
              key={d}
              role="radio"
              aria-checked={dining === d}
              onClick={() => setDining(d)}
              className={cn("press flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold", dining === d ? "bg-espresso text-cream" : "text-roast")}
            >
              {d === "here" ? <Utensils className="size-4" /> : <ShoppingBag className="size-4" />}
              {d === "here" ? "Tại quán" : "Mang đi"}
            </button>
          ))}
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <MenuArea
          categories={data.categories}
          products={products}
          availability={data.availability}
          onPick={openProduct}
          inCart={(id) => cart.filter((l) => l.productId === id).reduce((s, l) => s + l.qty, 0)}
        />
        <aside className="hidden w-[360px] shrink-0 border-l border-line/70 bg-paper lg:flex lg:flex-col">{cartPanel}</aside>
      </div>

      {/* Thanh giỏ hàng cho iPad dọc */}
      {count > 0 && (
        <div className="shrink-0 border-t border-line bg-paper p-3 lg:hidden">
          <button onClick={() => setCartOpen(true)} className="press flex h-16 w-full items-center gap-4 rounded-2xl bg-espresso px-5 text-cream">
            <span key={bump} className="grid size-9 animate-pop place-items-center rounded-full bg-caramel text-base font-bold tabular">{count}</span>
            <span className="text-lg font-semibold">Xem đơn</span>
            <span className="ml-auto text-lg font-bold tabular">{formatVND(total)}</span>
            <ChevronRight className="size-5" />
          </button>
        </div>
      )}
      <Modal open={cartOpen} onClose={() => setCartOpen(false)} label="Đơn của bạn" className="sm:max-w-lg">
        <div className="flex max-h-[88dvh] flex-col">{cartPanel}</div>
      </Modal>

      <ProductSheet
        product={sheet?.product ?? null}
        toppings={data.toppings}
        initial={sheet?.line}
        maxQty={sheet ? remainingFor(sheet.product.id, sheet.line?.key) : 0}
        onClose={() => setSheet(null)}
        onSave={(line) => {
          addLine(line, sheet?.line?.key);
          if (!sheet?.line) toast(`Đã thêm ${sheet?.product.name}`);
          setSheet(null);
        }}
      />

      <Checkout
        open={checkout}
        counter={counter}
        dining={dining}
        setDining={setDining}
        cart={cart}
        byId={byId}
        total={total}
        products={products}
        availability={data.availability}
        toppings={data.toppings}
        onAdd={(p) => openProduct(p)}
        onClose={() => setCheckout(false)}
        onPlace={async (info) => {
          const order = await store.placeOrder({ lines: cart, source: counter ? "counter" : "kiosk", dining, ...info });
          setPlaced(order);
          setCheckout(false);
          setStage("done");
        }}
        onFail={() => refresh()}
      />

      <IdleModal open={idleAsk} onStay={() => { lastTouch.current = Date.now(); setIdleAsk(false); }} onTimeout={reset} />
    </div>
  );
}

// ======================= Màn chào =======================
function Welcome({ products, onPick, demo }: { products: Product[]; onPick: (d: DiningMode) => void; demo: boolean }) {
  const hero = ["p_muoi", "p_dao", "p_matcha", "p_latte", "p_croissant"].map((id) => products.find((p) => p.id === id)).filter(Boolean) as Product[];
  const art = hero.length >= 3 ? hero : products.slice(0, 5);
  return (
    <div className="kiosk paper-grain relative flex min-h-dvh flex-col overflow-hidden bg-cream">
      <div className="pointer-events-none absolute inset-0">
        {art.slice(0, 5).map((p, i) => {
          const pos = [
            "left-[4%] top-[8%] w-[22vmin]",
            "right-[6%] top-[6%] w-[26vmin]",
            "left-[10%] bottom-[10%] w-[24vmin]",
            "right-[10%] bottom-[12%] w-[22vmin]",
            "left-[44%] top-[2%] w-[14vmin] opacity-60",
          ][i];
          return (
            <div key={p.id} className={cn("absolute animate-float", pos)} style={{ animationDelay: `${i * -1.3}s` }}>
              <DrinkArt art={p.art} animated />
            </div>
          );
        })}
      </div>
      <div className="relative z-10 m-auto flex max-w-2xl flex-col items-center px-6 text-center">
        <span className="animate-rise rounded-full bg-paper/80 px-4 py-1.5 text-sm font-semibold text-caramel-deep shadow-card">
          <Sparkles className="mr-1 inline size-4" /> Rang mộc mỗi sáng
        </span>
        <h1 className="mt-6 animate-rise font-display text-5xl font-semibold leading-[1.05] tracking-tight [animation-delay:80ms] sm:text-7xl">
          Chào bạn,
          <br />
          hôm nay uống gì?
        </h1>
        <p className="mt-5 animate-rise text-lg text-mocha [animation-delay:160ms]">Chọn món ngay trên màn hình, thanh toán tại quầy, nhận số và chờ gọi tên.</p>
        <div className="mt-10 grid w-full animate-rise grid-cols-2 gap-4 [animation-delay:240ms]">
          <button onClick={() => onPick("here")} className="press group flex flex-col items-center gap-3 rounded-[28px] bg-espresso px-6 py-8 text-cream shadow-lift">
            <Utensils className="size-9 transition group-hover:scale-110" />
            <span className="text-2xl font-semibold">Dùng tại quán</span>
          </button>
          <button onClick={() => onPick("togo")} className="press group flex flex-col items-center gap-3 rounded-[28px] bg-caramel px-6 py-8 text-white shadow-lift">
            <Bike className="size-9 transition group-hover:scale-110" />
            <span className="text-2xl font-semibold">Mang đi</span>
          </button>
        </div>
      </div>
      {demo && (
        <Link href="/" className="relative z-10 mb-4 ml-4 self-start rounded-full px-3 py-2 text-sm text-mocha hover:bg-foam">
          ← Trang chủ (bản demo)
        </Link>
      )}
    </div>
  );
}

// ======================= Thực đơn =======================
function MenuArea({
  categories,
  products,
  availability,
  onPick,
  inCart,
}: {
  categories: { id: string; name: string; icon: string }[];
  products: Product[];
  availability: Record<string, number | null>;
  onPick: (p: Product) => void;
  inCart: (id: string) => number;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string | undefined>(categories[0]?.id);
  const cats = categories.filter((c) => products.some((p) => p.categoryId === c.id));

  const lock = useRef(0);
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    // Nhóm đang xem = nhóm cuối cùng có đầu mục đã cuộn qua mép trên; cuộn chạm đáy thì là nhóm cuối
    const onScroll = () => {
      if (Date.now() < lock.current) return;
      const secs = Array.from(root.querySelectorAll<HTMLElement>("[data-cat]"));
      if (!secs.length) return;
      const top = root.getBoundingClientRect().top;
      let cur = secs[0];
      for (const el of secs) if (el.getBoundingClientRect().top - top <= 48) cur = el;
      if (root.scrollTop + root.clientHeight >= root.scrollHeight - 4) cur = secs[secs.length - 1];
      setActive(cur.getAttribute("data-cat") ?? undefined);
    };
    root.addEventListener("scroll", onScroll, { passive: true });
    return () => root.removeEventListener("scroll", onScroll);
  }, [cats.length]);

  const jump = (id: string) => {
    setActive(id);
    lock.current = Date.now() + 900;
    scroller.current?.querySelector(`[data-cat="${id}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };


  return (
    <div className="flex min-w-0 flex-1 flex-col md:flex-row">
      <nav aria-label="Nhóm món" className="no-scrollbar flex shrink-0 gap-2 overflow-x-auto border-b border-line/70 px-4 py-3 md:w-[148px] md:flex-col md:overflow-y-auto md:border-b-0 md:border-r md:px-3 md:py-5">
        {cats.map((c) => (
          <button
            key={c.id}
            onClick={() => jump(c.id)}
            aria-current={active === c.id}
            className={cn(
              "press flex shrink-0 items-center gap-2 rounded-2xl px-4 py-3 text-left font-semibold md:flex-col md:items-center md:gap-1.5 md:px-2 md:py-4 md:text-center",
              active === c.id ? "bg-espresso text-cream shadow-card" : "text-roast hover:bg-foam",
            )}
          >
            <span className="text-2xl md:text-3xl" aria-hidden>{c.icon}</span>
            <span className="text-sm leading-tight">{c.name}</span>
          </button>
        ))}
      </nav>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto scroll-smooth px-4 pb-24 pt-2 md:px-6">
        {cats.map((c) => (
          <section key={c.id} data-cat={c.id} className="scroll-mt-2 pt-4">
            <h2 className="mb-3 flex items-baseline gap-3 font-display text-3xl font-semibold">
              {c.name}
              <span className="font-sans text-sm font-medium text-latte">{products.filter((p) => p.categoryId === c.id).length} món</span>
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {products
                .filter((p) => p.categoryId === c.id)
                .map((p, i) => (
                  <ProductCard key={p.id} p={p} left={availability[p.id] ?? null} count={inCart(p.id)} onPick={() => onPick(p)} delay={i * 40} />
                ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function ProductCard({ p, left, count, onPick, delay }: { p: Product; left: number | null; count: number; onPick: () => void; delay: number }) {
  const soldOut = left !== null && left <= 0;
  return (
    <button
      onClick={onPick}
      disabled={soldOut}
      aria-label={`${p.name}, ${formatVND(p.price)}${soldOut ? ", hết món" : ""}`}
      className={cn(
        "press group relative flex animate-rise flex-col overflow-hidden rounded-[24px] border border-line/70 bg-paper text-left shadow-card transition hover:-translate-y-0.5 hover:shadow-lift",
        soldOut && "grayscale-[0.85]",
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="relative">
        <DrinkArt art={p.art} className="mx-auto aspect-square w-full max-w-[220px] p-2 transition duration-500 group-hover:scale-[1.04]" />
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1">
          {p.badge && !soldOut && <Pill tone="accent">{p.badge}</Pill>}
          {!soldOut && left !== null && left <= 5 && <Pill tone="warn">Chỉ còn {left}</Pill>}
        </div>
        {count > 0 && (
          <span key={count} className="absolute right-3 top-3 grid size-8 animate-pop place-items-center rounded-full bg-caramel text-sm font-bold text-white tabular shadow-card">
            {count}
          </span>
        )}
        {soldOut && (
          <span className="absolute inset-0 grid place-items-center">
            <span className="rotate-[-8deg] rounded-xl border-2 border-espresso bg-paper px-4 py-1.5 text-lg font-bold">Hết món</span>
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col px-4 pb-4">
        <h3 className="text-[17px] font-bold leading-snug">{p.name}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-mocha">{p.description}</p>
        <div className="mt-auto flex items-center justify-between pt-3">
          <span className="text-lg font-bold tabular">{formatVND(p.price)}</span>
          <span className={cn("grid size-10 place-items-center rounded-full text-2xl leading-none", soldOut ? "bg-foam text-latte" : "bg-espresso text-cream group-hover:bg-caramel")} aria-hidden>
            +
          </span>
        </div>
      </div>
    </button>
  );
}

// ======================= Giỏ hàng =======================
function CartPanel({
  cart,
  byId,
  toppings,
  total,
  count,
  onQty,
  onRemove,
  onEdit,
  onCheckout,
  remainingFor,
}: {
  cart: CartLine[];
  byId: Map<string, Product>;
  toppings: Topping[];
  total: number;
  count: number;
  onQty: (key: string, q: number) => void;
  onRemove: (key: string) => void;
  onEdit: (l: CartLine) => void;
  onCheckout: () => void;
  remainingFor: (id: string, except?: string) => number;
}) {
  return (
    <>
      <div className="flex items-center justify-between px-5 pb-2 pt-5">
        <h2 className="font-display text-2xl font-semibold">Đơn của bạn</h2>
        {count > 0 && <Pill>{count} món</Pill>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3">
        {cart.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center text-mocha">
            <div className="mb-4 grid size-20 place-items-center rounded-full bg-foam">
              <Coffee className="size-9 text-latte" />
            </div>
            <p className="font-semibold text-roast">Chưa có món nào</p>
            <p className="mt-1 text-sm">Chạm vào một món bên trái để bắt đầu.</p>
          </div>
        ) : (
          <ul className="space-y-2 pb-3">
            {cart.map((l) => {
              const p = byId.get(l.productId);
              if (!p) return null;
              const unit = lineUnitPrice(p, l.sizeId, l.toppingIds, toppings);
              const desc = [
                p.sizes.length > 1 ? `Size ${p.sizes.find((s) => s.id === l.sizeId)?.label ?? p.sizes[0].label}` : null,
                l.sugar && l.sugar !== DEFAULT_SUGAR ? `Đường ${l.sugar}` : null,
                l.ice && l.ice !== DEFAULT_ICE ? l.ice : null,
                ...l.toppingIds.map((id) => `+ ${toppings.find((t) => t.id === id)?.name}`),
              ].filter(Boolean);
              const editable = p.sizes.length > 1 || p.allowIce || p.allowSugar || p.toppingIds.length > 0;
              return (
                <li key={l.key} className="animate-rise rounded-2xl bg-cream/70 p-3">
                  <div className="flex gap-3">
                    <DrinkArt art={p.art} backdrop={false} className="size-14 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold leading-tight">{p.name}</p>
                        <p className="font-semibold tabular">{formatVND(unit * l.qty)}</p>
                      </div>
                      {desc.length > 0 && <p className="mt-0.5 text-sm text-mocha">{desc.join(" · ")}</p>}
                      {l.note && <p className="mt-0.5 text-sm italic text-caramel-deep">“{l.note}”</p>}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex gap-1">
                      {editable && (
                        <button onClick={() => onEdit(l)} className="press flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-roast hover:bg-foam">
                          <Pencil className="size-4" /> Sửa
                        </button>
                      )}
                      <button onClick={() => onRemove(l.key)} className="press flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-berry hover:bg-berry-soft" aria-label={`Bỏ ${p.name}`}>
                        <Trash2 className="size-4" /> Bỏ
                      </button>
                    </div>
                    <Stepper value={l.qty} onChange={(q) => onQty(l.key, q)} max={Math.max(l.qty, remainingFor(l.productId, l.key))} label={`Số lượng ${p.name}`} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="border-t border-line p-5">
        <div className="mb-4 flex items-baseline justify-between">
          <span className="text-mocha">Tổng cộng</span>
          <span className="font-display text-3xl font-semibold tabular">{formatVND(total)}</span>
        </div>
        <Button size="xl" className="w-full" disabled={count === 0} onClick={onCheckout}>
          Tiếp tục <ChevronRight className="size-5" />
        </Button>
      </div>
    </>
  );
}

// ======================= Xác nhận đơn =======================
function Checkout({
  open,
  counter,
  dining,
  setDining,
  cart,
  byId,
  total,
  products,
  availability,
  toppings,
  onAdd,
  onClose,
  onPlace,
  onFail,
}: {
  open: boolean;
  counter: boolean;
  dining: DiningMode;
  setDining: (d: DiningMode) => void;
  cart: CartLine[];
  byId: Map<string, Product>;
  total: number;
  products: Product[];
  availability: Record<string, number | null>;
  toppings: Topping[];
  onAdd: (p: Product) => void;
  onClose: () => void;
  onPlace: (info: { customerName: string | null; table: string | null; payment: PaymentMethod; note: string | null }) => Promise<void>;
  onFail: () => void;
}) {
  const [name, setName] = useState("");
  const [table, setTable] = useState("");
  const [payment, setPayment] = useState<PaymentMethod>("counter");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setErr(null);
      setBusy(false);
    }
  }, [open]);

  const hasFood = cart.some((l) => byId.get(l.productId)?.categoryId === "bakery");
  const upsell = hasFood
    ? []
    : products.filter((p) => p.categoryId === "bakery" && (availability[p.id] ?? 1) > 0).slice(0, 3);

  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      await onPlace({ customerName: name.trim() || null, table: dining === "here" ? table.trim() || null : null, payment, note: null });
      setName("");
      setTable("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Không đặt được đơn, vui lòng thử lại");
      onFail();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} label="Xác nhận đơn" className="sm:max-w-[980px]">
      <div className="grid md:grid-cols-2">
        <div className="bg-foam/50 p-6 md:p-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-3xl font-semibold">Kiểm tra đơn</h2>
            <CloseButton onClick={onClose} label="Quay lại chọn món" className="md:hidden" />
          </div>
          <ul className="divide-y divide-line">
            {cart.map((l) => {
              const p = byId.get(l.productId);
              if (!p) return null;
              const unit = lineUnitPrice(p, l.sizeId, l.toppingIds, toppings);
              return (
                <li key={l.key} className="flex items-center gap-3 py-3">
                  <DrinkArt art={p.art} backdrop={false} className="size-12 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      <span className="tabular text-caramel-deep">{l.qty}×</span> {p.name}
                    </span>
                    {(() => {
                      const d = [
                        p.sizes.length > 1 ? `Size ${p.sizes.find((s) => s.id === l.sizeId)?.label ?? p.sizes[0].label}` : null,
                        l.sugar && l.sugar !== DEFAULT_SUGAR ? `Đường ${l.sugar}` : null,
                        l.ice && l.ice !== DEFAULT_ICE ? l.ice : null,
                        ...l.toppingIds.map((id) => `+ ${toppings.find((t) => t.id === id)?.name}`),
                      ].filter(Boolean);
                      return d.length ? <span className="block text-sm text-mocha">{d.join(" · ")}</span> : null;
                    })()}
                    {l.note && <span className="block truncate text-sm italic text-caramel-deep">“{l.note}”</span>}
                  </span>
                  <span className="font-semibold tabular">{formatVND(unit * l.qty)}</span>
                </li>
              );
            })}
          </ul>
          {upsell.length > 0 && (
            <div className="mt-5 rounded-3xl bg-paper p-4 shadow-card">
              <p className="font-semibold">Thêm chút bánh cho trọn vị?</p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {upsell.map((p) => (
                  <button key={p.id} onClick={() => onAdd(p)} className="press rounded-2xl border border-line p-2 text-center hover:border-caramel">
                    <DrinkArt art={p.art} backdrop={false} className="mx-auto size-16" />
                    <span className="block text-sm font-semibold leading-tight">{p.name}</span>
                    <span className="text-sm text-caramel-deep tabular">+{formatVND(p.price)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col p-6 md:p-8">
          <div className="hidden justify-end md:flex">
            <CloseButton onClick={onClose} label="Quay lại chọn món" />
          </div>
          <div className="space-y-5">
            <div>
              <p className="mb-2 font-bold">Bạn dùng ở đâu?</p>
              <div className="grid grid-cols-2 gap-2">
                {(["here", "togo"] as const).map((d) => (
                  <button key={d} onClick={() => setDining(d)} aria-pressed={dining === d} className={cn("press flex h-14 items-center justify-center gap-2 rounded-2xl border-2 font-semibold", dining === d ? "border-espresso bg-espresso text-cream" : "border-line")}>
                    {d === "here" ? <Utensils className="size-5" /> : <ShoppingBag className="size-5" />}
                    {d === "here" ? "Tại quán" : "Mang đi"}
                  </button>
                ))}
              </div>
            </div>
            <label className="block">
              <span className="mb-2 block font-bold">
                Tên để gọi món <span className="font-normal text-mocha">(không bắt buộc)</span>
              </span>
              <input value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} placeholder="Ví dụ: Lan" className="h-14 w-full rounded-2xl border border-line bg-paper px-4 text-lg outline-none focus:border-caramel" />
            </label>
            {dining === "here" && (
              <label className="block">
                <span className="mb-2 block font-bold">
                  Số bàn <span className="font-normal text-mocha">(nếu đã ngồi)</span>
                </span>
                <input value={table} inputMode="numeric" onChange={(e) => setTable(e.target.value.replace(/[^0-9A-Za-z]/g, "").slice(0, 4))} placeholder="Ví dụ: 5" className="h-14 w-full rounded-2xl border border-line bg-paper px-4 text-lg outline-none focus:border-caramel" />
              </label>
            )}
            <div>
              <p className="mb-2 font-bold">{counter ? "Khách thanh toán bằng" : "Thanh toán"}</p>
              <div className="grid grid-cols-2 gap-2">
                {([
                  ["counter", counter ? "Tiền mặt" : "Tại quầy", counter ? "Đã thu" : "Tiền mặt hoặc thẻ"],
                  ["transfer", "Chuyển khoản", counter ? "Đã nhận" : "Quét mã tại quầy"],
                ] as const).map(([v, l, h]) => (
                  <button key={v} onClick={() => setPayment(v)} aria-pressed={payment === v} className={cn("press rounded-2xl border-2 px-4 py-3 text-left", payment === v ? "border-caramel bg-caramel-soft" : "border-line")}>
                    <span className="block font-semibold">{l}</span>
                    <span className="block text-sm text-mocha">{h}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-auto pt-6">
            {err && <p role="alert" className="mb-3 rounded-2xl bg-berry-soft px-4 py-3 font-medium text-berry">{err}</p>}
            <div className="mb-3 flex items-baseline justify-between">
              <span className="text-mocha">Tổng thanh toán</span>
              <span className="font-display text-4xl font-semibold tabular">{formatVND(total)}</span>
            </div>
            <Button size="xl" className="w-full" disabled={busy || cart.length === 0} onClick={submit}>
              {busy ? "Đang gửi đơn…" : "Đặt món"}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

// ======================= Hoàn tất =======================
function Done({ order, counter, onNew }: { order: Order; counter: boolean; onNew: () => void }) {
  const [left, setLeft] = useState(counter ? 8 : DONE_SECONDS);
  useEffect(() => {
    const t = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (left <= 0) onNew();
  }, [left, onNew]);
  const cups = order.items.reduce((s, i) => s + i.qty, 0);
  return (
    <div className="kiosk paper-grain grid min-h-dvh place-items-center bg-cream p-6">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto grid size-20 animate-pop place-items-center rounded-full bg-leaf text-white shadow-lift">
          <svg viewBox="0 0 24 24" className="size-10" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </div>
        <h1 className="mt-6 font-display text-4xl font-semibold">{order.customerName ? `Cảm ơn ${order.customerName}!` : "Đặt món thành công!"}</h1>
        <div className="relative mx-auto mt-8 animate-rise rounded-[32px] bg-paper px-8 py-8 shadow-lift">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-mocha">Số thứ tự</p>
          <p className="font-display text-[120px] font-semibold leading-none tabular text-espresso">{String(order.number).padStart(3, "0")}</p>
          <p className="mt-2 text-mocha">
            {cups} món · <span className="font-semibold text-espresso">{formatVND(order.total)}</span> · {order.dining === "here" ? (order.table ? `Bàn ${order.table}` : "Tại quán") : "Mang đi"}
          </p>
          <div className="absolute -left-3 top-1/2 size-6 rounded-full bg-cream" />
          <div className="absolute -right-3 top-1/2 size-6 rounded-full bg-cream" />
        </div>
        <p className="mt-6 text-lg">
          {counter
            ? "Đơn đã vào màn hình pha chế."
            : order.paid
              ? "Quầy đang pha, chúng mình sẽ gọi số của bạn."
              : order.payment === "transfer"
                ? "Mời bạn đến quầy quét mã chuyển khoản, rồi chờ gọi số nhé."
                : "Mời bạn thanh toán tại quầy, rồi chờ gọi số nhé."}
        </p>
        <Button size="lg" variant="dark" className="mt-8" onClick={onNew}>
          {counter ? "Tạo đơn tiếp" : "Xong"} <span className="tabular opacity-70">({left}s)</span>
        </Button>
      </div>
    </div>
  );
}

function IdleModal({ open, onStay, onTimeout }: { open: boolean; onStay: () => void; onTimeout: () => void }) {
  const [left, setLeft] = useState(IDLE_COUNTDOWN);
  useEffect(() => {
    if (!open) return;
    setLeft(IDLE_COUNTDOWN);
    const t = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [open]);
  useEffect(() => {
    if (open && left <= 0) onTimeout();
  }, [open, left, onTimeout]);
  return (
    <Modal open={open} onClose={onStay} label="Bạn còn ở đây không?" className="sm:max-w-md">
      <div className="p-8 text-center">
        <p className="font-display text-3xl font-semibold">Bạn vẫn đang chọn món chứ?</p>
        <p className="mt-2 text-mocha">Đơn sẽ tự huỷ sau <span className="font-bold tabular text-espresso">{left}</span> giây để người sau dùng máy.</p>
        <div className="mt-6 grid gap-2">
          <Button size="xl" onClick={onStay}>Tôi vẫn ở đây</Button>
          <Button size="lg" variant="ghost" onClick={onTimeout}>Huỷ đơn</Button>
        </div>
      </div>
    </Modal>
  );
}
