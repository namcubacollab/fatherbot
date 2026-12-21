import Link from "next/link";
import { ArrowRight, BarChart3, ChefHat, Package, Tablet } from "lucide-react";
import { DrinkArt } from "@/components/DrinkArt";
import { PRODUCTS } from "@/lib/seed";

const supa = !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

const CARDS = [
  { href: "/kiosk", icon: Tablet, who: "Cho khách", title: "Gọi món trên iPad", text: "Chọn size, độ ngọt, topping. Món hết nguyên liệu tự khoá. Nhận số thứ tự ngay.", tone: "bg-caramel text-white" },
  { href: "/orders", icon: ChefHat, who: "Cho pha chế", title: "Quầy pha chế", text: "Đơn mới hiện tức thì kèm chuông, đếm giờ chờ, đọc số gọi khách bằng loa.", tone: "bg-espresso text-cream" },
  { href: "/inventory", icon: Package, who: "Cho chủ quán", title: "Kho tự trừ", text: "Trừ kho theo công thức từng ly, dự báo đủ dùng bao nhiêu ngày, lập danh sách nhập hàng.", tone: "bg-leaf text-white" },
  { href: "/reports", icon: BarChart3, who: "Cho chủ quán", title: "So sánh hai kỳ", text: "Hôm nay với hôm qua, tuần này với tuần trước: thấy ngay món nào kéo doanh thu.", tone: "bg-sky text-white" },
];

export default function Home() {
  const art = ["p_muoi", "p_dao", "p_matchafrappe", "p_latte", "p_croissant", "p_tiramisu"].map((id) => PRODUCTS.find((p) => p.id === id)!);
  return (
    <main className="paper-grain min-h-dvh overflow-hidden">
      <div className="mx-auto max-w-6xl px-6 pb-16 pt-10 md:pt-16">
        <nav className="flex items-center justify-between">
          <span className="font-display text-2xl font-semibold">Mộc Café</span>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${supa ? "bg-leaf-soft text-leaf" : "bg-honey-soft text-honey"}`}>
            {supa ? "Đã kết nối Supabase" : "Bản demo · dữ liệu lưu trên trình duyệt"}
          </span>
        </nav>

        <section className="mt-12 grid items-center gap-10 md:grid-cols-[1.1fr_1fr]">
          <div>
            <h1 className="animate-rise font-display text-5xl font-semibold leading-[1.02] tracking-tight md:text-7xl">
              Khách tự gọi món.
              <br />
              <span className="text-caramel">Quán chạy êm.</span>
            </h1>
            <p className="mt-6 max-w-lg animate-rise text-lg text-mocha [animation-delay:100ms]">
              Một hệ thống cho cả quán: iPad gọi món cho khách, màn hình pha chế thời gian thực, kho nguyên liệu tự trừ theo công thức và báo cáo so sánh hai kỳ.
            </p>
            <div className="mt-8 flex animate-rise flex-wrap gap-3 [animation-delay:200ms]">
              <Link href="/kiosk" className="press inline-flex h-14 items-center gap-2 rounded-full bg-caramel px-7 font-semibold text-white shadow-lift hover:bg-caramel-deep">
                <Tablet className="size-5" /> Mở màn gọi món
              </Link>
              <Link href="/orders" className="press inline-flex h-14 items-center gap-2 rounded-full bg-espresso px-7 font-semibold text-cream hover:bg-roast">
                Vào khu nhân viên <ArrowRight className="size-5" />
              </Link>
            </div>
          </div>
          <div className="relative mx-auto aspect-square w-full max-w-[460px]">
            <div className="absolute inset-[8%] rounded-full bg-caramel-soft/70" />
            {art.map((p, i) => {
              const pos = [
                "left-[28%] top-[18%] w-[46%] z-10",
                "left-[0%] top-[4%] w-[36%]",
                "right-[0%] top-[0%] w-[38%]",
                "left-[2%] bottom-[4%] w-[34%]",
                "right-[4%] bottom-[8%] w-[30%]",
                "left-[38%] bottom-[0%] w-[26%]",
              ][i];
              return (
                <div key={p.id} className={`absolute animate-float ${pos}`} style={{ animationDelay: `${i * -1.1}s` }}>
                  <DrinkArt art={p.art} animated backdrop={false} />
                </div>
              );
            })}
          </div>
        </section>

        <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CARDS.map((c, i) => (
            <Link
              key={c.href}
              href={c.href}
              className="press group flex animate-rise flex-col rounded-[28px] border border-line bg-paper p-6 shadow-card transition hover:-translate-y-1 hover:shadow-lift"
              style={{ animationDelay: `${300 + i * 80}ms` }}
            >
              <span className={`grid size-12 place-items-center rounded-2xl ${c.tone}`}>
                <c.icon className="size-6" />
              </span>
              <span className="mt-5 text-xs font-semibold uppercase tracking-wider text-latte">{c.who}</span>
              <span className="mt-1 text-xl font-bold">{c.title}</span>
              <span className="mt-2 text-sm text-mocha">{c.text}</span>
              <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-caramel-deep">
                Mở <ArrowRight className="size-4 transition group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </section>

        <section className="mt-16 rounded-[32px] bg-espresso p-8 text-cream md:p-10">
          <h2 className="font-display text-3xl font-semibold">Một đơn đi qua quán như thế nào</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-4">
            {[
              ["Khách chọn trên iPad", "Giá tính lại trên máy chủ, không sửa được."],
              ["Quầy nhận đơn ngay", "Chuông báo, đếm giờ, gọi số bằng loa."],
              ["Kho tự trừ", "Theo công thức từng size, hoàn lại nếu huỷ."],
              ["Báo cáo tự cập nhật", "So với hôm qua cùng giờ để biết đang nhanh hay chậm."],
            ].map(([t, d], i) => (
              <li key={t}>
                <span className="font-display text-5xl font-semibold text-caramel">{i + 1}</span>
                <p className="mt-2 font-semibold">{t}</p>
                <p className="mt-1 text-sm text-cream/65">{d}</p>
              </li>
            ))}
          </ol>
          {!supa && (
            <p className="mt-8 rounded-2xl bg-cream/10 px-5 py-4 text-sm text-cream/80">
              Mẹo thử nhanh: mở <b className="text-cream">/kiosk</b> và <b className="text-cream">/orders</b> ở hai tab cạnh nhau. Đặt món ở tab này, đơn hiện ở tab kia, tồn kho trừ ngay.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
