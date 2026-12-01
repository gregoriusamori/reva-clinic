-- =====================================================================
-- REVA CLINIC - 05. Supabase Storage & Realtime
-- =====================================================================

-- STORAGE BUCKETS -------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true),
       ('medical-files', 'medical-files', false)
on conflict (id) do nothing;

-- avatars/<user_id>/<file>
create policy "avatars public read" on storage.objects for select
  using (bucket_id = 'avatars');
create policy "avatars owner insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars owner update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- medical-files/<patient_id>/<visit_id>/<file>
create policy "medical files read" on storage.objects for select to authenticated
  using (bucket_id = 'medical-files'
         and (public.is_staff() or (storage.foldername(name))[1] = public.my_patient_id()::text));
create policy "medical files insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'medical-files' and public.has_role(array['admin', 'doctor']::public.user_role[]));
create policy "medical files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'medical-files' and public.has_role(array['admin', 'doctor']::public.user_role[]));

-- REALTIME --------------------------------------------------------------
-- Update antrean, booking & notifikasi secara real-time
alter publication supabase_realtime add table public.queues;
alter publication supabase_realtime add table public.bookings;
alter publication supabase_realtime add table public.notifications;
