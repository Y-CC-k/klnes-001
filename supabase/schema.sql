-- Schema for 班級點名系統 (Class Attendance System)
-- Run this in Supabase SQL Editor after creating your project.

-- Teachers profile (linked to Supabase Auth)
create table if not exists public.class_teachers (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  name text not null,
  created_at timestamptz default now()
);

-- Roster (名冊)
create table if not exists public.class_students (
  id bigserial primary key,
  grade text not null,
  class_name text not null,
  seat_no text not null,
  name text not null,
  seat_index int,
  score int default 0,
  full_class_name text generated always as (grade || class_name) stored,
  unique (grade, class_name, seat_no, name)
);

-- Attendance log (點名紀錄)
create table if not exists public.class_attendance (
  id bigserial primary key,
  recorded_at timestamptz default now(),
  grade text not null,
  class_name text not null,
  seat_no text not null,
  name text not null,
  status text not null,
  full_class_name text generated always as (grade || class_name) stored
);

-- Points log (加分紀錄)
create table if not exists public.class_points_log (
  id bigserial primary key,
  recorded_at timestamptz default now(),
  grade text not null,
  class_name text not null,
  seat_no text not null,
  name text not null,
  points int not null,
  reason text,
  full_class_name text generated always as (grade || class_name) stored
);

-- Student state overlay (scores + seat positions) for school_students
create table if not exists public.class_student_state (
  student_id uuid primary key,
  score int default 0,
  seat_index int,
  updated_at timestamptz default now()
);

-- Enable RLS
alter table public.class_teachers enable row level security;
alter table public.class_students enable row level security;
alter table public.class_attendance enable row level security;
alter table public.class_points_log enable row level security;
alter table public.class_student_state enable row level security;

-- Policies: any authenticated user (teacher) has full access (matches original: any valid teacher accesses all classes)
create policy "teachers read own" on public.class_teachers for select to authenticated using (auth.uid() = id);
create policy "teachers update own" on public.class_teachers for update to authenticated using (auth.uid() = id);

create policy "auth all students" on public.class_students for all to authenticated using (true) with check (true);
create policy "auth all attendance" on public.class_attendance for all to authenticated using (true) with check (true);
create policy "auth all points_log" on public.class_points_log for all to authenticated using (true) with check (true);
create policy "auth all student_state" on public.class_student_state for all to authenticated using (true) with check (true);

-- Indexes
create index if not exists idx_students_class on public.class_students(full_class_name);
create index if not exists idx_attendance_class_date on public.class_attendance(full_class_name, recorded_at);

-- Period (節數) column for attendance records
alter table public.class_attendance add column if not exists period text;

-- Record date (local day) column for per-day uniqueness
alter table public.class_attendance add column if not exists record_date date;
update public.class_attendance set record_date = (recorded_at at time zone 'UTC')::date where record_date is null;

create index if not exists idx_attendance_class_period_date on public.class_attendance(full_class_name, period, recorded_at);

-- Unique per student per class/period/day (plain columns, used by upsert onConflict)
drop index if exists public.uq_attendance_class_period_day;
alter table public.class_attendance drop constraint if exists uq_attendance_class_period_day;
alter table public.class_attendance add constraint uq_attendance_class_period_day
  unique (grade, class_name, seat_no, name, period, record_date);
create index if not exists idx_points_class on public.class_points_log(full_class_name);

-- =====================================================================
-- 考試排程與點名 (Exam Schedule & Attendance)
-- 考試說明頁：考試日期、四節考試時間、應到/實到/缺席人數、倒數計時
-- =====================================================================

-- 考試排程：每日每節的考試科目與時間
create table if not exists public.exam_schedules (
  id bigserial primary key,
  exam_date date not null,
  period int not null check (period between 1 and 4),
  subject text not null,
  start_time time not null,
  end_time time not null,
  created_at timestamptz default now(),
  unique (exam_date, period)
);

-- 考試點名人數統計
create table if not exists public.exam_attendance (
  id bigserial primary key,
  exam_date date not null,
  period int not null check (period between 1 and 4),
  expected int not null default 0,
  actual int not null default 0,
  absent int not null default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (exam_date, period)
);

alter table public.exam_schedules enable row level security;
alter table public.exam_attendance enable row level security;

create policy "auth all exam_schedules" on public.exam_schedules for all to authenticated using (true) with check (true);
create policy "auth all exam_attendance" on public.exam_attendance for all to authenticated using (true) with check (true);

create index if not exists idx_exam_schedules_date on public.exam_schedules(exam_date);
create index if not exists idx_exam_attendance_date on public.exam_attendance(exam_date);
