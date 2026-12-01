import Link from "next/link";
import {
  Activity,
  TrendingUp,
  Bell,
  Building2,
  CalendarCheck,
  ClipboardList,
  Clock,
  FileText,
  HeartPulse,
  History,
  Plug,
  ShieldCheck,
  Stethoscope,
  Ticket,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const FEATURES = [
  { icon: UserPlus, title: "Registrasi Pasien", desc: "Pendaftaran mandiri & nomor rekam medis otomatis." },
  { icon: Ticket, title: "Antrean Digital", desc: "Nomor antrean per poli, update real-time." },
  { icon: CalendarCheck, title: "Booking Kunjungan", desc: "Reservasi online sesuai jadwal & kuota dokter." },
  { icon: Stethoscope, title: "Manajemen Dokter", desc: "Data dokter, spesialisasi & STR." },
  { icon: Building2, title: "Manajemen Poli", desc: "Kelola poli/layanan klinik." },
  { icon: Clock, title: "Jadwal Praktik", desc: "Jadwal mingguan & kuota pasien." },
  { icon: ClipboardList, title: "Kunjungan Pasien", desc: "Anamnesa, diagnosa, tindakan & resep." },
  { icon: Bell, title: "Notifikasi", desc: "Pemberitahuan antrean & booking otomatis." },
  { icon: Activity, title: "Dashboard Klinik", desc: "Ringkasan operasional hari ini." },
  { icon: TrendingUp, title: "Statistik", desc: "Grafik kunjungan & distribusi poli." },
  { icon: FileText, title: "Laporan", desc: "Laporan kunjungan, export CSV & cetak." },
  { icon: Plug, title: "REST API", desc: "Integrasi sistem lain via /api/v1." },
  { icon: ShieldCheck, title: "Multi-role & Auth", desc: "Admin, resepsionis, dokter & pasien." },
  { icon: History, title: "Activity Log", desc: "Audit trail setiap perubahan data." },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50 to-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2">
          <span className="flex size-10 items-center justify-center rounded-lg bg-primary">
            <HeartPulse className="size-6 text-white" />
          </span>
          <div>
            <p className="font-bold tracking-wide">REVA CLINIC</p>
            <p className="text-xs text-muted-foreground">Smart Clinic Management System</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" asChild>
            <Link href="/display">Layar Antrean</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/login">Masuk</Link>
          </Button>
          <Button asChild className="hidden sm:inline-flex">
            <Link href="/register">Daftar Pasien</Link>
          </Button>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-6 py-16 text-center md:py-24">
        <span className="rounded-full bg-teal-100 px-3 py-1 text-xs font-medium text-teal-800">
          Smart Clinic Management System
        </span>
        <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-bold tracking-tight md:text-5xl">
          Kelola klinik lebih <span className="text-primary">cepat, rapi & terintegrasi</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-muted-foreground">
          Dari registrasi pasien, antrean digital real-time, booking kunjungan, hingga rekam pemeriksaan, statistik dan
          laporan, semua dalam satu sistem.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button size="lg" asChild>
            <Link href="/register">Daftar sebagai Pasien</Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/login">Masuk ke Dashboard</Link>
          </Button>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <h2 className="mb-8 text-center text-2xl font-bold">Fitur Lengkap</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-xl border bg-white p-5 shadow-sm">
              <f.icon className="size-8 text-primary" />
              <h3 className="mt-3 font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t py-6 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} REVA CLINIC · Smart Clinic Management System
      </footer>
    </div>
  );
}
