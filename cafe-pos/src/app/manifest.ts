import type { MetadataRoute } from "next";

// Cho phép "Thêm vào Màn hình chính" trên iPad: mở thẳng màn gọi món, toàn màn hình.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mộc Café · Gọi món",
    short_name: "Mộc Café",
    start_url: "/kiosk",
    display: "fullscreen",
    orientation: "any",
    background_color: "#f6f0e6",
    theme_color: "#f6f0e6",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
