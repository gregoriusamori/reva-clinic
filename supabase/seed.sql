-- =====================================================================
-- REVA CLINIC - Seed data awal (poli, dokter, jadwal praktik)
-- Jalankan: npm run db:push   (atau tempel di Supabase SQL Editor)
--
-- Setelah register akun pertama di aplikasi, jadikan admin dengan:
--   update public.profiles set role = 'admin' where email = 'email-anda@example.com';
--   delete from public.patients where profile_id = (select id from public.profiles where email = 'email-anda@example.com');
-- =====================================================================

insert into public.polis (id, code, name, description) values
  ('00000000-0000-0000-0000-0000000000a1', 'A', 'Poli Umum',      'Pelayanan pemeriksaan kesehatan umum'),
  ('00000000-0000-0000-0000-0000000000a2', 'B', 'Poli Gigi',      'Perawatan kesehatan gigi dan mulut'),
  ('00000000-0000-0000-0000-0000000000a3', 'C', 'Poli Anak',      'Pelayanan kesehatan bayi dan anak'),
  ('00000000-0000-0000-0000-0000000000a4', 'D', 'Poli Kandungan', 'Pelayanan kebidanan dan kandungan')
on conflict (id) do nothing;

insert into public.doctors (id, poli_id, full_name, specialization, license_number, phone) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a1', 'dr. Andi Pratama',          'Dokter Umum',       'STR-0001-2026', '081200000001'),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000a1', 'dr. Siti Rahmawati',        'Dokter Umum',       'STR-0002-2026', '081200000002'),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000a2', 'drg. Budi Santoso',         'Dokter Gigi',       'STR-0003-2026', '081200000003'),
  ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000a3', 'dr. Maya Lestari, Sp.A',    'Spesialis Anak',    'STR-0004-2026', '081200000004'),
  ('00000000-0000-0000-0000-0000000000d5', '00000000-0000-0000-0000-0000000000a4', 'dr. Rina Kartika, Sp.OG',   'Spesialis Kandungan','STR-0005-2026', '081200000005')
on conflict (id) do nothing;

-- Jadwal Senin - Jumat (1..5) untuk dokter umum & gigi, Senin/Rabu/Jumat untuk spesialis
insert into public.schedules (doctor_id, day_of_week, start_time, end_time, quota)
select d.id, g.dow, t.start_time, t.end_time, t.quota
  from (values
          ('00000000-0000-0000-0000-0000000000d1'::uuid, '08:00'::time, '12:00'::time, 30),
          ('00000000-0000-0000-0000-0000000000d2'::uuid, '13:00'::time, '17:00'::time, 30),
          ('00000000-0000-0000-0000-0000000000d3'::uuid, '09:00'::time, '15:00'::time, 15)
       ) as t(doctor_id, start_time, end_time, quota)
  join public.doctors d on d.id = t.doctor_id
  cross join generate_series(1, 5) as g(dow)
on conflict do nothing;

insert into public.schedules (doctor_id, day_of_week, start_time, end_time, quota)
select t.doctor_id, g.dow, t.start_time, t.end_time, t.quota
  from (values
          ('00000000-0000-0000-0000-0000000000d4'::uuid, '10:00'::time, '14:00'::time, 20),
          ('00000000-0000-0000-0000-0000000000d5'::uuid, '15:00'::time, '19:00'::time, 15)
       ) as t(doctor_id, start_time, end_time, quota)
  cross join (values (1), (3), (5)) as g(dow)
on conflict do nothing;
