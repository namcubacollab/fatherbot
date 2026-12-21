"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Database, ExternalLink, RotateCcw, Tablet, UploadCloud } from "lucide-react";
import { PageHeader } from "@/components/staff/StaffShell";
import { useStore } from "@/components/StoreProvider";
import { Button, Pill, useToast } from "@/components/ui";
import { generateHistory } from "@/lib/seed";
import type { SupabaseStore } from "@/lib/store/supabase";

export default function SettingsPage() {
  const { store, refresh } = useStore();
  const toast = useToast();
  const [url, setUrl] = useState("");
  const [qr, setQr] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    const u = `${location.origin}/kiosk`;
    setUrl(u);
    QRCode.toString(u, { type: "svg", margin: 1, color: { dark: "#2a1c15", light: "#fffdf9" } }).then(setQr);
    store.getUserEmail().then(setEmail);
  }, [store]);

  const supa = store.mode === "supabase";
  const host = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/^https?:\/\//, "") ?? "";

  return (
    <div className="paper-grain min-h-dvh pb-12">
      <PageHeader title="Cài đặt & iPad" sub="Kết nối iPad gọi món, nơi lưu dữ liệu và dữ liệu mẫu." />
      <div className="grid gap-5 px-5 md:px-8 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="rounded-[28px] border border-line bg-paper p-6 shadow-card">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Tablet className="size-5" /> Biến iPad thành máy gọi món
          </h2>
          <div className="mt-5 grid gap-6 md:grid-cols-[180px_minmax(0,1fr)]">
            <div>
              <div className="overflow-hidden rounded-2xl border border-line bg-paper p-2" dangerouslySetInnerHTML={{ __html: qr }} aria-label="Mã QR mở màn gọi món" role="img" />
              <p className="mt-2 break-all text-center text-xs text-mocha">{url}</p>
            </div>
            <ol className="space-y-4">
              {[
                ["Mở trang gọi món", "Dùng Camera của iPad quét mã QR bên cạnh (hoặc gõ địa chỉ vào Safari)."],
                ["Ghim ra màn hình chính", "Bấm nút Chia sẻ → “Thêm vào Màn hình chính”. Ứng dụng mở toàn màn hình, không thanh địa chỉ."],
                ["Khoá iPad trong ứng dụng", "Cài đặt → Trợ năng → Truy cập được hướng dẫn: bật lên. Mở ứng dụng, bấm nút nguồn 3 lần để khoá. Khách không thoát ra được."],
                ["Giữ màn hình luôn sáng", "Cài đặt → Màn hình & Độ sáng → Tự động khoá: Không bao giờ. Cắm sạc và dùng giá đỡ."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-espresso text-sm font-bold text-cream">{i + 1}</span>
                  <span>
                    <span className="block font-semibold">{t}</span>
                    <span className="text-sm text-mocha">{d}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <a href="/kiosk" target="_blank" rel="noreferrer">
              <Button variant="dark">
                <ExternalLink className="size-4" /> Mở màn gọi món
              </Button>
            </a>
            <a href="/kiosk?source=counter">
              <Button variant="outline">Tạo đơn tại quầy</Button>
            </a>
          </div>
          {!supa && (
            <p className="mt-5 rounded-2xl bg-honey-soft px-4 py-3 text-sm text-honey">
              Bản demo lưu dữ liệu riêng trên từng trình duyệt. Để iPad và máy quầy thấy chung một đơn, hãy kết nối Supabase (xem README). Trong lúc thử, mở màn gọi món và quầy pha chế ở hai tab cùng trình duyệt: đơn sẽ chạy sang ngay.
            </p>
          )}
        </section>

        <section className="space-y-5">
          <div className="rounded-[28px] border border-line bg-paper p-6 shadow-card">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Database className="size-5" /> Nơi lưu dữ liệu
            </h2>
            <div className="mt-4 flex items-center gap-3">
              {supa ? <Pill tone="good">Supabase</Pill> : <Pill tone="warn">Demo · trình duyệt</Pill>}
              <span className="truncate text-sm text-mocha">{supa ? host : "localStorage"}</span>
            </div>
            {supa && email && <p className="mt-2 text-sm text-mocha">Đăng nhập: {email}</p>}
            <p className="mt-4 text-sm text-mocha">
              {supa
                ? "Đơn, tồn kho và thực đơn đồng bộ thời gian thực giữa mọi thiết bị. Giá và tồn kho được kiểm tra lại trên máy chủ khi khách đặt món."
                : "Thêm NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY vào Vercel để chuyển sang Supabase."}
            </p>
          </div>

          <div className="rounded-[28px] border border-line bg-paper p-6 shadow-card">
            <h2 className="text-xl font-bold">Dữ liệu mẫu</h2>
            {supa ? (
              <>
                <p className="mt-2 text-sm text-mocha">Nạp 63 ngày lịch sử bán hàng giả lập để thử trang Báo cáo. Chỉ nên dùng trên dự án thử nghiệm.</p>
                <Button
                  className="mt-4"
                  variant="outline"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const hist = generateHistory(new Date()).filter((o) => new Date(o.createdAt) < new Date(new Date().setHours(0, 0, 0, 0)));
                      await (store as SupabaseStore).importOrders(hist);
                      toast(`Đã nạp ${hist.length} đơn mẫu`);
                      refresh();
                    } catch (e) {
                      toast(e instanceof Error ? e.message : "Lỗi", "bad");
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <UploadCloud className="size-4" /> {busy ? "Đang nạp…" : "Nạp lịch sử mẫu"}
                </Button>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm text-mocha">Xoá mọi thay đổi và nạp lại thực đơn, kho và 63 ngày bán hàng mẫu.</p>
                <Button
                  className="mt-4"
                  variant={confirmReset ? "danger" : "outline"}
                  onClick={async () => {
                    if (!confirmReset) return setConfirmReset(true);
                    await store.resetDemo?.();
                    setConfirmReset(false);
                    toast("Đã khôi phục dữ liệu mẫu");
                  }}
                >
                  <RotateCcw className="size-4" /> {confirmReset ? "Bấm lần nữa để xoá và nạp lại" : "Khôi phục dữ liệu mẫu"}
                </Button>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
