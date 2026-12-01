-- =====================================================================
-- REVA CLINIC - 02. Functions & Triggers (business logic di database)
-- =====================================================================

-- ---------------------------------------------------------------------
-- Helper: role & identitas user yang sedang login
-- ---------------------------------------------------------------------
create or replace function public.auth_role()
returns public.user_role
language sql stable security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

create or replace function public.has_role(roles public.user_role[])
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(public.auth_role() = any (roles), false)
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.has_role(array['admin']::public.user_role[])
$$;

create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.has_role(array['admin', 'receptionist', 'doctor']::public.user_role[])
$$;

create or replace function public.my_patient_id()
returns uuid
language sql stable security definer set search_path = public
as $$
  select id from public.patients where profile_id = auth.uid()
$$;

create or replace function public.my_doctor_id()
returns uuid
language sql stable security definer set search_path = public
as $$
  select id from public.doctors where profile_id = auth.uid()
$$;

-- ---------------------------------------------------------------------
-- updated_at otomatis
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['profiles','polis','doctors','schedules','patients','bookings','queues','visits']
  loop
    execute format('create trigger trg_%1$s_updated_at before update on public.%1$s
                    for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Registrasi user baru (Supabase Auth) -> profile (+ data pasien)
-- Role hanya bisa diatur lewat app_metadata (service role / Edge Function)
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_role public.user_role := coalesce(nullif(new.raw_app_meta_data ->> 'role', '')::public.user_role, 'patient');
  v_name text := coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1));
begin
  insert into public.profiles (id, full_name, email, phone, role)
  values (new.id, v_name, new.email, new.raw_user_meta_data ->> 'phone', v_role);

  if v_role = 'patient' then
    insert into public.patients (profile_id, full_name, nik, phone, gender, birth_date, created_by)
    values (
      new.id,
      v_name,
      nullif(new.raw_user_meta_data ->> 'nik', ''),
      new.raw_user_meta_data ->> 'phone',
      nullif(new.raw_user_meta_data ->> 'gender', '')::public.gender_type,
      nullif(new.raw_user_meta_data ->> 'birth_date', '')::date,
      new.id
    );
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Cegah eskalasi hak akses: hanya admin (atau service role) yang boleh mengubah role / status aktif
create or replace function public.protect_profile_role()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active)
     and auth.uid() is not null and not public.is_admin() then
    raise exception 'Hanya admin yang dapat mengubah role atau status akun' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger trg_profiles_protect_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- ---------------------------------------------------------------------
-- Nomor rekam medis otomatis: RM-YYMM-00001
-- ---------------------------------------------------------------------
create or replace function public.generate_medical_record_no()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    new.medical_record_no := old.medical_record_no; -- tidak boleh diubah
  elsif new.medical_record_no is null then
    new.medical_record_no := 'RM-' || to_char(public.today(), 'YYMM') || '-'
                             || lpad(nextval('public.medical_record_seq')::text, 5, '0');
  end if;
  return new;
end;
$$;

create trigger trg_patients_mrn
  before insert or update on public.patients
  for each row execute function public.generate_medical_record_no();

-- ---------------------------------------------------------------------
-- Booking: kode otomatis, validasi tanggal, kesesuaian jadwal & kuota
-- ---------------------------------------------------------------------
create or replace function public.validate_booking()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  s public.schedules;
  v_count integer;
begin
  if new.booking_code is null then
    new.booking_code := 'BK-' || to_char(new.visit_date, 'YYMMDD') || '-'
                        || upper(substr(md5(gen_random_uuid()::text), 1, 5));
  end if;

  if tg_op = 'INSERT' then
    new.created_by := coalesce(new.created_by, auth.uid());
    if new.visit_date < public.today() then
      raise exception 'Tanggal kunjungan tidak boleh di masa lalu';
    end if;
  end if;

  if new.schedule_id is not null and (
       tg_op = 'INSERT'
       or new.schedule_id is distinct from old.schedule_id
       or new.visit_date is distinct from old.visit_date) then
    select * into s from public.schedules where id = new.schedule_id and is_active;
    if not found then
      raise exception 'Jadwal praktik tidak ditemukan atau tidak aktif';
    end if;
    if s.day_of_week <> extract(dow from new.visit_date)::int then
      raise exception 'Jadwal praktik tidak sesuai dengan hari kunjungan';
    end if;
    select count(*) into v_count
      from public.bookings
     where schedule_id = new.schedule_id
       and visit_date = new.visit_date
       and status <> 'cancelled'
       and id <> new.id;
    if v_count >= s.quota then
      raise exception 'Kuota jadwal praktik pada tanggal tersebut sudah penuh (% pasien)', s.quota;
    end if;
    new.doctor_id := coalesce(new.doctor_id, s.doctor_id);
  end if;
  return new;
