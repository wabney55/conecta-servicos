import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Conecta Serviços",
    short_name: "Conecta",
    description: "Encontre profissionais autônomos e gerencie seu negócio.",
    start_url: "/painel",
    scope: "/",
    display: "standalone",
    background_color: "#f4f6f2",
    theme_color: "#064e3b",
    icons: [{ src: "/icon.svg", sizes: "192x192 512x512", type: "image/svg+xml", purpose: "maskable" }],
  };
}
