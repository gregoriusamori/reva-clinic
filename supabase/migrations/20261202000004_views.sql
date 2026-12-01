-- =====================================================================
-- REVA CLINIC - 04. Views (security_invoker -> tetap mengikuti RLS)
-- =====================================================================

-- Antrean lengkap dengan nama poli, dokter, pasien
create or replace view public.v_queue_board
with (security_invoker = true) as
select q.id, q.queue_date, q.queue_number, q.queue_code, q.status,
       q.called_at, q.started_at, q.finished_at, q.created_at,
       q.poli_id, p.code as poli_code, p.name as poli_name,
       q.doctor_id, d.full_name as doctor_name,
       q.patient_id, pt.full_name as patient_name, pt.medical_record_no,
       q.booking_id
  from public.queues q
  join public.polis p on p.id = q.poli_id
  left join public.doctors d on d.id = q.doctor_id
  left join public.patients pt on pt.id = q.patient_id;

-- Jadwal praktik dokter
create or replace view public.v_doctor_schedules
with (security_invoker = true) as
select s.id, s.doctor_id, s.day_of_week, s.start_time, s.end_time, s.quota, s.is_active,
       d.full_name as doctor_name, d.specialization, d.is_active as doctor_active,
       d.poli_id, p.name as poli_name, p.code as poli_code
  from public.schedules s
  join public.doctors d on d.id = s.doctor_id
  join public.polis p on p.id = d.poli_id;

-- Daftar booking
create or replace view public.v_booking_list
with (security_invoker = true) as
select b.id, b.booking_code, b.visit_date, b.status, b.complaint, b.created_at,
       b.patient_id, pt.full_name as patient_name, pt.medical_record_no, pt.phone as patient_phone,
       b.poli_id, p.name as poli_name,
       b.doctor_id, d.full_name as doctor_name,
       b.schedule_id, s.start_time, s.end_time
  from public.bookings b
  join public.patients pt on pt.id = b.patient_id
  join public.polis p on p.id = b.poli_id
  left join public.doctors d on d.id = b.doctor_id
  left join public.schedules s on s.id = b.schedule_id;

-- Laporan kunjungan
create or replace view public.v_visit_report
with (security_invoker = true) as
select v.id, v.queue_id, v.booking_id, v.visit_date, v.started_at, v.finished_at, v.status,
       v.complaint, v.vital_signs, v.diagnosis, v.treatment, v.prescription, v.notes, v.attachments,
       v.patient_id, pt.full_name as patient_name, pt.medical_record_no, pt.gender, pt.birth_date,
       v.doctor_id, d.full_name as doctor_name,
       v.poli_id, p.name as poli_name,
       q.queue_code
  from public.visits v
  join public.patients pt on pt.id = v.patient_id
  join public.polis p on p.id = v.poli_id
  left join public.doctors d on d.id = v.doctor_id
  left join public.queues q on q.id = v.queue_id;

-- Ringkasan dashboard hari ini
create or replace view public.v_dashboard_summary
with (security_invoker = true) as
select
  (select count(*) from public.patients) as total_patients,
  (select count(*) from public.patients where (created_at at time zone 'Asia/Jakarta')::date = public.today()) as new_patients_today,
  (select count(*) from public.queues where queue_date = public.today()) as queues_today,
  (select count(*) from public.queues where queue_date = public.today() and status = 'waiting') as queues_waiting,
  (select count(*) from public.queues where queue_date = public.today() and status in ('called', 'in_progress')) as queues_serving,
  (select count(*) from public.queues where queue_date = public.today() and status = 'done') as queues_done,
  (select count(*) from public.bookings where visit_date = public.today() and status in ('pending', 'confirmed')) as bookings_today,
  (select count(*) from public.bookings where status = 'pending') as bookings_pending,
  (select count(*) from public.visits where visit_date = public.today()) as visits_today,
  (select count(*) from public.doctors where is_active) as active_doctors,
  (select count(*) from public.polis where is_active) as active_polis,
  (select round(avg(extract(epoch from (started_at - created_at)) / 60)::numeric, 1)
     from public.queues where queue_date = public.today() and started_at is not null) as avg_wait_minutes;

-- Activity log dengan nama user
create or replace view public.v_activity_logs
with (security_invoker = true) as
select l.id, l.user_id, pr.full_name as user_name, pr.role as user_role,
       l.action, l.table_name, l.record_id, l.description, l.old_data, l.new_data, l.created_at
  from public.activity_logs l
  left join public.profiles pr on pr.id = l.user_id;
