-- ==========================================
-- STEP 3: Setup Supabase Storage for Training Videos
-- Run this in your Supabase SQL Editor
-- ==========================================

-- 1. Create a new storage bucket called 'training_videos'
insert into storage.buckets (id, name, public) 
values ('training_videos', 'training_videos', false)
on conflict (id) do nothing;

-- 2. Setup RLS Policies for the Storage Bucket
-- Employees can view videos (SELECT)
drop policy if exists "Employees can view training videos" on storage.objects;
create policy "Employees can view training videos"
on storage.objects for select
using ( bucket_id = 'training_videos' AND auth.role() = 'authenticated' );

-- HR Managers can upload videos (INSERT)
drop policy if exists "HR can upload training videos" on storage.objects;
create policy "HR can upload training videos"
on storage.objects for insert
with check (
    bucket_id = 'training_videos' 
    AND auth.role() = 'authenticated' 
    AND (select role from public.users where id = auth.uid()) in ('hr_manager', 'super_admin')
);

-- HR Managers can delete videos (DELETE)
drop policy if exists "HR can delete training videos" on storage.objects;
create policy "HR can delete training videos"
on storage.objects for delete
using (
    bucket_id = 'training_videos' 
    AND auth.role() = 'authenticated' 
    AND (select role from public.users where id = auth.uid()) in ('hr_manager', 'super_admin')
);
