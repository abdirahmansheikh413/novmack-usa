import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Abdirahman USA",
    short_name: "Abdirahman",
    description: "Fleet, repair, maintenance and invoice management for commercial trucking.",
    id: "/",
    // Drivers land on their truck (saved for offline use); office users are sent on to the dashboard.
    start_url: "/driver",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    categories: ["business", "productivity"],
    shortcuts: [
      { name: "Report a problem", short_name: "Report", url: "/driver/report", icons: [{ src: "/icons/192.png", sizes: "192x192" }] },
      { name: "Send a receipt", short_name: "Receipt", url: "/driver/receipt", icons: [{ src: "/icons/192.png", sizes: "192x192" }] },
    ],
    background_color: "#0a1430",
    theme_color: "#0a1430",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