end;
$$;

create trigger trg_bookings_validate
  before insert or update on public.bookings
  for each row execute function public.validate_booking();

-- Notifikasi booking
create or replace function public.notify_booking()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_profile uuid;
  v_msg text;
begin
  select profile_id into v_profile from public.patients where id = new.patient_id;

  if tg_op = 'INSERT' then
    v_msg := format('Booking %s untuk tanggal %s berhasil dibuat dan menunggu konfirmasi.',
                    new.booking_code, to_char(new.visit_date, 'DD-MM-YYYY'));
    -- beri tahu resepsionis & admin
    insert into public.notifications (user_id, title, message, type, link)
    select p.id, 'Booking baru', format('Booking %s masuk untuk tanggal %s.', new.booking_code,
           to_char(new.visit_date, 'DD-MM-YYYY')), 'booking', '/dashboard/bookings'
      from public.profiles p
     where p.role in ('admin', 'receptionist') and p.is_active;
  elsif new.status is distinct from old.status then
    v_msg := case new.status
      when 'confirmed'  then format('Booking %s telah dikonfirmasi.', new.booking_code)
      when 'cancelled'  then format('Booking %s dibatalkan.', new.booking_code)
      when 'checked_in' then format('Check-in booking %s berhasil. Silakan menunggu panggilan.', new.booking_code)
      else null
    end;
  end if;

  if v_profile is not null and v_msg is not null then
    insert into public.notifications (user_id, title, message, type, link)
    values (v_profile, 'Status Booking', v_msg, 'booking', '/dashboard/bookings');
  end if;
  return new;
end;
$$;

create trigger trg_bookings_notify
  after insert or update on public.bookings
  for each row execute function public.notify_booking();

-- ---------------------------------------------------------------------
-- ANTREAN
-- ---------------------------------------------------------------------

-- Ambil nomor antrean (aman dari race condition dengan advisory lock)
create or replace function public.take_queue(
  p_patient_id uuid,
  p_poli_id    uuid,
  p_doctor_id  uuid default null,
  p_booking_id uuid default null
)
returns public.queues
language plpgsql security definer set search_path = public
as $$
declare
  v_today date := public.today();
  v_next  integer;
  v_code  text;
  v_row   public.queues;
begin
  if not (public.has_role(array['admin', 'receptionist']::public.user_role[])
          or p_patient_id = public.my_patient_id()) then
    raise exception 'Tidak diizinkan mengambil antrean untuk pasien ini' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.queues
     where patient_id = p_patient_id and poli_id = p_poli_id and queue_date = v_today
       and status in ('waiting', 'called', 'in_progress')
  ) then
    raise exception 'Pasien sudah memiliki antrean aktif di poli ini hari ini';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_poli_id::text || v_today::text));

  select coalesce(max(queue_number), 0) + 1 into v_next
    from public.queues where poli_id = p_poli_id and queue_date = v_today;

  select code || '-' || lpad(v_next::text, 3, '0') into v_code
    from public.polis where id = p_poli_id and is_active;
  if v_code is null then
    raise exception 'Poli tidak ditemukan atau tidak aktif';
  end if;

  insert into public.queues (queue_date, queue_number, queue_code, poli_id, doctor_id, patient_id, booking_id, created_by)
  values (v_today, v_next, v_code, p_poli_id, p_doctor_id, p_patient_id, p_booking_id, auth.uid())
  returning * into v_row;

  return v_row;
end;
$$;

