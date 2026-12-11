-- Workout app schema.
-- Run once in the Supabase SQL editor (or with the Supabase CLI) against the project
-- that matches NEXT_PUBLIC_SUPABASE_URL.

begin;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  muscle_group text not null,
  target_sets integer not null,
  target_reps integer not null,
  target_weight numeric(8, 2) not null,
  constraint exercises_name_length check (char_length(trim(name)) between 1 and 80),
  constraint exercises_muscle_group_length check (char_length(trim(muscle_group)) between 1 and 40),
  constraint exercises_target_sets_positive check (target_sets > 0),
  constraint exercises_target_reps_positive check (target_reps > 0),
  constraint exercises_target_weight_nonnegative check (target_weight >= 0)
);

create table public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  constraint routines_name_length check (char_length(trim(name)) between 1 and 80)
);

create table public.routine_exercises (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid not null references public.routines (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  order_index integer not null,
  constraint routine_exercises_order_nonnegative check (order_index >= 0),
  constraint routine_exercises_routine_order_key unique (routine_id, order_index) deferrable initially deferred,
  constraint routine_exercises_routine_exercise_key unique (routine_id, exercise_id)
);

create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  routine_id uuid references public.routines (id) on delete set null,
  started_at timestamptz not null default now(),
  duration_seconds integer,
  constraint workout_sessions_duration_nonnegative check (
    duration_seconds is null or duration_seconds >= 0
  )
);

create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.workout_sessions (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  set_number integer not null,
  weight numeric(8, 2) not null,
  reps integer not null,
  constraint workout_sets_set_number_positive check (set_number > 0),
  constraint workout_sets_weight_nonnegative check (weight >= 0),
  constraint workout_sets_reps_nonnegative check (reps >= 0),
  constraint workout_sets_session_exercise_set_key unique (session_id, exercise_id, set_number) deferrable initially deferred
);

create table public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null,
  type text not null,
  constraint daily_logs_type_length check (char_length(trim(type)) between 1 and 40),
  constraint daily_logs_user_date_type_key unique (user_id, log_date, type)
);

comment on table public.exercises is 'Lifts a user tracks, including planned set, rep, and weight targets.';
comment on table public.routines is 'Named ordered collections of exercises.';
comment on table public.routine_exercises is 'Membership and order of exercises inside a routine.';
comment on table public.workout_sessions is 'A single workout. routine_id is null for a session that did not start from a routine. duration_seconds is null until the session ends.';
comment on table public.workout_sets is 'Logged sets for one exercise during a session.';
comment on column public.daily_logs.type is 'App-defined day category, such as workout, rest, or cardio.';

-- ---------------------------------------------------------------------------
-- Indexes
-- Unique constraints already index their leading columns.
-- ---------------------------------------------------------------------------

create index exercises_user_id_idx on public.exercises (user_id);
create index routines_user_id_idx on public.routines (user_id);
create index routine_exercises_exercise_id_idx on public.routine_exercises (exercise_id);
create index workout_sessions_user_id_started_at_idx on public.workout_sessions (user_id, started_at desc);
create index workout_sessions_routine_id_idx on public.workout_sessions (routine_id);
create index workout_sets_exercise_id_idx on public.workout_sets (exercise_id);

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.exercises enable row level security;
alter table public.routines enable row level security;
alter table public.routine_exercises enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.workout_sets enable row level security;
alter table public.daily_logs enable row level security;

create policy exercises_select_own
  on public.exercises
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy exercises_insert_own
  on public.exercises
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy exercises_update_own
  on public.exercises
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy exercises_delete_own
  on public.exercises
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

create policy routines_select_own
  on public.routines
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy routines_insert_own
  on public.routines
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy routines_update_own
  on public.routines
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy routines_delete_own
  on public.routines
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

create policy routine_exercises_select_own
  on public.routine_exercises
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.routines
      where routines.id = routine_exercises.routine_id
        and routines.user_id = (select auth.uid())
    )
  );

create policy routine_exercises_insert_own
  on public.routine_exercises
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.routines
      where routines.id = routine_exercises.routine_id
        and routines.user_id = (select auth.uid())
    )
    and exists (
      select 1
      from public.exercises
      where exercises.id = routine_exercises.exercise_id
        and exercises.user_id = (select auth.uid())
    )
  );

create policy routine_exercises_update_own
  on public.routine_exercises
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.routines
      where routines.id = routine_exercises.routine_id
        and routines.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.routines
      where routines.id = routine_exercises.routine_id
        and routines.user_id = (select auth.uid())
    )
    and exists (
      select 1
      from public.exercises
      where exercises.id = routine_exercises.exercise_id
        and exercises.user_id = (select auth.uid())
    )
  );

create policy routine_exercises_delete_own
  on public.routine_exercises
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.routines
      where routines.id = routine_exercises.routine_id
        and routines.user_id = (select auth.uid())
    )
  );

create policy workout_sessions_select_own
  on public.workout_sessions
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy workout_sessions_insert_own
  on public.workout_sessions
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      routine_id is null
      or exists (
        select 1
        from public.routines
        where routines.id = workout_sessions.routine_id
          and routines.user_id = (select auth.uid())
      )
    )
  );

create policy workout_sessions_update_own
  on public.workout_sessions
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      routine_id is null
      or exists (
        select 1
        from public.routines
        where routines.id = workout_sessions.routine_id
          and routines.user_id = (select auth.uid())
      )
    )
  );

create policy workout_sessions_delete_own
  on public.workout_sessions
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

create policy workout_sets_select_own
  on public.workout_sets
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.workout_sessions
      where workout_sessions.id = workout_sets.session_id
        and workout_sessions.user_id = (select auth.uid())
    )
  );

create policy workout_sets_insert_own
  on public.workout_sets
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.workout_sessions
      where workout_sessions.id = workout_sets.session_id
        and workout_sessions.user_id = (select auth.uid())
    )
    and exists (
      select 1
      from public.exercises
      where exercises.id = workout_sets.exercise_id
        and exercises.user_id = (select auth.uid())
    )
  );

create policy workout_sets_update_own
  on public.workout_sets
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.workout_sessions
      where workout_sessions.id = workout_sets.session_id
        and workout_sessions.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.workout_sessions
      where workout_sessions.id = workout_sets.session_id
        and workout_sessions.user_id = (select auth.uid())
    )
    and exists (
      select 1
      from public.exercises
      where exercises.id = workout_sets.exercise_id
        and exercises.user_id = (select auth.uid())
    )
  );

create policy workout_sets_delete_own
  on public.workout_sets
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.workout_sessions
      where workout_sessions.id = workout_sets.session_id
        and workout_sessions.user_id = (select auth.uid())
    )
  );

create policy daily_logs_select_own
  on public.daily_logs
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy daily_logs_insert_own
  on public.daily_logs
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy daily_logs_update_own
  on public.daily_logs
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy daily_logs_delete_own
  on public.daily_logs
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- Supabase grants new public tables to anon through default privileges.
-- These tables are only reachable by the signed-in user, and RLS enforces that.
revoke all on table
  public.exercises,
  public.routines,
  public.routine_exercises,
  public.workout_sessions,
  public.workout_sets,
  public.daily_logs
from public, anon;

grant select, insert, update, delete on table
  public.exercises,
  public.routines,
  public.routine_exercises,
  public.workout_sessions,
  public.workout_sets,
  public.daily_logs
to authenticated;

commit;
