"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, BellOff, Check, Clock, Megaphone, ShoppingBag, Undo2, Utensils, X } from "lucide-react";
import { PageHeader } from "@/components/staff/StaffShell";
import { useStore } from "@/components/StoreProvider";
import { Button, Modal, Pill, cn, useToast } from "@/components/ui";
import { describeItem, formatVND, minutesSince, orderCups, startOfDay } from "@/lib/domain";
import type { Order, OrderStatus } from "@/lib/types";

const COLUMNS: { status: OrderStatus; title: string; hint: string; action: string; next: OrderStatus; dot: string }[] = [
  { status: "new", title: "Đơn mới", hint: "Chờ bắt đầu pha", action: "Bắt đầu pha", next: "preparing", dot: "bg-caramel" },
  { status: "preparing", title: "Đang pha", hint: "Đang làm tại quầy", action: "Xong · Gọi khách", next: "ready", dot: "bg-sky" },
  { status: "ready", title: "Chờ lấy", hint: "Đã gọi số", action: "Khách đã nhận", next: "done", dot: "bg-leaf" },
];

export default function OrdersPage() {
  const { data, store } = useStore();
  const toast = useToast();
  const [now, setNow] = useState(() => Date.now());
  const [sound, setSound] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [showDone, setShowDone] = useState(false);
  const seen = useRef<Set<string> | null>(null);
  const audio = useRef<AudioContext | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  // Chuông báo khi có đơn mới
  useEffect(() => {
    if (!data.ready) return;
    const ids = new Set(data.orders.map((o) => o.id));
    if (seen.current) {
      const fresh = data.orders.filter((o) => !seen.current!.has(o.id) && o.status === "new");
      if (fresh.length) {
        toast(`Có ${fresh.length} đơn mới · #${fresh.map((o) => o.number).join(", #")}`, "info");
        if (sound && audio.current) chime(audio.current);
      }
    }
    seen.current = ids;
  }, [data.orders, data.ready, sound, toast]);

  const today = startOfDay(new Date(now)).getTime();
  const todays = data.orders.filter((o) => new Date(o.createdAt).getTime() >= today && o.status !== "cancelled");
  const revenue = todays.reduce((s, o) => s + o.total, 0);
  const active = data.orders.filter((o) => ["new", "preparing", "ready"].includes(o.status));
  const oldest = active.filter((o) => o.status !== "ready").reduce((m, o) => Math.max(m, minutesSince(o.createdAt, now)), 0);
  const unpaid = active.filter((o) => !o.paid);
  const done = useMemo(
    () => data.orders.filter((o) => (o.status === "done" || o.status === "cancelled") && new Date(o.createdAt).getTime() >= today).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [data.orders, today],
  );

  const move = async (o: Order, status: OrderStatus) => {
    try {
      await store.setOrderStatus(o.id, status);
      if (status === "ready") callOut(o);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Lỗi cập nhật", "bad");
    }
  };

  return (
    <div className="paper-grain min-h-dvh">
      <PageHeader
        title="Quầy pha chế"
        sub={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-leaf opacity-60" />
                <span className="relative inline-flex size-2.5 rounded-full bg-leaf" />
              </span>
              Đang nhận đơn trực tiếp
            </span>
            <span>{new Date(now).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</span>
          </span>
        }
      >
        <Button
          variant={sound ? "dark" : "outline"}
          onClick={() => {
            if (!audio.current) audio.current = new AudioContext();
            const on = !sound;
            setSound(on);
            if (on) chime(audio.current);
          }}
          aria-pressed={sound}
        >
          {sound ? <Bell className="size-4" /> : <BellOff className="size-4" />}
          {sound ? "Chuông đang bật" : "Bật chuông báo"}
        </Button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 px-5 md:px-8 lg:grid-cols-4">
        <Stat label="Đơn hôm nay" value={String(todays.length)} />
        <Stat label="Doanh thu hôm nay" value={formatVND(revenue)} />
        <Stat label="Đơn chờ lâu nhất" value={active.length ? `${oldest} phút` : "—"} tone={oldest >= 10 ? "bad" : oldest >= 6 ? "warn" : undefined} />
        <Stat label="Chưa thu tiền" value={unpaid.length ? `${unpaid.length} đơn · ${formatVND(unpaid.reduce((s, o) => s + o.total, 0))}` : "Đã thu đủ"} tone={unpaid.length ? "warn" : "good"} />
      </div>

      <div className="grid gap-4 px-5 py-6 md:px-8 lg:grid-cols-3">
        {COLUMNS.map((col) => {
          const list = active.filter((o) => o.status === col.status).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          return (
            <section key={col.status} aria-label={col.title} className="flex min-h-[200px] flex-col rounded-[28px] bg-foam/60 p-3">
              <div className="flex items-center gap-2 px-2 pb-3 pt-1">
                <span className={cn("size-2.5 rounded-full", col.dot)} />
                <h2 className="text-lg font-bold">{col.title}</h2>
                <span className="grid h-6 min-w-6 place-items-center rounded-full bg-paper px-2 text-sm font-bold tabular">{list.length}</span>
                <span className="ml-auto text-sm text-mocha">{col.hint}</span>
              </div>
              <div className="flex flex-col gap-3">
                {list.length === 0 && <p className="rounded-2xl border-2 border-dashed border-line px-4 py-10 text-center text-sm text-latte">Không có đơn</p>}
                {list.map((o) => (
                  <Ticket
                    key={o.id}
                    o={o}
                    now={now}
                    col={col}
                    onNext={() => move(o, col.next)}
                    onBack={col.status !== "new" ? () => move(o, col.status === "ready" ? "preparing" : "new") : undefined}
                    onCancel={() => setCancelTarget(o)}
                    onPaid={async () => {
                      await store.setOrderPaid(o.id, !o.paid);
                      toast(o.paid ? `Đã bỏ đánh dấu thu tiền #${o.number}` : `Đã thu ${formatVND(o.total)} · #${o.number}`);
                    }}
                    onCall={() => callOut(o)}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <div className="px-5 pb-10 md:px-8">
        <button onClick={() => setShowDone((v) => !v)} className="press rounded-full px-4 py-2 font-semibold text-roast hover:bg-foam" aria-expanded={showDone}>
          {showDone ? "Ẩn" : "Xem"} đơn đã xong hôm nay ({done.length})
        </button>
        {showDone && (
          <div className="mt-3 overflow-hidden rounded-3xl border border-line bg-paper">
            <table className="w-full text-sm">
              <thead className="bg-foam/60 text-left text-mocha">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Số</th>
                  <th className="px-4 py-2.5 font-semibold">Giờ</th>
                  <th className="px-4 py-2.5 font-semibold">Món</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Tổng</th>
                  <th className="px-4 py-2.5 font-semibold">Trạng thái</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {done.slice(0, 60).map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-2.5 font-bold tabular">#{o.number}</td>
                    <td className="px-4 py-2.5 tabular text-mocha">{new Date(o.createdAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</td>
                    <td className="max-w-[320px] truncate px-4 py-2.5">{o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular">{formatVND(o.total)}</td>
                    <td className="px-4 py-2.5">{o.status === "done" ? <Pill tone="good">Hoàn tất</Pill> : <Pill tone="bad">Đã huỷ</Pill>}</td>
                    <td className="px-4 py-2.5 text-right">
                      {o.status === "done" && (
                        <button onClick={() => move(o, "ready")} className="text-sm font-medium text-mocha hover:text-espresso">
                          Mở lại
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={!!cancelTarget} onClose={() => setCancelTarget(null)} label="Huỷ đơn" className="sm:max-w-md">
        {cancelTarget && (
          <div className="p-7">
            <h2 className="font-display text-2xl font-semibold">Huỷ đơn #{cancelTarget.number}?</h2>
            <p className="mt-2 text-mocha">Nguyên liệu của đơn sẽ được hoàn lại vào kho. Đơn huỷ không tính vào doanh thu.</p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setCancelTarget(null)}>Giữ đơn</Button>
              <Button
                variant="danger"
                onClick={async () => {
                  await move(cancelTarget, "cancelled");
                  toast(`Đã huỷ đơn #${cancelTarget.number} và hoàn kho`);
                  setCancelTarget(null);
                }}
              >
                Huỷ đơn
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "good" | "warn" | "bad" }) {
  return (
    <div className="rounded-3xl border border-line/80 bg-paper px-5 py-4 shadow-card">
      <p className="text-sm text-mocha">{label}</p>
      <p className={cn("mt-1 text-xl font-bold tabular", tone === "bad" && "text-berry", tone === "warn" && "text-honey", tone === "good" && "text-leaf")}>{value}</p>
    </div>
  );
}

function Ticket({
  o,
  now,
  col,
  onNext,
  onBack,
  onCancel,
  onPaid,
  onCall,
}: {
  o: Order;
  now: number;
  col: (typeof COLUMNS)[number];
  onNext: () => void;
  onBack?: () => void;
  onCancel: () => void;
  onPaid: () => void;
  onCall: () => void;
}) {
  const mins = minutesSince(o.createdAt, now);
  const late = o.status !== "ready" && mins >= 10;
  const warn = o.status !== "ready" && mins >= 6;
  return (
    <article
      className={cn(
        "animate-rise overflow-hidden rounded-3xl border bg-paper shadow-card",
        late ? "border-berry/50" : warn ? "border-honey/50" : "border-line/80",
        o.status === "new" && "animate-pulse-ring",
      )}
    >
      <div className="px-4 pb-2 pt-4">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-4xl font-semibold leading-none tabular">#{String(o.number).padStart(3, "0")}</span>
          <span className={cn("flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-sm font-bold tabular", late ? "bg-berry-soft text-berry" : warn ? "bg-honey-soft text-honey" : "bg-foam text-roast")}>
            <Clock className="size-3.5" />
            {mins < 1 ? "Vừa xong" : `${mins} phút`}
          </span>
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
          <span className="font-semibold">{o.customerName ?? "Khách không tên"}</span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap text-mocha">
            {o.dining === "here" ? <Utensils className="size-3.5" /> : <ShoppingBag className="size-3.5" />}
            {o.dining === "here" ? (o.table ? `Bàn ${o.table}` : "Tại quán") : "Mang đi"}
          </span>
          <span className="whitespace-nowrap text-mocha">· {o.source === "kiosk" ? "iPad" : "Quầy"}</span>
        </p>
      </div>
      <ul className="space-y-2 px-4 py-2">
        {o.items.map((i, k) => {
          const d = describeItem(i);
          return (
            <li key={k} className="flex gap-3">
              <span className="grid h-7 min-w-7 place-items-center rounded-lg bg-espresso px-1.5 text-sm font-bold text-cream tabular">{i.qty}</span>
              <span className="min-w-0">
                <span className="block font-semibold leading-tight">{i.name}</span>
                {d && <span className="block text-sm text-mocha">{d}</span>}
                {i.note && <span className="mt-1 inline-block rounded-lg bg-honey-soft px-2 py-0.5 text-sm font-medium text-honey">{i.note}</span>}
              </span>
            </li>
          );
        })}
      </ul>
      {o.note && <p className="mx-4 mb-2 rounded-xl bg-honey-soft px-3 py-2 text-sm font-medium text-honey">Ghi chú: {o.note}</p>}
      <div className="flex items-center justify-between gap-2 border-t border-dashed border-line px-4 py-2.5">
        <button onClick={onPaid} className={cn("press whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold", o.paid ? "bg-leaf-soft text-leaf" : "bg-honey-soft text-honey")} aria-pressed={o.paid}>
          {o.paid ? "✓ Đã thu" : `Chưa thu · ${formatVND(o.total)}`}
          {!o.paid && <span className="sr-only">, bấm để đánh dấu đã thu</span>}
        </button>
        <span className="whitespace-nowrap text-sm text-mocha tabular">{orderCups(o)} món · {o.payment === "transfer" ? "CK" : "TM"}</span>
      </div>
      <div className="flex gap-2 bg-foam/40 p-3">
        {onBack ? (
          <button onClick={onBack} className="press grid size-12 place-items-center rounded-2xl bg-paper text-mocha hover:text-espresso" aria-label="Lùi lại bước trước" title="Lùi lại">
            <Undo2 className="size-5" />
          </button>
        ) : (
          <button onClick={onCancel} className="press grid size-12 place-items-center rounded-2xl bg-paper text-mocha hover:bg-berry-soft hover:text-berry" aria-label={`Huỷ đơn ${o.number}`} title="Huỷ đơn">
            <X className="size-5" />
          </button>
        )}
        {o.status === "ready" && (
          <button onClick={onCall} className="press grid size-12 place-items-center rounded-2xl bg-paper text-roast hover:bg-sky-soft hover:text-sky-deep" aria-label={`Gọi lại số ${o.number}`} title="Gọi lại bằng loa">
            <Megaphone className="size-5" />
          </button>
        )}
        <button
          onClick={onNext}
          className={cn(
            "press flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl font-semibold text-white",
            o.status === "new" && "bg-caramel hover:bg-caramel-deep",
            o.status === "preparing" && "bg-sky hover:bg-sky-deep",
            o.status === "ready" && "bg-leaf hover:brightness-95",
          )}
        >
          <Check className="size-5" /> {col.action}
        </button>
      </div>
    </article>
  );
}

function chime(ctx: AudioContext) {
  const t = ctx.currentTime;
  [880, 1318.5].forEach((f, i) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + i * 0.16);
    g.gain.exponentialRampToValueAtTime(0.25, t + i * 0.16 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.16 + 0.5);
    o.connect(g).connect(ctx.destination);
    o.start(t + i * 0.16);
    o.stop(t + i * 0.16 + 0.55);
  });
}

/** Đọc số thứ tự bằng giọng tiếng Việt của thiết bị (nếu có) */
function callOut(o: Order) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const text = `Mời số ${o.number}${o.customerName ? `, bạn ${o.customerName}` : ""}, nhận đồ uống tại quầy.`;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "vi-VN";
  const vi = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("vi"));
  if (vi) u.voice = vi;
  u.rate = 0.95;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}