-- Panggil antrean berikutnya di sebuah poli
create or replace function public.call_next_queue(p_poli_id uuid)
returns public.queues
language plpgsql security definer set search_path = public
as $$
declare
  v_row public.queues;
begin
  if not public.is_staff() then
    raise exception 'Tidak diizinkan' using errcode = '42501';
  end if;

  select * into v_row from public.queues
   where poli_id = p_poli_id and queue_date = public.today() and status = 'waiting'
   order by queue_number
   limit 1
   for update skip locked;

  if not found then
    raise exception 'Tidak ada antrean yang menunggu di poli ini';
  end if;

  update public.queues
     set status = 'called', doctor_id = coalesce(doctor_id, public.my_doctor_id())
   where id = v_row.id
  returning * into v_row;

  return v_row;
end;
$$;

-- Check-in booking -> otomatis membuat antrean
create or replace function public.check_in_booking(p_booking_id uuid)
returns public.queues
language plpgsql security definer set search_path = public
as $$
declare
  b public.bookings;
  q public.queues;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'Booking tidak ditemukan';
  end if;
  if not (public.has_role(array['admin', 'receptionist']::public.user_role[])
          or b.patient_id = public.my_patient_id()) then
    raise exception 'Tidak diizinkan' using errcode = '42501';
  end if;
  if b.status not in ('pending', 'confirmed') then
    raise exception 'Booking dengan status % tidak dapat check-in', b.status;
  end if;
  if b.visit_date <> public.today() then
    raise exception 'Check-in hanya dapat dilakukan pada tanggal kunjungan (%)', to_char(b.visit_date, 'DD-MM-YYYY');
  end if;

  q := public.take_queue(b.patient_id, b.poli_id, b.doctor_id, b.id);
  update public.bookings set status = 'checked_in' where id = b.id;
  return q;
end;
$$;

-- Timestamp status antrean
create or replace function public.queue_before_update()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'called' then
      new.called_at := now();
    elsif new.status = 'in_progress' then
      new.started_at := now();
      new.doctor_id := coalesce(new.doctor_id, public.my_doctor_id());
    elsif new.status in ('done', 'skipped', 'cancelled') then
      new.finished_at := now();
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_queues_before_update
  before update on public.queues
  for each row execute function public.queue_before_update();

-- Efek perubahan status antrean: notifikasi, buat kunjungan, sinkron booking
create or replace function public.queue_after_update()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_profile uuid;
  v_poli text;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  select profile_id into v_profile from public.patients where id = new.patient_id;
  select name into v_poli from public.polis where id = new.poli_id;

  if new.status = 'called' and v_profile is not null then
    insert into public.notifications (user_id, title, message, type, link)
    values (v_profile, 'Nomor antrean Anda dipanggil',
            format('Antrean %s, silakan menuju %s.', new.queue_code, v_poli), 'queue', '/dashboard/queues');
  end if;

  if new.status = 'in_progress' then
    insert into public.visits (queue_id, booking_id, patient_id, doctor_id, poli_id, visit_date, complaint)
    select new.id, new.booking_id, new.patient_id, new.doctor_id, new.poli_id, new.queue_date,
           (select complaint from public.bookings where id = new.booking_id)
    on conflict (queue_id) do nothing;
  end if;

  if new.status = 'done' and new.booking_id is not null then
    update public.bookings set status = 'completed' where id = new.booking_id and status <> 'completed';
  end if;

  if new.status = 'skipped' and v_profile is not null then
    insert into public.notifications (user_id, title, message, type, link)
    values (v_profile, 'Antrean dilewati',
            format('Antrean %s dilewati. Silakan hubungi resepsionis.', new.queue_code), 'queue', '/dashboard/queues');
  end if;

  return new;
end;
$$;

create trigger trg_queues_after_update
  after update on public.queues
  for each row execute function public.queue_after_update();

-- ---------------------------------------------------------------------
-- KUNJUNGAN
-- ---------------------------------------------------------------------
create or replace function public.visit_before_update()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'completed' and old.status <> 'completed' then
    new.finished_at := now();
  end if;
  return new;
end;
$$;

create trigger trg_visits_before_update
  before update on public.visits
  for each row execute function public.visit_before_update();

