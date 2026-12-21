"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/components/ui";
import type { Bucket } from "@/lib/report";

// Hai màu đã kiểm tra: tách biệt với người mù màu (ΔE ≥ 19) và đủ tương phản trên nền sáng.
export const COLOR_A = "#c8642a";
export const COLOR_B = "#3b7bb0";

export function Delta({ a, b, invert = false, format = "pct", className }: { a: number; b: number; invert?: boolean; format?: "pct" | "abs"; className?: string }) {
  const d = a - b;
  const p = b ? d / b : null;
  if (Math.abs(d) < 1e-9) {
    return (
      <span className={cn("inline-flex items-center gap-1 rounded-full bg-foam px-2 py-0.5 text-sm font-semibold text-mocha", className)}>
        <Minus className="size-3.5" /> Không đổi
      </span>
    );
  }
  const good = invert ? d < 0 : d > 0;
  const txt = format === "abs" || p === null ? (p === null ? "Mới" : `${d > 0 ? "+" : "−"}${Math.abs(d)}`) : `${d > 0 ? "+" : "−"}${Math.abs(p * 100).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`;
  return (
    <span className={cn("inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-sm font-bold tabular", good ? "bg-leaf-soft text-leaf" : "bg-berry-soft text-berry", className)}>
      {d > 0 ? <ArrowUpRight className="size-4" /> : <ArrowDownRight className="size-4" />}
      {txt}
      <span className="sr-only">{good ? " (tốt hơn)" : " (kém hơn)"}</span>
    </span>
  );
}

export function SeriesKey({ kind, label, sub }: { kind: "a" | "b"; label: string; sub?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg width="22" height="10" aria-hidden>
        <line x1="1" y1="5" x2="21" y2="5" stroke={kind === "a" ? COLOR_A : COLOR_B} strokeWidth="3" strokeLinecap="round" strokeDasharray={kind === "b" ? "4 4" : undefined} />
      </svg>
      <span className="font-semibold text-espresso">{label}</span>
      {sub && <span className="text-mocha">{sub}</span>}
    </span>
  );
}

