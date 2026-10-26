import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Avlu — Sizi dinliyoruz",
  description: "Yaşadığınız bir sorunu isminizi paylaşmadan Avlu ekibine iletin, durumunu takip edin.",
  referrer: "no-referrer",
  icons: {
    icon: "/avlu-icon.svg",
    shortcut: "/avlu-icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
