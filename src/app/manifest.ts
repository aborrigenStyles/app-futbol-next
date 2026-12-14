import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Liga · App del equipo",
    short_name: "Liga",
    description: "Calendario, asistencia, cartas de jugador, torneos y mercado.",
    start_url: "/",
    display: "standalone",
    background_color: "#07120c",
    theme_color: "#07120c",
    lang: "es",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