function niceMax(v: number) {
  if (v <= 0) return 1;
  const e = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / e;
  const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return m * e;
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.floor(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

export function CompareLine({
  rows,
  labelA,
  labelB,
  format,
  height = 300,
}: {
  rows: Bucket[];
  labelA: string;
  labelB: string;
  format: (n: number) => string;
  height?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 52, r: 92, t: 16, b: 30 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const max = niceMax(Math.max(1, ...rows.flatMap((r) => [r.a ?? 0, r.b ?? 0])));
  const x = (i: number) => pad.l + (rows.length <= 1 ? iw / 2 : (i * iw) / (rows.length - 1));
  const y = (v: number) => pad.t + ih - (v / max) * ih;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);

  const path = (key: "a" | "b") => {
    let d = "";
    rows.forEach((r, i) => {
      const v = r[key];
      if (v == null) return;
      d += `${d ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    });
    return d;
  };
  const lastIdx = (key: "a" | "b") => {
    for (let i = rows.length - 1; i >= 0; i--) if (rows[i][key] != null) return i;
    return -1;
  };
  const la = lastIdx("a");
  const lb = lastIdx("b");
  const area = la >= 0 ? `${path("a")}L${x(la)},${y(0)}L${x(rows.findIndex((r) => r.a != null))},${y(0)}Z` : "";

  // Nhãn cuối đường: đẩy ra nếu chồng nhau
  let yA = la >= 0 ? y(rows[la].a!) : 0;
  let yB = lb >= 0 ? y(rows[lb].b!) : 0;
  if (la >= 0 && lb >= 0 && Math.abs(yA - yB) < 30) {
    const mid = (yA + yB) / 2;
    const up = yA <= yB ? -15 : 15;
    yA = mid + up;
    yB = mid - up;
  }
  const step = Math.max(1, Math.ceil(rows.length / Math.max(3, Math.floor(iw / 64))));
  const h = hover != null ? rows[hover] : null;

  return (
    <div ref={ref} className="relative w-full select-none" onMouseLeave={() => setHover(null)}>
      <svg width={width} height={height} role="img" aria-label={`Biểu đồ đường so sánh ${labelA} và ${labelB}`}>
        <defs>
          <linearGradient id="areaA" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={COLOR_A} stopOpacity="0.18" />
            <stop offset="1" stopColor={COLOR_A} stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={pad.l + iw} y1={y(t)} y2={y(t)} stroke="#e6dac8" strokeDasharray={t === 0 ? undefined : "2 4"} />
            <text x={pad.l - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-latte text-[11px] tabular">
              {format(t)}
            </text>
          </g>
        ))}
        {rows.map((r, i) =>
          i % step === 0 || i === rows.length - 1 ? (
            <text key={r.key} x={x(i)} y={height - 8} textAnchor="middle" className="fill-mocha text-[11px]">
              {r.label}
            </text>
          ) : null,
        )}
        {area && <path d={area} fill="url(#areaA)" />}
        <path d={path("b")} fill="none" stroke={COLOR_B} strokeWidth="2" strokeDasharray="6 5" strokeLinecap="round" strokeLinejoin="round" />
        <path d={path("a")} fill="none" stroke={COLOR_A} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {lb >= 0 && (
          <g>
            <circle cx={x(lb)} cy={y(rows[lb].b!)} r="4" fill={COLOR_B} stroke="#fffdf9" strokeWidth="2" />
            <text x={x(lb) + 10} y={yB} dy="0.32em" className="fill-espresso text-[12px] font-semibold">{labelB}</text>
          </g>
        )}
        {la >= 0 && (
          <g>
            <circle cx={x(la)} cy={y(rows[la].a!)} r="4.5" fill={COLOR_A} stroke="#fffdf9" strokeWidth="2" />
            <text x={x(la) + 10} y={yA} dy="0.32em" className="fill-espresso text-[12px] font-bold">{labelA}</text>
          </g>
        )}
        {h && hover != null && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke="#2a1c15" strokeOpacity="0.25" />
            {h.b != null && <circle cx={x(hover)} cy={y(h.b)} r="5" fill={COLOR_B} stroke="#fffdf9" strokeWidth="2" />}
            {h.a != null && <circle cx={x(hover)} cy={y(h.a)} r="5" fill={COLOR_A} stroke="#fffdf9" strokeWidth="2" />}
          </g>
        )}
        {rows.map((r, i) => {
          const w = rows.length <= 1 ? iw : iw / (rows.length - 1);
          return <rect key={r.key} x={x(i) - w / 2} y={pad.t} width={w} height={ih} fill="transparent" onMouseEnter={() => setHover(i)} onTouchStart={() => setHover(i)} />;
        })}
      </svg>
      {h && hover != null && (
        <div
          className="pointer-events-none absolute top-2 z-10 min-w-[200px] rounded-2xl bg-espresso px-4 py-3 text-sm text-cream shadow-lift"
          style={{ left: Math.min(Math.max(x(hover) - 100, 0), width - 210) }}
        >
          <p className="mb-1.5 font-semibold">{h.aDate && h.bDate ? `${h.aDate} vs ${h.bDate}` : h.label}</p>
          <Row color={COLOR_A} label={labelA} value={h.a == null ? "Chưa tới" : format(h.a)} />
          <Row color={COLOR_B} label={labelB} value={h.b == null ? "—" : format(h.b)} dashed />
          {h.a != null && h.b != null && h.b > 0 && (
            <p className="mt-1.5 border-t border-cream/15 pt-1.5 text-cream/80">
              Chênh lệch: <b className="text-cream">{h.a - h.b >= 0 ? "+" : "−"}{format(Math.abs(h.a - h.b))}</b> ({h.a >= h.b ? "+" : "−"}
              {Math.abs(((h.a - h.b) / h.b) * 100).toFixed(0)}%)
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function Row({ color, label, value, dashed }: { color: string; label: string; value: string; dashed?: boolean }) {
  return (
    <p className="flex items-center gap-2">
      <svg width="14" height="6" aria-hidden>
        <line x1="1" y1="3" x2="13" y2="3" stroke={color} strokeWidth="3" strokeDasharray={dashed ? "3 3" : undefined} />
      </svg>
      <span className="text-cream/80">{label}</span>
      <span className="ml-auto pl-4 font-semibold tabular">{value}</span>
    </p>
  );
}

/** Cặp thanh ngang cho từng món: A trên, B dưới, cùng một thang đo. */
export function PairedBars({
  rows,
  labelA,
  labelB,
  format,
}: {
  rows: { id: string; name: string; a: number; b: number }[];
  labelA: string;
  labelB: string;
  format: (n: number) => string;
}) {
  const max = useMemo(() => Math.max(1, ...rows.flatMap((r) => [r.a, r.b])), [rows]);
  const [hover, setHover] = useState<string | null>(null);
  if (!rows.length) return <p className="py-10 text-center text-mocha">Chưa có dữ liệu bán hàng.</p>;
  return (
    <ul className="space-y-1" aria-label={`So sánh theo món giữa ${labelA} và ${labelB}`}>
      {rows.map((r) => (
        <li
          key={r.id}
          onMouseEnter={() => setHover(r.id)}
          onMouseLeave={() => setHover(null)}
          className={cn("grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-1.5 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_5.5rem]", hover === r.id && "bg-foam/70")}
        >
          <span className="truncate text-sm font-semibold" title={r.name}>{r.name}</span>
          <span className="space-y-[2px]">
            <Bar v={r.a} max={max} color={COLOR_A} text={format(r.a)} label={`${labelA}: ${format(r.a)}`} />
            <Bar v={r.b} max={max} color={COLOR_B} text={format(r.b)} label={`${labelB}: ${format(r.b)}`} hatched />
          </span>
          <span className="text-right">
            <Delta a={r.a} b={r.b} format="pct" className="text-xs" />
          </span>
        </li>
      ))}
    </ul>
  );
}

function Bar({ v, max, color, text, label, hatched }: { v: number; max: number; color: string; text: string; label: string; hatched?: boolean }) {
  const w = (v / max) * 100;
  return (
    <span className="flex items-center gap-2" title={label}>
      <span className="relative h-3 flex-1">
        <span
          className="absolute inset-y-0 left-0 rounded-r-[4px]"
          style={{
            width: `${Math.max(v > 0 ? 1 : 0, w)}%`,
            background: hatched ? `repeating-linear-gradient(135deg, ${color} 0 5px, ${color}cc 5px 7px)` : color,
          }}
        />
      </span>
      <span className="w-14 shrink-0 text-right text-xs font-semibold tabular text-roast">{text}</span>
    </span>
  );
}

/** Hai thanh mảnh so sánh nhanh trong thẻ KPI */
export function MiniCompare({ a, b }: { a: number; b: number }) {
  const m = Math.max(a, b, 1);
  return (
    <div className="space-y-1" aria-hidden>
      <div className="h-1.5 rounded-full bg-foam">
        <div className="h-1.5 rounded-full" style={{ width: `${(a / m) * 100}%`, background: COLOR_A }} />
      </div>
      <div className="h-1.5 rounded-full bg-foam">
        <div className="h-1.5 rounded-full" style={{ width: `${(b / m) * 100}%`, background: `repeating-linear-gradient(135deg, ${COLOR_B} 0 4px, ${COLOR_B}aa 4px 6px)` }} />
      </div>
    </div>
  );
}
