import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NovMack USA",
    short_name: "NovMack",
    description: "Fleet, repair, maintenance and invoice management for commercial trucking.",
    start_url: "/overview",
    scope: "/",
    display: "standalone",
    background_color: "#0a1430",
    theme_color: "#0a1430",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