create or replace function public.visit_after_update()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_profile uuid;
begin
  if new.status = 'completed' and old.status <> 'completed' then
    if new.queue_id is not null then
      update public.queues set status = 'done' where id = new.queue_id and status <> 'done';
    end if;
    select profile_id into v_profile from public.patients where id = new.patient_id;
    if v_profile is not null then
      insert into public.notifications (user_id, title, message, type, link)
      values (v_profile, 'Pemeriksaan selesai',
              'Hasil pemeriksaan Anda sudah tersedia di menu Kunjungan.', 'visit', '/dashboard/visits');
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_visits_after_update
  after update on public.visits
  for each row execute function public.visit_after_update();

-- ---------------------------------------------------------------------
-- ACTIVITY LOG (audit trail otomatis)
-- ---------------------------------------------------------------------
create or replace function public.log_activity()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_id text;
begin
  if tg_op = 'DELETE' then
    v_id := old.id::text;
  else
    v_id := new.id::text;
  end if;

  insert into public.activity_logs (user_id, action, table_name, record_id, old_data, new_data)
  values (
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    v_id,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['profiles','polis','doctors','schedules','patients','bookings','queues','visits']
  loop
    execute format('create trigger trg_%1$s_activity after insert or update or delete on public.%1$s
                    for each row execute function public.log_activity()', t);
  end loop;
end $$;

-- Log event manual dari aplikasi (login, logout, export, dll)
create or replace function public.log_event(p_action text, p_description text default null)
returns void
language sql security definer set search_path = public
as $$
  insert into public.activity_logs (user_id, action, description)
  values (auth.uid(), p_action, p_description);
$$;

-- ---------------------------------------------------------------------
-- STATISTIK
-- ---------------------------------------------------------------------
create or replace function public.get_visit_stats(p_from date, p_to date)
returns table (day date, total bigint, completed bigint)
language sql stable set search_path = public
as $$
  select d::date as day,
         count(v.id) as total,
         count(v.id) filter (where v.status = 'completed') as completed
    from generate_series(p_from, p_to, interval '1 day') as d
    left join public.visits v on v.visit_date = d::date
   group by d
   order by d;
$$;

create or replace function public.get_poli_stats(p_from date, p_to date)
returns table (poli_id uuid, poli_name text, total_visits bigint, total_queues bigint, total_bookings bigint)
language sql stable set search_path = public
as $$
  select p.id, p.name,
         (select count(*) from public.visits v   where v.poli_id = p.id and v.visit_date between p_from and p_to),
         (select count(*) from public.queues q   where q.poli_id = p.id and q.queue_date between p_from and p_to),
         (select count(*) from public.bookings b where b.poli_id = p.id and b.visit_date between p_from and p_to
                                                   and b.status <> 'cancelled')
    from public.polis p
   where p.is_active
   order by 3 desc, p.name;
$$;

-- Papan antrean publik (tanpa data pribadi pasien) - dipakai layar TV / halaman display
create or replace function public.get_queue_board()
returns table (
  poli_id uuid, poli_code text, poli_name text,
  current_code text, current_status public.queue_status, called_at timestamptz,
  waiting_count bigint, done_count bigint, next_code text
)
language sql stable security definer set search_path = public
as $$
  select p.id, p.code, p.name,
         cur.queue_code, cur.status, cur.called_at,
         (select count(*) from public.queues w where w.poli_id = p.id and w.queue_date = public.today() and w.status = 'waiting'),
         (select count(*) from public.queues w where w.poli_id = p.id and w.queue_date = public.today() and w.status = 'done'),
         (select w.queue_code from public.queues w where w.poli_id = p.id and w.queue_date = public.today()
                 and w.status = 'waiting' order by w.queue_number limit 1)
    from public.polis p
    left join lateral (
      select q.queue_code, q.status, q.called_at
        from public.queues q
       where q.poli_id = p.id and q.queue_date = public.today() and q.status in ('called', 'in_progress')
       order by q.called_at desc nulls last
       limit 1
    ) cur on true
   where p.is_active
   order by p.code;
$$;

grant execute on function public.get_queue_board() to anon, authenticated;
