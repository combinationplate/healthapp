-- Two questions for a course (lib/rep-ask).
--
-- A professional with an open request answers two questions on
-- /two-questions (personal link, no login): which companies' reps visit
-- their facility, and whether their department would take a continuing
-- education lunch. They get one course from the house account for it.
-- One row per person, ever: user_id is unique, and that is the lock that
-- stops a second course.
--
-- The invitation email is recorded the same way as the pilot invitation:
-- a completed drip_enrollments row, here with sequence = 'rep_ask'.
--
-- Safe to run more than once.

create table if not exists public.rep_ask_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  companies text[] not null default '{}',
  no_reps_visit boolean not null default false,
  lunch text not null check (lunch in ('yes', 'maybe', 'no')),
  headcount integer check (headcount is null or headcount between 1 and 500),
  course_id uuid references public.courses(id) on delete set null,
  course_name text,
  ce_send_id uuid references public.ce_sends(id) on delete set null,
  send_error text,
  source text not null default 'email' check (source in ('email', 'dashboard')),
  created_at timestamptz not null default now()
);

create index if not exists rep_ask_answers_created_idx
  on public.rep_ask_answers (created_at desc);

-- Server-only table: row level security on, no policies, so only the
-- service role (the API routes and the admin page) can read or write it.
alter table public.rep_ask_answers enable row level security;
