import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"] });
const spaceGrotesk = Space_Grotesk({ variable: "--font-space-grotesk", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "GLOBUS — interaktívny 3D glóbus",
  description:
    "Interaktívny 3D glóbus Zeme: satelitná mapa, nočné svetlá, reliéf, vrstevnice a hranice štátov. Postavené na Next.js a React Three Fiber.",
  openGraph: {
    title: "GLOBUS — interaktívny 3D glóbus",
    description:
      "Satelitná mapa, nočné svetlá, reliéf, vrstevnice a hranice štátov na interaktívnom 3D glóbuse.",
    locale: "sk_SK",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#03050c",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="sk" className={`${inter.variable} ${spaceGrotesk.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
