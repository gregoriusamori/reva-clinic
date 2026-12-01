import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const CLINIC_TZ = "Asia/Jakarta";

/** Tanggal (YYYY-MM-DD) di zona waktu klinik, opsional digeser n hari. */
export function todayISO(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: CLINIC_TZ }).format(d);
}

/** Hari dalam minggu (0 = Minggu) dari string tanggal YYYY-MM-DD. */
export function dayOfWeek(date: string): number {
  return new Date(`${date}T12:00:00Z`).getUTCDay();
}

function toDate(v: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00+07:00`) : new Date(v);
}

export function formatDate(
  v?: string | null,
  opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "numeric" },
): string {
  if (!v) return "-";
  return new Intl.DateTimeFormat("id-ID", { timeZone: CLINIC_TZ, ...opts }).format(toDate(v));
}

export function formatDateTime(v?: string | null): string {
  return formatDate(v, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function formatClock(v?: string | null): string {
  return formatDate(v, { hour: "2-digit", minute: "2-digit" });
}

/** "08:00:00" -> "08:00" */
export function formatTime(v?: string | null): string {
  return v ? v.slice(0, 5) : "-";
}

export function calcAge(birth?: string | null): string {
  if (!birth) return "-";
  const b = new Date(birth);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return `${age} th`;
}

/** Ubah string kosong menjadi null sebelum disimpan ke database. */
export function emptyToNull<T extends Record<string, unknown>>(obj: T): { [K in keyof T]: T[K] | null } {
  const out = {} as { [K in keyof T]: T[K] | null };
  for (const key of Object.keys(obj) as (keyof T)[]) {
    const v = obj[key];
    out[key] = typeof v === "string" && v.trim() === "" ? null : v;
  }
  return out;
}

export function getErrorMessage(e: unknown): string {
  if (!e) return "Terjadi kesalahan";
  if (typeof e === "string") return e;
  if (typeof e === "object" && "message" in e && typeof (e as { message: unknown }).message === "string") {
    return (e as { message: string }).message;
  }
  return "Terjadi kesalahan";
}

/** Ambil `data` dari respons Supabase atau lempar error. */
export function unwrap<T>(res: { data: unknown; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data as T;
}

export function downloadCSV(filename: string, rows: Record<string, unknown>[]) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escape = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => escape(r[h])).join(","))].join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Hilangkan karakter yang mengganggu filter PostgREST `or()`. */
export function sanitizeSearch(term: string): string {
  return term.replace(/[,()%*\\]/g, " ").trim();
}
