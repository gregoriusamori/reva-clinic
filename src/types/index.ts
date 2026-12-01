export type Role = "admin" | "receptionist" | "doctor" | "patient";
export type Gender = "male" | "female";
export type QueueStatus = "waiting" | "called" | "in_progress" | "done" | "skipped" | "cancelled";
export type BookingStatus = "pending" | "confirmed" | "checked_in" | "completed" | "cancelled";
export type VisitStatus = "ongoing" | "completed";
export type NotificationType = "info" | "queue" | "booking" | "visit" | "system";

export interface Profile {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  role: Role;
  avatar_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Poli {
  id: string;
  code: string;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Doctor {
  id: string;
  profile_id: string | null;
  poli_id: string;
  full_name: string;
  specialization: string | null;
  license_number: string | null;
  phone: string | null;
  photo_url: string | null;
  is_active: boolean;
  created_at: string;
  polis?: Pick<Poli, "id" | "name" | "code"> | null;
}

export interface Schedule {
  id: string;
  doctor_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  quota: number;
  is_active: boolean;
}

export interface DoctorSchedule extends Schedule {
  doctor_name: string;
  specialization: string | null;
  doctor_active: boolean;
  poli_id: string;
  poli_name: string;
  poli_code: string;
}

export interface Patient {
  id: string;
  profile_id: string | null;
  medical_record_no: string;
  nik: string | null;
  full_name: string;
  gender: Gender | null;
  birth_date: string | null;
  phone: string | null;
  address: string | null;
  blood_type: "A" | "B" | "AB" | "O" | null;
  allergies: string | null;
  created_at: string;
}

export interface Queue {
  id: string;
  queue_date: string;
  queue_number: number;
  queue_code: string;
  poli_id: string;
  doctor_id: string | null;
  patient_id: string;
  booking_id: string | null;
  status: QueueStatus;
  called_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
}

export interface QueueRow extends Queue {
  poli_code: string;
  poli_name: string;
  doctor_name: string | null;
  patient_name: string | null;
  medical_record_no: string | null;
}

export interface QueueBoardItem {
  poli_id: string;
  poli_code: string;
  poli_name: string;
  current_code: string | null;
  current_status: QueueStatus | null;
  called_at: string | null;
  waiting_count: number;
  done_count: number;
  next_code: string | null;
}

export interface BookingRow {
  id: string;
  booking_code: string;
  visit_date: string;
  status: BookingStatus;
  complaint: string | null;
  created_at: string;
  patient_id: string;
  patient_name: string;
  medical_record_no: string;
  patient_phone: string | null;
  poli_id: string;
  poli_name: string;
  doctor_id: string | null;
  doctor_name: string | null;
  schedule_id: string | null;
  start_time: string | null;
  end_time: string | null;
}

export interface VitalSigns {
  blood_pressure?: string;
  temperature?: string;
  pulse?: string;
  weight?: string;
}

export interface VisitRow {
  id: string;
  queue_id: string | null;
  booking_id: string | null;
  visit_date: string;
  started_at: string;
  finished_at: string | null;
  status: VisitStatus;
  complaint: string | null;
  vital_signs: VitalSigns;
  diagnosis: string | null;
  treatment: string | null;
  prescription: string | null;
  notes: string | null;
  attachments: string[];
  patient_id: string;
  patient_name: string;
  medical_record_no: string;
  gender: Gender | null;
  birth_date: string | null;
  doctor_id: string | null;
  doctor_name: string | null;
  poli_id: string;
  poli_name: string;
  queue_code: string | null;
}

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: NotificationType;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export interface ActivityLog {
  id: number;
  user_id: string | null;
  user_name: string | null;
  user_role: Role | null;
  action: string;
  table_name: string | null;
  record_id: string | null;
  description: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
}

export interface DashboardSummary {
  total_patients: number;
  new_patients_today: number;
  queues_today: number;
  queues_waiting: number;
  queues_serving: number;
  queues_done: number;
  bookings_today: number;
  bookings_pending: number;
  visits_today: number;
  active_doctors: number;
  active_polis: number;
  avg_wait_minutes: number | null;
}

export interface VisitStat {
  day: string;
  total: number;
  completed: number;
}

export interface PoliStat {
  poli_id: string;
  poli_name: string;
  total_visits: number;
  total_queues: number;
  total_bookings: number;
}
