"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, ChefHat, Coffee, LogOut, Package, Settings, Tablet, UtensilsCrossed } from "lucide-react";
import { StoreProvider, useStore } from "@/components/StoreProvider";
import { Button, ToastProvider, cn, inputCls } from "@/components/ui";
import { getStore } from "@/lib/store";
import { stockLevel } from "@/lib/domain";

export function StaffShell({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate>
      <StoreProvider scope="staff">
        <ToastProvider>
          <div className="flex min-h-dvh">
            <Sidebar />
            <main className="min-w-0 flex-1 pb-20 md:pb-0">{children}</main>
          </div>
        </ToastProvider>
      </StoreProvider>
    </AuthGate>
  );
}

function AuthGate({ children }: { children: React.ReactNode }) {
  const store = useMemo(() => getStore(), []);
  const [state, setState] = useState<"checking" | "in" | "out">("checking");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    store.getUserEmail().then((e) => setState(e ? "in" : "out"));
  }, [store]);

  if (state === "in") return <>{children}</>;
  if (state === "checking") return <div className="grid min-h-dvh place-items-center text-mocha">Đang kiểm tra đăng nhập…</div>;

  return (
    <div className="paper-grain grid min-h-dvh place-items-center bg-cream p-6">
      <form
        className="w-full max-w-sm rounded-[28px] bg-paper p-8 shadow-lift"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr(null);
          try {
            await store.signIn(email.trim(), pw);
            setState("in");
          } catch (e2) {
            setErr(e2 instanceof Error ? e2.message : "Đăng nhập thất bại");
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="mb-6 grid size-12 place-items-center rounded-2xl bg-espresso text-cream">
          <Coffee className="size-6" />
        </div>
        <h1 className="font-display text-3xl font-semibold">Khu vực nhân viên</h1>
        <p className="mt-1 text-mocha">Đăng nhập bằng tài khoản quán tạo trong Supabase.</p>
        <div className="mt-6 space-y-3">
          <input className={inputCls} type="email" autoComplete="username" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className={inputCls} type="password" autoComplete="current-password" placeholder="Mật khẩu" value={pw} onChange={(e) => setPw(e.target.value)} required />
        </div>
        {err && <p role="alert" className="mt-3 text-sm font-medium text-berry">{err}</p>}
        <Button type="submit" size="lg" className="mt-6 w-full" disabled={busy}>
          {busy ? "Đang đăng nhập…" : "Đăng nhập"}
        </Button>
        <Link href="/kiosk" className="mt-4 block text-center text-sm text-mocha hover:text-espresso">
          Mở màn gọi món cho khách →
        </Link>
      </form>
    </div>
  );
}

const NAV = [
  { href: "/orders", label: "Quầy pha chế", short: "Quầy", icon: ChefHat },
  { href: "/inventory", label: "Kho nguyên liệu", short: "Kho", icon: Package },
  { href: "/menu", label: "Thực đơn", short: "Thực đơn", icon: UtensilsCrossed },
  { href: "/reports", label: "Báo cáo so sánh", short: "Báo cáo", icon: BarChart3 },
  { href: "/settings", label: "Cài đặt & iPad", short: "Cài đặt", icon: Settings },
];

function Sidebar() {
  const path = usePathname();
  const { data, store } = useStore();
  const waiting = data.orders.filter((o) => o.status === "new").length;
  const low = data.ingredients.filter((i) => stockLevel(i) !== "ok").length;
  const badge = (href: string) => (href === "/orders" ? waiting : href === "/inventory" ? low : 0);

  return (
    <>
      <aside className="sticky top-0 hidden h-dvh w-[76px] shrink-0 flex-col border-r border-line bg-paper py-5 md:flex xl:w-[240px]">
        <Link href="/" className="mb-6 flex items-center gap-3 px-4 xl:px-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-espresso text-cream">
            <Coffee className="size-5" />
          </span>
          <span className="hidden leading-tight xl:block">
            <span className="block font-display text-xl font-semibold">Mộc Café</span>
            <span className="block text-xs text-mocha">{store.mode === "demo" ? "Bản demo · lưu trên máy" : "Đã kết nối Supabase"}</span>
          </span>
        </Link>
        <nav className="flex flex-1 flex-col gap-1 px-3">
          {NAV.map((n) => {
            const on = path.startsWith(n.href);
            const b = badge(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={on ? "page" : undefined}
                title={n.label}
                className={cn(
                  "press relative flex h-12 items-center gap-3 rounded-2xl px-3.5 font-semibold",
                  on ? "bg-espresso text-cream" : "text-roast hover:bg-foam",
                )}
              >
                <n.icon className="size-5 shrink-0" />
                <span className="hidden xl:block">{n.label}</span>
                {b > 0 && (
                  <span className={cn("ml-auto grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-xs font-bold tabular max-xl:absolute max-xl:-right-1 max-xl:-top-1", n.href === "/orders" ? "bg-caramel text-white" : "bg-honey-soft text-honey")}>
                    {b}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="space-y-1 px-3">
          <Link href="/kiosk?source=counter" title="Tạo đơn tại quầy" className="press flex h-12 items-center gap-3 rounded-2xl bg-caramel px-3.5 font-semibold text-white hover:bg-caramel-deep">
            <Tablet className="size-5 shrink-0" />
            <span className="hidden xl:block">Tạo đơn tại quầy</span>
          </Link>
          {store.mode === "supabase" && (
            <button
              onClick={async () => {
                await store.signOut();
                location.reload();
              }}
              title="Đăng xuất"
              className="press flex h-12 w-full items-center gap-3 rounded-2xl px-3.5 font-semibold text-mocha hover:bg-foam"
            >
              <LogOut className="size-5 shrink-0" />
              <span className="hidden xl:block">Đăng xuất</span>
            </button>
          )}
        </div>
      </aside>

      {/* Thanh điều hướng dưới cho điện thoại */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {NAV.map((n) => {
          const on = path.startsWith(n.href);
          const b = badge(n.href);
          return (
            <Link key={n.href} href={n.href} className={cn("relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold", on ? "text-caramel-deep" : "text-mocha")}>
              <n.icon className="size-5" />
              {n.short}
              {b > 0 && <span className="absolute right-[22%] top-1 grid h-4 min-w-4 place-items-center rounded-full bg-caramel px-1 text-[10px] text-white">{b}</span>}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

export function PageHeader({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 px-5 pb-5 pt-6 md:px-8 md:pt-8">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">{title}</h1>
        {sub && <div className="mt-1 text-mocha">{sub}</div>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}
