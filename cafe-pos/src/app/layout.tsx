import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Fraunces } from "next/font/google";
import "./globals.css";

const body = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

const serif = Fraunces({
  subsets: ["latin", "vietnamese"],
  variable: "--font-serif",
  display: "swap",
  axes: ["SOFT", "opsz"],
});

export const metadata: Metadata = {
  title: { default: "Mộc Café · Quản lý đơn hàng", template: "%s · Mộc Café" },
  description: "Gọi món trên iPad, quầy pha chế thời gian thực, tồn kho tự trừ theo công thức và báo cáo so sánh hai kỳ.",
  appleWebApp: { capable: true, title: "Mộc Café", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#f6f0e6",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${body.variable} ${serif.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
