import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ELXIE",
    short_name: "ELXIE",
    description: "ELXIE Robot Controller",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F7F3EA",
    theme_color: "#F7F3EA",
    orientation: "any",
    icons: [
      {
        src: "/brand/elxie-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/brand/elxie-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      { src: "/brand/elxie-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
