import type { Metadata, Viewport } from "next";
import { AuthProvider } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "Liga · App del equipo",
  description: "Calendario, asistencia, cartas de jugador, torneos y mercado de la liga.",
  appleWebApp: { capable: true, title: "Liga", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#07120c",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
