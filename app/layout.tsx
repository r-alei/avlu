import type { Metadata } from "next";
import "./globals.css";
import "./sky.css";
import "./feedback.css";
import "./status.css";
import "./inbox.css";
import "./home.css";
import "./console.css";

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
