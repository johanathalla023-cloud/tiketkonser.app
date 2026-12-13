import type { Metadata } from "next";
import { Header } from "@/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: "Konserku — Temukan momen musikmu",
  description:
    "Jelajahi konser terbaik, pesan tiket dengan aman, dan nikmati momen musik yang tak terlupakan.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>
        <Header />
        {children}
      </body>
    </html>
  );
}
