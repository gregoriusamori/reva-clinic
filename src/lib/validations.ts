import { z } from "zod";

const uuid = z.string().uuid("Pilih data yang valid");
const optionalUuid = z.string().uuid().optional().or(z.literal(""));
const optionalText = z.string().trim().optional();
const phone = z
  .string()
  .trim()
  .regex(/^(\+62|62|0)8\d{7,11}$/, "Nomor HP tidak valid (contoh: 081234567890)");
const time = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Format jam HH:MM");

// ---------------------------------------------------------------- Auth
export const loginSchema = z.object({
  email: z.string().trim().email("Email tidak valid"),
  password: z.string().min(6, "Password minimal 6 karakter"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    full_name: z.string().trim().min(3, "Nama minimal 3 karakter"),
    email: z.string().trim().email("Email tidak valid"),
    nik: z.string().regex(/^\d{16}$/, "NIK harus 16 digit angka"),
    phone,
    gender: z.enum(["male", "female"], { message: "Pilih jenis kelamin" }),
    birth_date: z.string().min(1, "Tanggal lahir wajib diisi"),
    password: z.string().min(8, "Password minimal 8 karakter"),
    confirm_password: z.string(),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: "Konfirmasi password tidak sama",
    path: ["confirm_password"],
  });
export type RegisterInput = z.infer<typeof registerSchema>;

export const passwordSchema = z
  .object({
    password: z.string().min(8, "Password minimal 8 karakter"),
    confirm_password: z.string(),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: "Konfirmasi password tidak sama",
    path: ["confirm_password"],
  });
export type PasswordInput = z.infer<typeof passwordSchema>;

export const profileSchema = z.object({
  full_name: z.string().trim().min(3, "Nama minimal 3 karakter"),
  phone: phone.optional().or(z.literal("")),
});
export type ProfileInput = z.infer<typeof profileSchema>;

// ---------------------------------------------------------------- Master data
export const poliSchema = z.object({
  code: z.string().trim().regex(/^[A-Z]{1,3}$/, "Kode 1-3 huruf kapital (contoh: A)"),
  name: z.string().trim().min(3, "Nama poli minimal 3 karakter"),
  description: optionalText,
  is_active: z.boolean(),
});
export type PoliInput = z.infer<typeof poliSchema>;

export const doctorSchema = z.object({
  full_name: z.string().trim().min(3, "Nama dokter minimal 3 karakter"),
  poli_id: uuid,
  specialization: optionalText,
  license_number: optionalText,
  phone: phone.optional().or(z.literal("")),
  profile_id: optionalUuid,
  is_active: z.boolean(),
});
export type DoctorInput = z.infer<typeof doctorSchema>;

export const scheduleSchema = z
  .object({
    doctor_id: uuid,
    day_of_week: z.number().int().min(0).max(6),
    start_time: time,
    end_time: time,
    quota: z.number({ message: "Kuota wajib diisi" }).int().min(1, "Kuota minimal 1"),
    is_active: z.boolean(),
  })
  .refine((d) => d.end_time > d.start_time, { message: "Jam selesai harus setelah jam mulai", path: ["end_time"] });
export type ScheduleInput = z.infer<typeof scheduleSchema>;

export const patientSchema = z.object({
  full_name: z.string().trim().min(3, "Nama minimal 3 karakter"),
  nik: z.string().regex(/^\d{16}$/, "NIK harus 16 digit angka").optional().or(z.literal("")),
  gender: z.enum(["male", "female"], { message: "Pilih jenis kelamin" }),
  birth_date: z.string().optional(),
  phone: phone.optional().or(z.literal("")),
  address: optionalText,
  blood_type: z.enum(["A", "B", "AB", "O", ""]).optional(),
  allergies: optionalText,
});
export type PatientInput = z.infer<typeof patientSchema>;

// ---------------------------------------------------------------- Transaksi
export const bookingSchema = z.object({
  patient_id: uuid,
  poli_id: uuid,
  doctor_id: optionalUuid,
  schedule_id: optionalUuid,
  visit_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal wajib diisi"),
  complaint: optionalText,
});
export type BookingInput = z.infer<typeof bookingSchema>;

export const takeQueueSchema = z.object({
  patient_id: uuid,
  poli_id: uuid,
  doctor_id: optionalUuid,
});
export type TakeQueueInput = z.infer<typeof takeQueueSchema>;

export const queueStatusSchema = z.object({
  status: z.enum(["waiting", "called", "in_progress", "done", "skipped", "cancelled"]),
});

export const bookingStatusSchema = z.object({
  status: z.enum(["pending", "confirmed", "checked_in", "completed", "cancelled"]),
});

export const visitSchema = z.object({
  complaint: optionalText,
  diagnosis: z.string().trim().min(2, "Diagnosa wajib diisi"),
  treatment: optionalText,
  prescription: optionalText,
  notes: optionalText,
  blood_pressure: optionalText,
  temperature: optionalText,
  pulse: optionalText,
  weight: optionalText,
});
export type VisitInput = z.infer<typeof visitSchema>;

// ---------------------------------------------------------------- Admin
export const createUserSchema = z.object({
  full_name: z.string().trim().min(3, "Nama minimal 3 karakter"),
  email: z.string().trim().email("Email tidak valid"),
  password: z.string().min(8, "Password minimal 8 karakter"),
  role: z.enum(["admin", "receptionist", "doctor"]),
  phone: phone.optional().or(z.literal("")),
  doctor_id: optionalUuid,
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

export const broadcastSchema = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 karakter"),
  message: z.string().trim().min(3, "Pesan minimal 3 karakter"),
  target: z.enum(["all", "admin", "receptionist", "doctor", "patient"]),
});
export type BroadcastInput = z.infer<typeof broadcastSchema>;
