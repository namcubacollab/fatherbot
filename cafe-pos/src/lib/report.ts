// Tính toán báo cáo so sánh hai kỳ (A = kỳ đang xem, B = kỳ đối chiếu).

import { addDays, orderCost, orderCups, startOfDay } from "./domain";
import type { Category, Order } from "./types";

export type Period = { start: Date; end: Date; fullEnd: Date; label: string; sub: string };

export type PresetId = "day" | "dow" | "week" | "month" | "custom";

export const PRESETS: { id: PresetId; label: string }[] = [
  { id: "day", label: "Hôm nay · Hôm qua" },
  { id: "dow", label: "Hôm nay · Cùng thứ tuần trước" },
  { id: "week", label: "7 ngày qua · 7 ngày trước" },
  { id: "month", label: "Tháng này · Tháng trước" },
  { id: "custom", label: "Tuỳ chọn" },
];

const WD = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
export const dayLabel = (d: Date) => `${WD[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
const fmtD = (d: Date) => `${d.getDate()}/${d.getMonth() + 1}`;

function range(start: Date, fullEnd: Date, now: Date, label: string): Period {
  const end = fullEnd > now ? now : fullEnd;
  const lastDay = addDays(fullEnd, -1);
  const sameDay = startOfDay(start).getTime() === startOfDay(lastDay).getTime();
  const sub = sameDay ? dayLabel(start) : `${fmtD(start)} – ${fmtD(lastDay)}`;
  return { start, end, fullEnd, label, sub };
}

/** B được cắt tới cùng "độ dài đã trôi qua" với A để so sánh công bằng khi A chưa kết thúc. */
function alignB(a: Period, bStart: Date, bFullEnd: Date, fair: boolean, label: string, now: Date): Period {
  const b = range(bStart, bFullEnd, now, label);
  if (fair) {
    const cut = new Date(bStart.getTime() + (a.end.getTime() - a.start.getTime()));
    if (cut < b.end) b.end = cut;
  }
  return b;
}

export function buildPeriods(
  preset: PresetId,
  fair: boolean,
  now: Date,
  custom?: { a: [string, string]; b: [string, string] },
): { a: Period; b: Period; inProgress: boolean } {
  const today = startOfDay(now);
  const tomorrow = addDays(today, 1);
  let a: Period;
  let b: Period;
  switch (preset) {
    case "day":
      a = range(today, tomorrow, now, "Hôm nay");
      b = alignB(a, addDays(today, -1), today, fair, "Hôm qua", now);
      break;
    case "dow":
      a = range(today, tomorrow, now, "Hôm nay");
      b = alignB(a, addDays(today, -7), addDays(today, -6), fair, `${WD[today.getDay()]} tuần trước`, now);
      break;
    case "week":
      a = range(addDays(today, -6), tomorrow, now, "7 ngày qua");
      b = alignB(a, addDays(today, -13), addDays(today, -6), fair, "7 ngày trước đó", now);
      break;
    case "month": {
      const m0 = new Date(now.getFullYear(), now.getMonth(), 1);
      const m1 = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      const p0 = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      a = range(m0, m1, now, `Tháng ${now.getMonth() + 1}`);
      b = alignB(a, p0, m0, fair, `Tháng ${p0.getMonth() + 1}`, now);
      break;
    }
    case "custom": {
      const parse = (s: string) => {
        const [y, m, d] = s.split("-").map(Number);
        return new Date(y, (m || 1) - 1, d || 1);
      };
      const c = custom!;
      const a0 = parse(c.a[0]);
      const a1 = addDays(parse(c.a[1] < c.a[0] ? c.a[0] : c.a[1]), 1);
      const b0 = parse(c.b[0]);
      const b1 = addDays(parse(c.b[1] < c.b[0] ? c.b[0] : c.b[1]), 1);
      a = range(a0, a1, now, "Kỳ A");
      b = range(b0, b1, now, "Kỳ B");
      a.label = a.sub;
      b.label = b.sub;
      break;
    }
  }
  return { a, b, inProgress: a.end < a.fullEnd };
}

export type Summary = {
  revenue: number;
  orders: number;
  aov: number;
  cups: number;
  profit: number;
  margin: number;
  byProduct: Map<string, { name: string; categoryId: string; qty: number; revenue: number }>;
  byCategory: Map<string, number>;
  byHour: number[];
};

export function summarize(orders: Order[]): Summary {
  const valid = orders.filter((o) => o.status !== "cancelled");
  const revenue = valid.reduce((s, o) => s + o.total, 0);
  const cost = valid.reduce((s, o) => s + orderCost(o), 0);
  const byProduct = new Map<string, { name: string; categoryId: string; qty: number; revenue: number }>();
  const byCategory = new Map<string, number>();
  const byHour = Array(24).fill(0);
  for (const o of valid) {
    byHour[new Date(o.createdAt).getHours()] += 1;
    for (const i of o.items) {
      const cur = byProduct.get(i.productId) ?? { name: i.name, categoryId: i.categoryId, qty: 0, revenue: 0 };
      cur.qty += i.qty;
      cur.revenue += i.unitPrice * i.qty;
      byProduct.set(i.productId, cur);
      byCategory.set(i.categoryId, (byCategory.get(i.categoryId) ?? 0) + i.unitPrice * i.qty);
    }
  }
  return {
    revenue,
    orders: valid.length,
    aov: valid.length ? revenue / valid.length : 0,
    cups: valid.reduce((s, o) => s + orderCups(o), 0),
    profit: revenue - cost,
    margin: revenue ? (revenue - cost) / revenue : 0,
    byProduct,
    byCategory,
    byHour,
  };
}

export type Bucket = { key: number; label: string; a: number | null; b: number | null; aDate?: string; bDate?: string };

/** Chia hai kỳ theo giờ (nếu là 1 ngày) hoặc theo ngày thứ n trong kỳ. */
export function buckets(a: Period, b: Period, aOrders: Order[], bOrders: Order[], metric: "revenue" | "orders"): { mode: "hour" | "day"; rows: Bucket[] } {
  const DAY = 86400000;
  const spanA = Math.round((a.fullEnd.getTime() - a.start.getTime()) / DAY);
  const spanB = Math.round((b.fullEnd.getTime() - b.start.getTime()) / DAY);
  const val = (o: Order) => (metric === "revenue" ? o.total : 1);
  const live = (os: Order[]) => os.filter((o) => o.status !== "cancelled");

  if (spanA <= 1 && spanB <= 1) {
    const ha = Array(24).fill(0);
    const hb = Array(24).fill(0);
    live(aOrders).forEach((o) => (ha[new Date(o.createdAt).getHours()] += val(o)));
    live(bOrders).forEach((o) => (hb[new Date(o.createdAt).getHours()] += val(o)));
    let lo = 24;
    let hi = -1;
    for (let h = 0; h < 24; h++) {
      if (ha[h] || hb[h]) {
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
      }
    }
    if (hi < 0) {
      lo = 6;
      hi = 22;
    }
    lo = Math.min(lo, 7);
    hi = Math.max(hi, 21);
    const aEndH = a.end < a.fullEnd ? (a.end.getTime() - a.start.getTime()) / 3600000 : 24;
    const bEndH = b.end < b.fullEnd ? (b.end.getTime() - b.start.getTime()) / 3600000 : 24;
    const rows: Bucket[] = [];
    for (let h = lo; h <= hi; h++) {
      rows.push({ key: h, label: `${h}h`, a: h < aEndH ? ha[h] : null, b: h < bEndH ? hb[h] : null });
    }
    return { mode: "hour", rows };
  }

  const n = Math.min(62, Math.max(spanA, spanB));
  const da = Array(n).fill(0);
  const db = Array(n).fill(0);
  live(aOrders).forEach((o) => {
    const k = Math.floor((startOfDay(new Date(o.createdAt)).getTime() - a.start.getTime()) / DAY + 0.01);
    if (k >= 0 && k < n) da[k] += val(o);
  });
  live(bOrders).forEach((o) => {
    const k = Math.floor((startOfDay(new Date(o.createdAt)).getTime() - b.start.getTime()) / DAY + 0.01);
    if (k >= 0 && k < n) db[k] += val(o);
  });
  const rows: Bucket[] = [];
  for (let k = 0; k < n; k++) {
    const dA = addDays(a.start, k);
    const dB = addDays(b.start, k);
    rows.push({
      key: k,
      label: k < spanA ? dayLabel(dA) : `Ngày ${k + 1}`,
      a: k < spanA && dA < a.end ? da[k] : null,
      b: k < spanB && dB < b.end ? db[k] : null,
      aDate: k < spanA ? dayLabel(dA) : undefined,
      bDate: k < spanB ? dayLabel(dB) : undefined,
    });
  }
  return { mode: "day", rows };
}

export function pct(a: number, b: number): number | null {
  if (!b) return a ? null : 0;
  return (a - b) / b;
}

export type Insight = { tone: "good" | "bad" | "info"; text: string };

export function insights(A: Summary, B: Summary, la: string, lb: string, cats: Category[], fmt: (n: number) => string): Insight[] {
  const out: Insight[] = [];
  if (!A.orders && !B.orders) return [{ tone: "info", text: "Chưa có đơn nào trong cả hai kỳ." }];
  const dRev = A.revenue - B.revenue;
  const p = pct(A.revenue, B.revenue);
  if (B.orders && A.orders) {
    // Tách nguyên nhân: do số đơn hay do giá trị mỗi đơn
    const fromOrders = (A.orders - B.orders) * B.aov;
    const fromAov = A.orders * (A.aov - B.aov);
    const driver =
      Math.abs(fromOrders) >= Math.abs(fromAov)
        ? `chủ yếu do số đơn ${A.orders >= B.orders ? "tăng" : "giảm"} (${A.orders - B.orders >= 0 ? "+" : ""}${A.orders - B.orders} đơn)`
        : `chủ yếu do mỗi đơn ${A.aov >= B.aov ? "chi nhiều hơn" : "chi ít hơn"} (${A.aov >= B.aov ? "+" : "−"}${fmt(Math.abs(A.aov - B.aov))}/đơn)`;
    out.push({
      tone: dRev >= 0 ? "good" : "bad",
      text: `Doanh thu ${la.toLowerCase()} ${dRev >= 0 ? "tăng" : "giảm"} ${fmt(Math.abs(dRev))}${p != null ? ` (${dRev >= 0 ? "+" : "−"}${Math.abs(p * 100).toFixed(1).replace(".", ",")}%)` : ""} so với ${lb.toLowerCase()}, ${driver}.`,
    });
  }
  const ids = new Set([...A.byProduct.keys(), ...B.byProduct.keys()]);
  const diffs = [...ids].map((id) => {
    const a = A.byProduct.get(id);
    const b = B.byProduct.get(id);
    return { name: a?.name ?? b?.name ?? id, d: (a?.qty ?? 0) - (b?.qty ?? 0), a: a?.qty ?? 0, b: b?.qty ?? 0 };
  });
  const up = diffs.filter((x) => x.d > 0).sort((x, y) => y.d - x.d)[0];
  const down = diffs.filter((x) => x.d < 0).sort((x, y) => x.d - y.d)[0];
  if (up) out.push({ tone: "good", text: `${up.name} bán thêm được ${up.d} phần (${up.b} → ${up.a}), tăng mạnh nhất.` });
  if (down) out.push({ tone: "bad", text: `${down.name} giảm ${Math.abs(down.d)} phần (${down.b} → ${down.a}): kiểm tra tồn kho, vị trí trên thực đơn hoặc chất lượng.` });
  const peak = (h: number[]) => h.indexOf(Math.max(...h));
  if (A.orders > 5 && B.orders > 5) {
    const pa = peak(A.byHour);
    const pb = peak(B.byHour);
    out.push({
      tone: "info",
      text: pa === pb ? `Giờ cao điểm giữ nguyên ở khung ${pa}h–${pa + 1}h: xếp thêm người vào khung này.` : `Giờ cao điểm dời từ ${pb}h sang ${pa}h: cân nhắc đổi ca pha chế.`,
    });
  }
  if (A.revenue && B.revenue) {
    const dm = (A.margin - B.margin) * 100;
    if (Math.abs(dm) >= 0.5)
      out.push({ tone: dm >= 0 ? "good" : "bad", text: `Biên lãi gộp ${dm >= 0 ? "tăng" : "giảm"} ${Math.abs(dm).toFixed(1).replace(".", ",")} điểm % (${(B.margin * 100).toFixed(0)}% → ${(A.margin * 100).toFixed(0)}%).` });
  }
  const catNames = new Map(cats.map((c) => [c.id, c.name]));
  const catDiff = [...new Set([...A.byCategory.keys(), ...B.byCategory.keys()])]
    .map((id) => ({ id, share: (A.byCategory.get(id) ?? 0) / (A.revenue || 1) - (B.byCategory.get(id) ?? 0) / (B.revenue || 1) }))
    .sort((x, y) => Math.abs(y.share) - Math.abs(x.share))[0];
  if (catDiff && Math.abs(catDiff.share) >= 0.03)
    out.push({ tone: "info", text: `Tỷ trọng nhóm ${catNames.get(catDiff.id) ?? catDiff.id} ${catDiff.share > 0 ? "tăng" : "giảm"} ${Math.abs(catDiff.share * 100).toFixed(0)} điểm % trong cơ cấu doanh thu.` });
  return out;
}
