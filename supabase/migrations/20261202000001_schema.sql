-- =====================================================================
-- REVA CLINIC - 01. Schema (enum, tabel, index)
-- =====================================================================
create extension if not exists "pgcrypto";

-- Tanggal "hari ini" menurut zona waktu klinik (WIB)
create or replace function public.today()
returns date
language sql
stable
as $$
  select (now() at time zone 'Asia/Jakarta')::date
$$;

-- ---------------------------------------------------------------------
-- ENUM
-- ---------------------------------------------------------------------
create type public.user_role as enum ('admin', 'receptionist', 'doctor', 'patient');
create type public.gender_type as enum ('male', 'female');
create type public.queue_status as enum ('waiting', 'called', 'in_progress', 'done', 'skipped', 'cancelled');
create type public.booking_status as enum ('pending', 'confirmed', 'checked_in', 'completed', 'cancelled');
create type public.visit_status as enum ('ongoing', 'completed');
create type public.notification_type as enum ('info', 'queue', 'booking', 'visit', 'system');

-- ---------------------------------------------------------------------
-- PROFILES (1-1 dengan auth.users) -> multi-role
-- ---------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  email       text,
  phone       text,
  role        public.user_role not null default 'patient',
  avatar_url  text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- POLI
-- ---------------------------------------------------------------------
create table public.polis (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[A-Z]{1,3}$'),
  name        text not null,
  description text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- DOKTER
-- ---------------------------------------------------------------------
create table public.doctors (
  id              uuid primary key default gen_random_uuid(),
  profile_id      uuid unique references public.profiles (id) on delete set null,
  poli_id         uuid not null references public.polis (id) on delete restrict,
  full_name       text not null,
  specialization  text,
  license_number  text unique,
  phone           text,
  photo_url       text,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- JADWAL PRAKTIK (day_of_week: 0 = Minggu ... 6 = Sabtu)
-- ---------------------------------------------------------------------
create table public.schedules (
  id           uuid primary key default gen_random_uuid(),
  doctor_id    uuid not null references public.doctors (id) on delete cascade,
  day_of_week  smallint not null check (day_of_week between 0 and 6),
  start_time   time not null,
  end_time     time not null,
  quota        integer not null default 20 check (quota > 0),
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint schedules_time_check check (end_time > start_time),
  constraint schedules_unique unique (doctor_id, day_of_week, start_time)
);

-- ---------------------------------------------------------------------
-- PASIEN
-- ---------------------------------------------------------------------
create sequence public.medical_record_seq;

create table public.patients (
  id                 uuid primary key default gen_random_uuid(),
  profile_id         uuid unique references public.profiles (id) on delete set null,
  medical_record_no  text unique,
  nik                text unique check (nik ~ '^[0-9]{16}$'),
  full_name          text not null,
  gender             public.gender_type,
  birth_date         date,
  phone              text,
  address            text,
  blood_type         text check (blood_type in ('A', 'B', 'AB', 'O')),
  allergies          text,
  created_by         uuid references public.profiles (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- BOOKING KUNJUNGAN
-- ---------------------------------------------------------------------
create table public.bookings (
  id            uuid primary key default gen_random_uuid(),
  booking_code  text unique,
  patient_id    uuid not null references public.patients (id) on delete cascade,
  poli_id       uuid not null references public.polis (id) on delete restrict,
  doctor_id     uuid references public.doctors (id) on delete set null,
  schedule_id   uuid references public.schedules (id) on delete set null,
  visit_date    date not null,
  complaint     text,
  status        public.booking_status not null default 'pending',
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- ANTREAN DIGITAL
-- ---------------------------------------------------------------------
create table public.queues (
  id            uuid primary key default gen_random_uuid(),
  queue_date    date not null default public.today(),
  queue_number  integer not null,
  queue_code    text not null,
  poli_id       uuid not null references public.polis (id) on delete restrict,
  doctor_id     uuid references public.doctors (id) on delete set null,
  patient_id    uuid not null references public.patients (id) on delete cascade,
  booking_id    uuid unique references public.bookings (id) on delete set null,
  status        public.queue_status not null default 'waiting',
  called_at     timestamptz,
  started_at    timestamptz,
  finished_at   timestamptz,
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint queues_number_unique unique (poli_id, queue_date, queue_number)
);

-- ---------------------------------------------------------------------
-- KUNJUNGAN PASIEN (rekam pemeriksaan)
-- ---------------------------------------------------------------------
create table public.visits (
  id            uuid primary key default gen_random_uuid(),
  queue_id      uuid unique references public.queues (id) on delete set null,
  booking_id    uuid references public.bookings (id) on delete set null,
  patient_id    uuid not null references public.patients (id) on delete cascade,
  doctor_id     uuid references public.doctors (id) on delete set null,
  poli_id       uuid not null references public.polis (id) on delete restrict,
  visit_date    date not null default public.today(),
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  complaint     text,
  vital_signs   jsonb not null default '{}'::jsonb,
  diagnosis     text,
  treatment     text,
  prescription  text,
  notes         text,
  attachments   text[] not null default '{}',
  status        public.visit_status not null default 'ongoing',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- NOTIFIKASI
-- ---------------------------------------------------------------------
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  title       text not null,
  message     text not null,
  type        public.notification_type not null default 'info',
  link        text,
  is_read     boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- ACTIVITY LOG
-- ---------------------------------------------------------------------
create table public.activity_logs (
  id          bigint generated always as identity primary key,
  user_id     uuid references public.profiles (id) on delete set null,
  action      text not null,
  table_name  text,
  record_id   text,
  description text,
  old_data    jsonb,
  new_data    jsonb,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- INDEX
-- ---------------------------------------------------------------------
create index idx_profiles_role on public.profiles (role);
create index idx_doctors_poli on public.doctors (poli_id);
create index idx_schedules_doctor_day on public.schedules (doctor_id, day_of_week);
create index idx_patients_name on public.patients (lower(full_name));
create index idx_bookings_visit_date on public.bookings (visit_date, status);
create index idx_bookings_patient on public.bookings (patient_id);
create index idx_queues_date_poli on public.queues (queue_date, poli_id, status);
create index idx_queues_patient on public.queues (patient_id);
create index idx_visits_date on public.visits (visit_date);
create index idx_visits_patient on public.visits (patient_id);
create index idx_visits_doctor on public.visits (doctor_id);
create index idx_notifications_user on public.notifications (user_id, is_read, created_at desc);
create index idx_activity_logs_created on public.activity_logs (created_at desc);
create index idx_activity_logs_user on public.activity_logs (user_id);
