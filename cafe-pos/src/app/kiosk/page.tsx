import type { Metadata } from "next";
import { Kiosk } from "@/components/kiosk/Kiosk";
import { StoreProvider } from "@/components/StoreProvider";
import { ToastProvider } from "@/components/ui";

export const metadata: Metadata = { title: "Gọi món" };

export default async function KioskPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return (
    <StoreProvider scope="menu">
      <ToastProvider>
        <Kiosk counter={sp.source === "counter"} />
      </ToastProvider>
    </StoreProvider>
  );
}
