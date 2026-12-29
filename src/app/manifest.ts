import type { MetadataRoute } from "next";

// Hace la web instalable («Agregar a pantalla de inicio»): se abre sin barra del navegador
// y con el ícono de Xiaomo. Los colores son los de papel y tinta.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Renshi",
    short_name: "Renshi",
    description: "Vocabulario chino en contexto.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F5F1E8",
    theme_color: "#F5F1E8",
    icons: [
      { src: "/mascot/xiaomo/vector/app-icon-light-192.png", sizes: "192x192", type: "image/png" },
      { src: "/mascot/xiaomo/vector/app-icon-light-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
