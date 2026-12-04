import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: { default: "Ingénova Doc", template: "%s · Ingénova Doc" },
  description: "Assistant documentaire interne pour un bureau d'études structure fictif. Projet portfolio.",
  applicationName: "Ingénova Doc",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#0E7C66",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${sans.variable} ${mono.variable} h-full`}>
      <body className="min-h-full antialiased">
        <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-2">
          Aller au contenu
        </a>
        {children}
        <div className="demo-ribbon">
          <b>PROJET DÉMO</b>
          <span className="full">BUREAU D’ÉTUDES FICTIF · ASSISTANT RAG CONÇU PAR WAYNO</span>
          <span className="short">CLIENT FICTIF · PAR WAYNO</span>
        </div>
      </body>
    </html>
  );
}
