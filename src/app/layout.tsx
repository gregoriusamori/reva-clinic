import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "REVA CLINIC - Smart Clinic Management System", template: "%s | REVA CLINIC" },
  description:
    "Sistem manajemen klinik terintegrasi: registrasi pasien, antrean digital, booking, dokter, poli, jadwal, kunjungan, notifikasi, dashboard, statistik & laporan.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body className={`${geist.variable} font-sans`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
