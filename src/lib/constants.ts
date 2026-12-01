import {
  Bell,
  Building2,
  CalendarCheck,
  ClipboardList,
  Clock,
  FileText,
  History,
  LayoutDashboard,
  Stethoscope,
  Ticket,
  TrendingUp,
  User,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { BookingStatus, QueueStatus, Role, VisitStatus } from "@/types";

export const APP_NAME = "REVA CLINIC";
export const APP_TAGLINE = "Smart Clinic Management System";

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Administrator",
  receptionist: "Resepsionis",
  doctor: "Dokter",
  patient: "Pasien",
};

export const STAFF_ROLES: Role[] = ["admin", "receptionist", "doctor"];
export const ALL_ROLES: Role[] = ["admin", "receptionist", "doctor", "patient"];

export const DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

type StatusMeta = { label: string; className: string };

export const QUEUE_STATUS: Record<QueueStatus, StatusMeta> = {
  waiting: { label: "Menunggu", className: "bg-amber-100 text-amber-800 border-amber-200" },
  called: { label: "Dipanggil", className: "bg-blue-100 text-blue-800 border-blue-200" },
  in_progress: { label: "Dilayani", className: "bg-violet-100 text-violet-800 border-violet-200" },
  done: { label: "Selesai", className: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  skipped: { label: "Dilewati", className: "bg-orange-100 text-orange-800 border-orange-200" },
  cancelled: { label: "Batal", className: "bg-slate-100 text-slate-700 border-slate-200" },
};

export const BOOKING_STATUS: Record<BookingStatus, StatusMeta> = {
  pending: { label: "Menunggu Konfirmasi", className: "bg-amber-100 text-amber-800 border-amber-200" },
  confirmed: { label: "Dikonfirmasi", className: "bg-blue-100 text-blue-800 border-blue-200" },
  checked_in: { label: "Check-in", className: "bg-violet-100 text-violet-800 border-violet-200" },
  completed: { label: "Selesai", className: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  cancelled: { label: "Dibatalkan", className: "bg-slate-100 text-slate-700 border-slate-200" },
};

export const VISIT_STATUS: Record<VisitStatus, StatusMeta> = {
  ongoing: { label: "Berlangsung", className: "bg-blue-100 text-blue-800 border-blue-200" },
  completed: { label: "Selesai", className: "bg-emerald-100 text-emerald-800 border-emerald-200" },
};

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: Role[];
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ALL_ROLES },
  { href: "/dashboard/queues", label: "Antrean", icon: Ticket, roles: ALL_ROLES },
  { href: "/dashboard/bookings", label: "Booking", icon: CalendarCheck, roles: ALL_ROLES },
  { href: "/dashboard/patients", label: "Pasien", icon: Users, roles: STAFF_ROLES },
  { href: "/dashboard/visits", label: "Kunjungan", icon: ClipboardList, roles: ALL_ROLES },
  { href: "/dashboard/doctors", label: "Dokter", icon: Stethoscope, roles: ALL_ROLES },
  { href: "/dashboard/polis", label: "Poli", icon: Building2, roles: ["admin", "receptionist"] },
  { href: "/dashboard/schedules", label: "Jadwal Praktik", icon: Clock, roles: ALL_ROLES },
  { href: "/dashboard/notifications", label: "Notifikasi", icon: Bell, roles: ALL_ROLES },
  { href: "/dashboard/statistics", label: "Statistik", icon: TrendingUp, roles: ["admin", "receptionist"] },
  { href: "/dashboard/reports", label: "Laporan", icon: FileText, roles: ["admin"] },
  { href: "/dashboard/users", label: "Pengguna", icon: UserCog, roles: ["admin"] },
  { href: "/dashboard/activity-logs", label: "Activity Log", icon: History, roles: ["admin"] },
  { href: "/dashboard/profile", label: "Profil Saya", icon: User, roles: ALL_ROLES },
];
