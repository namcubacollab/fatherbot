"use client";

import { useId } from "react";
import type { ArtSpec } from "@/lib/types";

/** Minh hoạ món bằng SVG: nhẹ, sắc nét trên màn Retina, đổi màu theo từng món. */
export function DrinkArt({ art, className, animated = false, backdrop = true }: { art: ArtSpec; className?: string; animated?: boolean; backdrop?: boolean }) {
  const raw = useId().replace(/[^a-zA-Z0-9]/g, "");
  const id = (s: string) => `${raw}-${s}`;
  const base = art.base;
  const top = art.top ?? lighten(base, 0.35);
  const accent = art.accent ?? "#f6c66a";

  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id("liquid")} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={darken(base, 0.12)} />
          <stop offset="1" stopColor={base} />
        </linearGradient>
        <linearGradient id={id("glass")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.25" stopColor="#fff" stopOpacity="0.1" />
          <stop offset="0.8" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.3" />
        </linearGradient>
        <radialGradient id={id("bg")} cx="0.5" cy="0.55" r="0.5">
          <stop offset="0" stopColor={mix(base, "#fff8ee", 0.78)} />
          <stop offset="1" stopColor={mix(base, "#fff8ee", 0.9)} />
        </radialGradient>
        <clipPath id={id("cup")}>
          <path d="M52 52 L148 52 L136 178 Q135 184 129 184 L71 184 Q65 184 64 178 Z" />
        </clipPath>
      </defs>

      {backdrop && <circle cx="100" cy="108" r="88" fill={`url(#${id("bg")})`} />}
      <ellipse cx="100" cy="188" rx="54" ry="6" fill="#2a1c15" opacity="0.10" />

      {(art.kind === "iced" || art.kind === "tea") && (
        <g>
          <g clipPath={`url(#${id("cup")})`}>
            <rect x="40" y="70" width="120" height="120" fill={`url(#${id("liquid")})`} />
            {art.kind === "iced" && art.top && (
              <path d="M40 70 L160 70 L160 98 Q130 108 100 98 T40 100 Z" fill={top} opacity="0.95" />
            )}
            {art.kind === "tea" && (
              <g>
                <circle cx="82" cy="140" r="15" fill={accent} opacity="0.95" />
                <circle cx="82" cy="140" r="10" fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="1.5" />
                <path d="M82 125 V155 M67 140 H97 M71 129 L93 151 M93 129 L71 151" stroke="#fff" strokeOpacity="0.5" strokeWidth="1" />
                <circle cx="118" cy="158" r="11" fill={accent} opacity="0.85" />
                <path d="M112 112 q10 -14 22 -6 q-8 12 -22 6z" fill="#5f9a4a" />
              </g>
            )}
            {/* đá viên */}
            <rect x="64" y="66" width="24" height="22" rx="5" fill="#fff" opacity="0.55" transform="rotate(-12 76 77)" />
            <rect x="96" y="72" width="22" height="20" rx="5" fill="#fff" opacity="0.45" transform="rotate(10 107 82)" />
            <rect x="118" y="62" width="20" height="19" rx="5" fill="#fff" opacity="0.5" transform="rotate(-6 128 71)" />
            <rect x="40" y="52" width="120" height="140" fill={`url(#${id("glass")})`} />
          </g>
          {/* ống hút */}
          <rect x="112" y="14" width="9" height="104" rx="4.5" fill={art.kind === "tea" ? "#2f7d4f" : "#2a1c15"} transform="rotate(14 116 66)" />
          <path d="M52 52 L148 52 L136 178 Q135 184 129 184 L71 184 Q65 184 64 178 Z" fill="none" stroke="#2a1c15" strokeOpacity="0.18" strokeWidth="2" />
          <rect x="46" y="46" width="108" height="9" rx="4.5" fill="#fff" stroke="#2a1c15" strokeOpacity="0.16" strokeWidth="2" />
        </g>
      )}

      {art.kind === "hot" && (
        <g>
          {[78, 100, 122].map((x, i) => (
            <path
              key={x}
              d={`M${x} 64 q-8 -12 0 -22 q8 -10 0 -22`}
              fill="none"
              stroke={darken(base, 0.1)}
              strokeOpacity="0.35"
              strokeWidth="4"
              strokeLinecap="round"
              className={animated ? "animate-steam" : undefined}
              style={animated ? { animationDelay: `${i * 0.7}s` } : undefined}
            />
          ))}
          <ellipse cx="100" cy="170" rx="70" ry="14" fill="#fffdf9" stroke="#2a1c15" strokeOpacity="0.14" strokeWidth="2" />
          <path d="M146 96 q30 0 28 24 q-2 22 -32 22" fill="none" stroke="#fffdf9" strokeWidth="11" strokeLinecap="round" />
          <path d="M146 96 q30 0 28 24 q-2 22 -32 22" fill="none" stroke="#2a1c15" strokeOpacity="0.12" strokeWidth="2" />
          <path d="M44 86 L156 86 Q154 150 128 162 L72 162 Q46 150 44 86 Z" fill="#fffdf9" stroke="#2a1c15" strokeOpacity="0.16" strokeWidth="2" />
          <ellipse cx="100" cy="86" rx="56" ry="13" fill={base} />
          <path d="M100 96 c-10 -6 -20 -10 -14 -16 c5 -4 11 0 14 4 c3 -4 9 -8 14 -4 c6 6 -4 10 -14 16z" fill={top} opacity="0.95" />
          <path d="M52 96 Q56 140 76 152" stroke="#2a1c15" strokeOpacity="0.06" strokeWidth="6" fill="none" strokeLinecap="round" />
        </g>
      )}

      {art.kind === "blended" && (
        <g>
          <g clipPath={`url(#${id("cup")})`}>
            <rect x="40" y="52" width="120" height="140" fill={`url(#${id("liquid")})`} />
            {art.accent && (
              <g fill={art.accent} opacity="0.8">
                <circle cx="76" cy="118" r="4" /><circle cx="112" cy="134" r="5" /><circle cx="92" cy="160" r="4" /><circle cx="124" cy="96" r="3.5" /><circle cx="84" cy="88" r="3" />
              </g>
            )}
            <rect x="40" y="52" width="120" height="140" fill={`url(#${id("glass")})`} />
          </g>
          <path d="M46 56 Q46 30 72 32 Q78 12 100 16 Q122 12 128 32 Q154 30 154 56 Z" fill={top} stroke="#2a1c15" strokeOpacity="0.1" strokeWidth="2" />
          <path d="M70 36 q14 10 30 0 q16 -10 30 2" fill="none" stroke={art.accent ?? darken(base, 0.2)} strokeWidth="4" strokeLinecap="round" opacity="0.8" />
          <rect x="108" y="2" width="9" height="60" rx="4.5" fill="#2a1c15" transform="rotate(12 112 32)" />
          <path d="M52 56 L148 56 L136 178 Q135 184 129 184 L71 184 Q65 184 64 178 Z" fill="none" stroke="#2a1c15" strokeOpacity="0.18" strokeWidth="2" />
        </g>
      )}

      {art.kind === "cake" && (
        <g>
          <ellipse cx="100" cy="168" rx="74" ry="14" fill="#fffdf9" stroke="#2a1c15" strokeOpacity="0.12" strokeWidth="2" />
          <path d="M40 92 L160 72 L160 156 L40 164 Z" fill={base} />
          <path d="M40 112 L160 98 L160 108 L40 122 Z" fill={top} opacity="0.9" />
          <path d="M40 138 L160 128 L160 138 L40 148 Z" fill={top} opacity="0.9" />
          <path d="M40 92 L160 72 L160 80 L40 100 Z" fill={darken(top, 0.1)} />
          <path d="M40 92 L104 60 L160 72 Z" fill={lighten(base, 0.08)} />
          <path d="M60 82 l4 -2 M84 72 l4 -1 M110 70 l3 1 M132 72 l4 -1 M74 78 l3 0" stroke={top} strokeWidth="3" strokeLinecap="round" />
          <path d="M40 92 L160 72 L160 156 L40 164 Z" fill="none" stroke="#2a1c15" strokeOpacity="0.12" strokeWidth="2" />
        </g>
      )}

      {art.kind === "croissant" && (
        <g transform="translate(100 112)">
          <ellipse cx="0" cy="58" rx="66" ry="10" fill="#2a1c15" opacity="0.08" />
          {[
            [-58, 18, 26, 16, -40],
            [58, 18, 26, 16, 40],
            [-34, -4, 30, 24, -22],
            [34, -4, 30, 24, 22],
            [0, -14, 34, 30, 0],
          ].map(([x, y, rx, ry, rot], i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${rot})`}>
              <ellipse rx={rx} ry={ry} fill={i === 4 ? lighten(base, 0.06) : base} stroke={darken(base, 0.25)} strokeOpacity="0.35" strokeWidth="2" />
              <path d={`M${-rx * 0.5} ${-ry * 0.5} Q0 ${-ry * 0.9} ${rx * 0.5} ${-ry * 0.5}`} stroke="#fff" strokeOpacity="0.35" strokeWidth="3" fill="none" strokeLinecap="round" />
            </g>
          ))}
        </g>
      )}

      {art.kind === "cookie" && (
        <g>
          <circle cx="100" cy="112" r="60" fill={base} stroke={darken(base, 0.22)} strokeOpacity="0.4" strokeWidth="2" />
          <circle cx="100" cy="112" r="48" fill={lighten(base, 0.07)} opacity="0.6" />
          {[[80, 90, 8], [118, 96, 7], [96, 124, 9], [128, 130, 6], [72, 132, 6], [104, 82, 5]].map(([x, y, r], i) => (
            <rect key={i} x={x - r} y={y - r * 0.8} width={r * 2} height={r * 1.6} rx={r * 0.4} fill={accent} transform={`rotate(${i * 23} ${x} ${y})`} />
          ))}
        </g>
      )}

      {art.kind === "loaf" && (
        <g>
          <ellipse cx="100" cy="168" rx="74" ry="12" fill="#fffdf9" stroke="#2a1c15" strokeOpacity="0.12" strokeWidth="2" />
          <path d="M40 160 L40 96 Q40 62 100 60 Q160 62 160 96 L160 160 Z" fill={darken(base, 0.08)} />
          <path d="M50 158 L50 100 Q52 74 100 72 Q148 74 150 100 L150 158 Z" fill={lighten(base, 0.42)} />
          {[[72, 110], [116, 104], [92, 136], [128, 140], [68, 146]].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx="7" ry="4" fill={lighten(base, 0.2)} transform={`rotate(${i * 30} ${x} ${y})`} />
          ))}
          <path d="M60 68 Q100 50 140 68" stroke="#3b2418" strokeOpacity="0.25" strokeWidth="5" fill="none" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

// ---- tiện ích màu nhỏ ----
function hex(c: string): [number, number, number] {
  const h = c.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((x) => x + x).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function toHex([r, g, b]: number[]) {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
}
export function mix(a: string, b: string, t: number) {
  const x = hex(a);
  const y = hex(b);
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
}
function lighten(c: string, t: number) {
  return mix(c, "#ffffff", t);
}
function darken(c: string, t: number) {
  return mix(c, "#000000", t);
}
