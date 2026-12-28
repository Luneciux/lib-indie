import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const body = Figtree({ subsets: ["latin"], variable: "--body" });

export const metadata: Metadata = {
  title: "Minha estante",
  description: "Sua biblioteca de casa no celular: o que você tem e com quem está cada livro.",
  appleWebApp: { capable: true, title: "Estante", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#fcfcfb", viewportFit: "cover" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={body.variable}>
      <body>{children}</body>
    </html>
  );
}
