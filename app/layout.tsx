import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

// 1. CHAT WIDGET BİLEŞENİNİ İÇE AKTARIYORUZ
import ChatWidget from "@/components/ChatWidget";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Naar Halı",
  description: "Naar Halı E-Ticaret ve Yapay Zeka Destek Sistemi",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="tr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* Sitenin Ana İçeriği */}
        {children}

        {/* 2. CHAT BALONUNU SİTENİN SAĞ ALTINA SABİTLİYORUZ */}
        <ChatWidget />
      </body>
    </html>
  );
}