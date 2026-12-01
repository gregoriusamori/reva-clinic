-- =====================================================================
-- REVA CLINIC - 03. Row Level Security (multi-role access control)
-- Role: admin | receptionist | doctor | patient
-- =====================================================================
alter table public.profiles      enable row level security;
alter table public.polis         enable row level security;
alter table public.doctors       enable row level security;
alter table public.schedules     enable row level security;
alter table public.patients      enable row level security;
alter table public.bookings      enable row level security;
alter table public.queues        enable row level security;
alter table public.visits        enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;

-- PROFILES -------------------------------------------------------------
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
create policy profiles_delete on public.profiles for delete to authenticated
  using (public.is_admin());

-- POLI / DOKTER / JADWAL: publik boleh lihat, admin kelola ------------
create policy polis_select on public.polis for select to anon, authenticated using (true);
create policy polis_admin_insert on public.polis for insert to authenticated with check (public.is_admin());
create policy polis_admin_update on public.polis for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy polis_admin_delete on public.polis for delete to authenticated using (public.is_admin());

create policy doctors_select on public.doctors for select to anon, authenticated using (true);
create policy doctors_admin_insert on public.doctors for insert to authenticated with check (public.is_admin());
create policy doctors_admin_update on public.doctors for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy doctors_admin_delete on public.doctors for delete to authenticated using (public.is_admin());

create policy schedules_select on public.schedules for select to anon, authenticated using (true);
create policy schedules_admin_insert on public.schedules for insert to authenticated with check (public.is_admin());
create policy schedules_admin_update on public.schedules for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy schedules_admin_delete on public.schedules for delete to authenticated using (public.is_admin());

-- PASIEN ---------------------------------------------------------------
create policy patients_select on public.patients for select to authenticated
  using (public.is_staff() or profile_id = auth.uid());
create policy patients_insert on public.patients for insert to authenticated
  with check (public.has_role(array['admin', 'receptionist']::public.user_role[]));
create policy patients_update on public.patients for update to authenticated
  using (public.has_role(array['admin', 'receptionist']::public.user_role[]) or profile_id = auth.uid())
  with check (public.has_role(array['admin', 'receptionist']::public.user_role[]) or profile_id = auth.uid());
create policy patients_delete on public.patients for delete to authenticated
  using (public.is_admin());

-- BOOKING --------------------------------------------------------------
create policy bookings_select on public.bookings for select to authenticated
  using (public.is_staff() or patient_id = public.my_patient_id());
create policy bookings_insert on public.bookings for insert to authenticated
  with check (
    public.has_role(array['admin', 'receptionist']::public.user_role[])
    or (patient_id = public.my_patient_id() and status = 'pending')
  );
create policy bookings_update on public.bookings for update to authenticated
  using (public.has_role(array['admin', 'receptionist']::public.user_role[]) or patient_id = public.my_patient_id())
  with check (
    public.has_role(array['admin', 'receptionist']::public.user_role[])
    or (patient_id = public.my_patient_id() and status in ('pending', 'cancelled'))
  );
create policy bookings_delete on public.bookings for delete to authenticated
  using (public.is_admin());

-- ANTREAN --------------------------------------------------------------
-- Nomor antrean bukan data sensitif: semua user login bisa melihat (untuk papan antrean).
-- Nama pasien tetap terlindungi oleh RLS tabel patients.
create policy queues_select_auth on public.queues for select to authenticated using (true);
create policy queues_select_anon on public.queues for select to anon using (queue_date = public.today());
create policy queues_insert on public.queues for insert to authenticated
  with check (public.has_role(array['admin', 'receptionist']::public.user_role[]));
create policy queues_update on public.queues for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy queues_delete on public.queues for delete to authenticated
  using (public.is_admin());

-- KUNJUNGAN ------------------------------------------------------------
create policy visits_select on public.visits for select to authenticated
  using (public.is_staff() or patient_id = public.my_patient_id());
create policy visits_insert on public.visits for insert to authenticated
  with check (public.has_role(array['admin', 'doctor']::public.user_role[]));
create policy visits_update on public.visits for update to authenticated
  using (public.is_admin() or (public.has_role(array['doctor']::public.user_role[])
         and (doctor_id = public.my_doctor_id() or doctor_id is null)))
  with check (public.is_admin() or public.has_role(array['doctor']::public.user_role[]));
create policy visits_delete on public.visits for delete to authenticated
  using (public.is_admin());

-- NOTIFIKASI -----------------------------------------------------------
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_delete on public.notifications for delete to authenticated
  using (user_id = auth.uid());
create policy notifications_insert on public.notifications for insert to authenticated
  with check (public.has_role(array['admin', 'receptionist']::public.user_role[]));

-- ACTIVITY LOG: hanya admin yang dapat membaca --------------------------
create policy activity_logs_select on public.activity_logs for select to authenticated
  using (public.is_admin());
