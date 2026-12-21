"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Minus, Plus, X } from "lucide-react";

export function cn(...xs: (string | false | null | undefined)[]) {
  return xs.filter(Boolean).join(" ");
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "dark" | "ghost" | "outline" | "danger" | "soft";
  size?: "sm" | "md" | "lg" | "xl";
};

export function Button({ variant = "primary", size = "md", className, ...rest }: BtnProps) {
  return (
    <button
      {...rest}
      className={cn(
        "press inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed",
        size === "sm" && "h-9 px-3.5 text-sm",
        size === "md" && "h-11 px-5 text-[15px]",
        size === "lg" && "h-14 px-7 text-base",
        size === "xl" && "h-16 px-8 text-lg",
        variant === "primary" && "bg-caramel text-white shadow-[0_10px_24px_-12px_rgb(200_100_42/0.8)] hover:bg-caramel-deep",
        variant === "dark" && "bg-espresso text-cream hover:bg-roast",
        variant === "ghost" && "text-roast hover:bg-foam",
        variant === "outline" && "border border-line bg-paper text-espresso hover:border-latte",
        variant === "soft" && "bg-foam text-espresso hover:bg-line",
        variant === "danger" && "bg-berry-soft text-berry hover:bg-berry hover:text-white",
        className,
      )}
    />
  );
}

export function Modal({
  open,
  onClose,
  children,
  className,
  label,
  side = "center",
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  label: string;
  side?: "center" | "right";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const t = setTimeout(() => ref.current?.focus(), 30);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open || !mounted) return null;
  return createPortal(
    <div className={cn("fixed inset-0 z-50 flex", side === "center" ? "items-end justify-center sm:items-center p-0 sm:p-6" : "justify-end")}>
      <div className="absolute inset-0 bg-espresso/45 backdrop-blur-[2px] animate-fade" onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={cn(
          "relative z-10 bg-paper shadow-lift outline-none",
          side === "center" ? "w-full max-h-[92dvh] overflow-auto rounded-t-[28px] sm:rounded-[28px] animate-sheet" : "h-full w-full max-w-xl overflow-auto animate-sheet",
          className,
        )}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function CloseButton({ onClick, className, label = "Đóng" }: { onClick: () => void; className?: string; label?: string }) {
  return (
    <button onClick={onClick} aria-label={label} className={cn("press grid size-11 place-items-center rounded-full bg-paper/90 text-roast shadow-card hover:bg-foam", className)}>
      <X className="size-5" />
    </button>
  );
}

export function Stepper({ value, onChange, min = 1, max = 50, size = "md", label }: { value: number; onChange: (n: number) => void; min?: number; max?: number; size?: "md" | "lg"; label: string }) {
  const s = size === "lg" ? "size-14" : "size-10";
  return (
    <div className="inline-flex items-center gap-1 rounded-full bg-foam p-1" role="group" aria-label={label}>
      <button aria-label="Bớt một" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} className={cn("press grid place-items-center rounded-full bg-paper text-espresso shadow-sm disabled:opacity-40", s)}>
        <Minus className="size-5" />
      </button>
      <span className={cn("tabular min-w-10 text-center font-semibold", size === "lg" ? "text-2xl" : "text-lg")} aria-live="polite">
        {value}
      </span>
      <button aria-label="Thêm một" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} className={cn("press grid place-items-center rounded-full bg-espresso text-cream disabled:opacity-40", s)}>
        <Plus className="size-5" />
      </button>
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  size = "md",
}: {
  options: { value: T; label: React.ReactNode; hint?: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  size?: "md" | "lg";
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn(
              "press relative rounded-2xl border-2 px-4 text-left font-semibold",
              size === "lg" ? "min-h-14 min-w-20 py-2 text-base" : "min-h-11 py-1.5 text-sm",
              on ? "border-espresso bg-espresso text-cream" : "border-line bg-paper text-espresso hover:border-latte",
            )}
          >
            <span className="block">{o.label}</span>
            {o.hint && <span className={cn("block text-xs font-medium", on ? "text-cream/75" : "text-mocha")}>{o.hint}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function CheckChip({ checked, onChange, children, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode; hint?: string; disabled?: boolean }) {
  return (
    <button
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "press flex min-h-14 items-center gap-3 rounded-2xl border-2 px-4 py-2 text-left disabled:opacity-40",
        checked ? "border-caramel bg-caramel-soft" : "border-line bg-paper hover:border-latte",
      )}
    >
      <span className={cn("grid size-6 shrink-0 place-items-center rounded-lg border-2", checked ? "border-caramel bg-caramel text-white" : "border-latte")}>
        {checked && <Check className="size-4" strokeWidth={3} />}
      </span>
      <span className="flex-1">
        <span className="block font-semibold">{children}</span>
        {hint && <span className="block text-sm text-mocha">{hint}</span>}
      </span>
    </button>
  );
}

export function Pill({ tone = "neutral", children, className }: { tone?: "neutral" | "good" | "warn" | "bad" | "accent" | "info"; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        tone === "neutral" && "bg-foam text-roast",
        tone === "good" && "bg-leaf-soft text-leaf",
        tone === "warn" && "bg-honey-soft text-honey",
        tone === "bad" && "bg-berry-soft text-berry",
        tone === "accent" && "bg-caramel-soft text-caramel-deep",
        tone === "info" && "bg-sky-soft text-sky-deep",
        className,
      )}
    >
      {children}
    </span>
  );
}

// ---- Toast ----
type ToastT = { id: number; text: string; tone: "good" | "bad" | "info" };
const ToastCtx = createContext<(text: string, tone?: ToastT["tone"]) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastT[]>([]);
  const push = useCallback((text: string, tone: ToastT["tone"] = "good") => {
    const id = Date.now() + Math.random();
    setItems((xs) => [...xs.slice(-2), { id, text, tone }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.id}
            className={cn(
              "animate-rise rounded-full px-5 py-3 text-sm font-semibold shadow-lift",
              t.tone === "good" && "bg-espresso text-cream",
              t.tone === "bad" && "bg-berry text-white",
              t.tone === "info" && "bg-sky-deep text-white",
            )}
          >
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  return useContext(ToastCtx);
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-roast">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-mocha">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-[15px] text-espresso placeholder:text-latte outline-none focus:border-caramel focus:ring-4 focus:ring-caramel/15";
