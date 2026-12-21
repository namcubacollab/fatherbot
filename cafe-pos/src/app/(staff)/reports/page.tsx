"use client";

import { useEffect, useMemo, useState } from "react";
import { Lightbulb, Table2, TrendingDown, TrendingUp, Info } from "lucide-react";
import { COLOR_A, COLOR_B, CompareLine, Delta, MiniCompare, PairedBars, SeriesKey } from "@/components/reports/charts";
import { PageHeader } from "@/components/staff/StaffShell";
import { useStore } from "@/components/StoreProvider";
import { cn } from "@/components/ui";
import { addDays, formatShortVND, formatVND } from "@/lib/domain";
import { PRESETS, buckets, buildPeriods, insights, summarize, type PresetId } from "@/lib/report";
import type { Order } from "@/lib/types";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function ReportsPage() {
  const { data, store } = useStore();
  const [preset, setPreset] = useState<PresetId>("day");
  const [fair, setFair] = useState(true);
  const [now, setNow] = useState(() => new Date());
  const [custom, setCustom] = useState(() => {
    const t = new Date();
    return { a: [iso(addDays(t, -6)), iso(t)] as [string, string], b: [iso(addDays(t, -13)), iso(addDays(t, -7))] as [string, string] };
  });
  const [metric, setMetric] = useState<"revenue" | "orders">("revenue");
  const [cumulative, setCumulative] = useState(false);
  const [prodMetric, setProdMetric] = useState<"qty" | "revenue">("qty");
  const [showTable, setShowTable] = useState(false);
  const [orders, setOrders] = useState<{ a: Order[]; b: Order[] } | null>(null);

  const { a, b, inProgress } = useMemo(() => buildPeriods(preset, fair, now, custom), [preset, fair, now, custom]);
  const key = `${a.start.getTime()}-${a.end.getTime()}-${b.start.getTime()}-${b.end.getTime()}`;

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => setNow(new Date()), [data.orders.length]);

  useEffect(() => {
    let alive = true;
    setOrders(null);
    Promise.all([store.fetchOrders(a.start, a.end), store.fetchOrders(b.start, b.end)]).then(([oa, ob]) => alive && setOrders({ a: oa, b: ob }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, key]);

  const A = useMemo(() => summarize(orders?.a ?? []), [orders]);
  const B = useMemo(() => summarize(orders?.b ?? []), [orders]);
  const fmtMetric = metric === "revenue" ? formatShortVND : (n: number) => `${Math.round(n)}`;
  const chart = useMemo(() => {
    const res = buckets(a, b, orders?.a ?? [], orders?.b ?? [], metric);
    if (!cumulative) return res;
    let sa = 0;
    let sb = 0;
    return { ...res, rows: res.rows.map((r) => ({ ...r, a: r.a == null ? null : (sa += r.a), b: r.b == null ? null : (sb += r.b) })) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, metric, cumulative, key]);

  const prodRows = useMemo(() => {
    const ids = new Set([...A.byProduct.keys(), ...B.byProduct.keys()]);
    return [...ids]
      .map((id) => {
        const pa = A.byProduct.get(id);
        const pb = B.byProduct.get(id);
        const f = prodMetric === "qty" ? "qty" : "revenue";
        return { id, name: pa?.name ?? pb?.name ?? id, a: pa?.[f] ?? 0, b: pb?.[f] ?? 0 };
      })
      .sort((x, y) => y.a - x.a || y.b - x.b)
      .slice(0, 10);
  }, [A, B, prodMetric]);

  const notes = useMemo(() => insights(A, B, a.label, b.label, data.categories, formatVND), [A, B, a.label, b.label, data.categories]);
  const loading = orders === null;

  const kpis = [
    { label: "Doanh thu", a: A.revenue, b: B.revenue, fmt: formatVND },
    { label: "Số đơn", a: A.orders, b: B.orders, fmt: (n: number) => n.toLocaleString("vi-VN") },
    { label: "Giá trị TB / đơn", a: A.aov, b: B.aov, fmt: formatVND },
    { label: "Số món bán ra", a: A.cups, b: B.cups, fmt: (n: number) => n.toLocaleString("vi-VN") },
    { label: "Lãi gộp", a: A.profit, b: B.profit, fmt: formatVND, sub: `Biên ${Math.round(A.margin * 100)}% vs ${Math.round(B.margin * 100)}%` },
  ];

  return (
    <div className="paper-grain min-h-dvh pb-12">
      <PageHeader title="Báo cáo so sánh" sub="Đặt hai kỳ cạnh nhau: thấy ngay cái gì tăng, cái gì giảm và vì sao." />

      {/* ---- Bộ chọn hai kỳ ---- */}
      <div className="z-20 border-y md:sticky md:top-0 border-line/60 bg-cream/90 px-5 py-3 backdrop-blur md:px-8">
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1" role="radiogroup" aria-label="Chọn cặp kỳ so sánh">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              role="radio"
              aria-checked={preset === p.id}
              onClick={() => setPreset(p.id)}
              className={cn("press h-10 shrink-0 rounded-full px-4 text-sm font-semibold", preset === p.id ? "bg-espresso text-cream" : "bg-paper text-roast hover:bg-foam")}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="mt-3 grid items-stretch gap-2 md:grid-cols-[1fr_auto_1fr]">
          <PeriodCard kind="a" title={a.label} sub={a.sub} extra={inProgress ? `tính đến ${now.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}` : undefined}>
            {preset === "custom" && <DateRange value={custom.a} onChange={(v) => setCustom((c) => ({ ...c, a: v }))} label="Kỳ A" />}
          </PeriodCard>
          <span className="grid place-items-center font-display text-xl italic text-latte" aria-hidden>
            vs
          </span>
          <PeriodCard
            kind="b"
            title={b.label}
            sub={b.sub}
            extra={fair && inProgress && b.end < b.fullEnd ? `cắt đến ${preset === "day" || preset === "dow" ? "" : `${b.end.getDate()}/${b.end.getMonth() + 1} `}${b.end.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })} cho công bằng` : undefined}
          >
            {preset === "custom" && <DateRange value={custom.b} onChange={(v) => setCustom((c) => ({ ...c, b: v }))} label="Kỳ B" />}
          </PeriodCard>
        </div>
        {inProgress && preset !== "custom" && (
          <label className="mt-2 flex w-fit cursor-pointer items-center gap-2 text-sm text-mocha">
            <input type="checkbox" checked={fair} onChange={(e) => setFair(e.target.checked)} className="size-4 accent-[#c8642a]" />
            So sánh công bằng: chỉ lấy kỳ B đến cùng thời điểm với kỳ A
            <span title="Kỳ A chưa kết thúc. Nếu so với cả ngày/tháng của kỳ B, số liệu sẽ luôn có vẻ giảm." className="text-latte">
              <Info className="size-4" />
            </span>
          </label>
        )}
      </div>

      <div className={cn("space-y-5 px-5 pt-5 transition-opacity md:px-8", loading && "opacity-50")} aria-busy={loading}>
        {/* ---- KPI ---- */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
          {kpis.map((k, i) => (
            <div key={k.label} className={cn("flex flex-col rounded-[24px] border border-line/80 bg-paper p-4 shadow-card", i === 0 && "col-span-2 md:col-span-1")}>
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium text-mocha">{k.label}</p>
                <Delta a={k.a} b={k.b} />
              </div>
              <p className="mt-2 font-display text-[26px] font-semibold leading-none tabular lg:text-[22px] xl:text-[26px]">{k.fmt(k.a)}</p>
              <p className="mt-1.5 text-sm text-mocha">
                {b.label}: <span className="font-semibold tabular text-roast">{k.fmt(k.b)}</span>
              </p>
              {k.sub && <p className="text-xs text-mocha">{k.sub}</p>}
              <div className="mt-auto pt-3">
                <MiniCompare a={k.a} b={k.b} />
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          {/* ---- Biểu đồ theo thời gian ---- */}
          <section className="rounded-[28px] border border-line/80 bg-paper p-5 shadow-card">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg font-bold">{metric === "revenue" ? "Doanh thu" : "Số đơn"} {chart.mode === "hour" ? "theo giờ" : "theo ngày"}</h2>
              <div className="ml-auto flex flex-wrap gap-1.5">
                <Toggle opts={[["revenue", "Doanh thu"], ["orders", "Số đơn"]]} value={metric} onChange={setMetric} />
                <Toggle opts={[["each", chart.mode === "hour" ? "Từng giờ" : "Từng ngày"], ["cum", "Cộng dồn"]]} value={cumulative ? "cum" : "each"} onChange={(v) => setCumulative(v === "cum")} />
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <SeriesKey kind="a" label={a.label} sub={a.sub} />
              <SeriesKey kind="b" label={b.label} sub={b.sub} />
            </div>
            <div className="mt-3">
              <CompareLine rows={chart.rows} labelA={a.label} labelB={b.label} format={fmtMetric} />
            </div>
            <button onClick={() => setShowTable((v) => !v)} className="mt-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-mocha hover:bg-foam" aria-expanded={showTable}>
              <Table2 className="size-4" /> {showTable ? "Ẩn bảng số liệu" : "Xem bảng số liệu"}
            </button>
            {showTable && (
              <div className="mt-2 max-h-72 overflow-auto rounded-2xl border border-line">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-foam text-left text-mocha">
                    <tr>
                      <th className="px-3 py-2 font-semibold">{chart.mode === "hour" ? "Giờ" : "Ngày"}</th>
                      <th className="px-3 py-2 text-right font-semibold">{a.label}</th>
                      <th className="px-3 py-2 text-right font-semibold">{b.label}</th>
                      <th className="px-3 py-2 text-right font-semibold">Chênh lệch</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {chart.rows.map((r) => (
                      <tr key={r.key}>
                        <td className="px-3 py-1.5">{r.aDate && r.bDate ? `${r.aDate} / ${r.bDate}` : r.label}</td>
                        <td className="px-3 py-1.5 text-right tabular">{r.a == null ? "—" : fmtMetric(r.a)}</td>
                        <td className="px-3 py-1.5 text-right tabular">{r.b == null ? "—" : fmtMetric(r.b)}</td>
                        <td className="px-3 py-1.5 text-right tabular">{r.a != null && r.b != null ? `${r.a - r.b >= 0 ? "+" : "−"}${fmtMetric(Math.abs(r.a - r.b))}` : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* ---- Nhận định tự động ---- */}
          <section className="rounded-[28px] bg-espresso p-5 text-cream shadow-lift">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Lightbulb className="size-5 text-[#f6c66a]" /> Điều đáng chú ý
            </h2>
            <p className="text-sm text-cream/65">Tự rút ra từ hai kỳ, đọc xong biết nên làm gì.</p>
            <ul className="mt-4 space-y-3">
              {notes.map((n, i) => (
                <li key={i} className="flex gap-3 rounded-2xl bg-cream/[0.07] p-3 text-[15px] leading-snug">
                  <span className={cn("mt-0.5 grid size-7 shrink-0 place-items-center rounded-full", n.tone === "good" ? "bg-[#8fd6a5]/20 text-[#8fd6a5]" : n.tone === "bad" ? "bg-[#f19a8f]/20 text-[#f19a8f]" : "bg-cream/10 text-cream/80")}>
                    {n.tone === "good" ? <TrendingUp className="size-4" /> : n.tone === "bad" ? <TrendingDown className="size-4" /> : <Info className="size-4" />}
                  </span>
                  <span>{n.text}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <section className="rounded-[28px] border border-line/80 bg-paper p-5 shadow-card">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg font-bold">Từng món: kỳ này so với kỳ trước</h2>
              <div className="ml-auto">
                <Toggle opts={[["qty", "Số phần"], ["revenue", "Doanh thu"]]} value={prodMetric} onChange={setProdMetric} />
              </div>
            </div>
            <div className="mb-3 mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <span className="inline-flex items-center gap-2">
                <span className="h-3 w-5 rounded-r-[4px]" style={{ background: COLOR_A }} /> <b>{a.label}</b>
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-3 w-5 rounded-r-[4px]" style={{ background: `repeating-linear-gradient(135deg, ${COLOR_B} 0 5px, ${COLOR_B}cc 5px 7px)` }} /> <b>{b.label}</b>
              </span>
              <span className="text-mocha">Top 10 theo {a.label.toLowerCase()}</span>
            </div>
            <PairedBars rows={prodRows} labelA={a.label} labelB={b.label} format={prodMetric === "qty" ? (n) => `${n}` : formatShortVND} />
          </section>

          <section className="rounded-[28px] border border-line/80 bg-paper p-5 shadow-card">
            <h2 className="text-lg font-bold">Cơ cấu doanh thu theo nhóm</h2>
            <p className="text-sm text-mocha">Tỷ trọng mỗi nhóm trong tổng doanh thu của từng kỳ.</p>
            <table className="mt-4 w-full text-sm">
              <thead className="text-left text-mocha">
                <tr>
                  <th className="pb-2 font-semibold">Nhóm</th>
                  <th className="pb-2 text-right font-semibold">{a.label}</th>
                  <th className="pb-2 text-right font-semibold">{b.label}</th>
                  <th className="pb-2 text-right font-semibold">Biến động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.categories.map((c) => {
                  const va = A.byCategory.get(c.id) ?? 0;
                  const vb = B.byCategory.get(c.id) ?? 0;
                  const sa = A.revenue ? va / A.revenue : 0;
                  const sb = B.revenue ? vb / B.revenue : 0;
                  return (
                    <tr key={c.id}>
                      <td className="py-3 font-semibold">
                        <span aria-hidden>{c.icon}</span> {c.name}
                      </td>
                      <td className="py-3 text-right tabular">
                        <span className="block font-semibold">{formatShortVND(va)}</span>
                        <span className="text-xs text-mocha">{Math.round(sa * 100)}%</span>
                      </td>
                      <td className="py-3 text-right tabular">
                        <span className="block font-semibold">{formatShortVND(vb)}</span>
                        <span className="text-xs text-mocha">{Math.round(sb * 100)}%</span>
                      </td>
                      <td className="py-3 text-right">
                        <Delta a={va} b={vb} className="text-xs" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="mt-5 space-y-2">
              {(["a", "b"] as const).map((k) => {
                const S = k === "a" ? A : B;
                return (
                  <div key={k}>
                    <p className="mb-1 text-xs font-semibold text-mocha">{k === "a" ? a.label : b.label}</p>
                    <div className="flex h-3 gap-[2px] overflow-hidden rounded-full">
                      {data.categories.map((c, i) => {
                        const v = S.byCategory.get(c.id) ?? 0;
                        if (!v) return null;
                        const shades = k === "a" ? ["#c8642a", "#d98552", "#e8a77e", "#f2c9ab"] : ["#3b7bb0", "#5e95c3", "#87b1d4", "#b3cde4"];
                        return <span key={c.id} title={`${c.name}: ${Math.round((v / (S.revenue || 1)) * 100)}%`} style={{ width: `${(v / (S.revenue || 1)) * 100}%`, background: shades[i % 4] }} />;
                      })}
                    </div>
                  </div>
                );
              })}
              <p className="pt-1 text-xs text-mocha">Thứ tự trên thanh: {data.categories.map((c) => c.name).join(" → ")}</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function PeriodCard({ kind, title, sub, extra, children }: { kind: "a" | "b"; title: string; sub: string; extra?: string; children?: React.ReactNode }) {
  const color = kind === "a" ? COLOR_A : COLOR_B;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border-2 bg-paper px-4 py-2.5" style={{ borderColor: `${color}55` }}>
      <span className="grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold text-white" style={{ background: color }}>
        {kind.toUpperCase()}
      </span>
      <div className="min-w-0">
        <p className="font-bold leading-tight">{title}</p>
        <p className="text-sm text-mocha">
          {sub}
          {extra && <span> · {extra}</span>}
        </p>
      </div>
      {children && <div className="ml-auto">{children}</div>}
    </div>
  );
}

function DateRange({ value, onChange, label }: { value: [string, string]; onChange: (v: [string, string]) => void; label: string }) {
  const cls = "h-9 rounded-lg border border-line bg-cream px-2 text-sm";
  return (
    <span className="flex items-center gap-1">
      <input type="date" aria-label={`${label} từ ngày`} className={cls} value={value[0]} onChange={(e) => onChange([e.target.value, value[1]])} />
      <span className="text-mocha">→</span>
      <input type="date" aria-label={`${label} đến ngày`} className={cls} value={value[1]} onChange={(e) => onChange([value[0], e.target.value])} />
    </span>
  );
}

function Toggle<T extends string>({ opts, value, onChange }: { opts: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-full bg-foam p-1" role="radiogroup">
      {opts.map(([v, l]) => (
        <button key={v} role="radio" aria-checked={value === v} onClick={() => onChange(v)} className={cn("press h-8 rounded-full px-3 text-sm font-semibold", value === v ? "bg-paper text-espresso shadow-card" : "text-mocha")}>
          {l}
        </button>
      ))}
    </div>
  );
}
