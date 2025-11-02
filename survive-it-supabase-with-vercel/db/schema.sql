
-- Enable extensions
create extension if not exists "uuid-ossp";
create extension if not exists pgcrypto;

-- Profiles
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text check (role in ('admin','teacher','student')) default 'student',
  created_at timestamptz default now()
);

-- Classes & enrollments
create table if not exists classes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  name text not null,
  code text unique not null,
  created_at timestamptz default now()
);

create table if not exists enrollments (
  class_id uuid references classes(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (class_id, user_id)
);

-- Question bank
create table if not exists question_bank (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  type text check (type in ('mcq','saq')) not null,
  stem text not null,
  explanation text,
  tags text,
  created_at timestamptz default now()
);

create table if not exists question_choices (
  id uuid primary key default gen_random_uuid(),
  question_id uuid references question_bank(id) on delete cascade,
  text text not null,
  is_correct boolean default false
);

create table if not exists question_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid references question_bank(id) on delete cascade,
  text text not null
);

-- Quizzes & items
create table if not exists quizzes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  title text not null,
  description text,
  duration int not null default 20,
  attempts int not null default 1,
  feedback_mode text check (feedback_mode in ('immediate','after')) default 'immediate',
  created_at timestamptz default now()
);

create table if not exists quiz_items (
  quiz_id uuid references quizzes(id) on delete cascade,
  question_id uuid references question_bank(id) on delete cascade,
  position int,
  primary key (quiz_id, question_id)
);

-- Assignments
create table if not exists assignments (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid references quizzes(id) on delete cascade,
  class_id uuid references classes(id) on delete cascade,
  title text not null,
  open_at timestamptz not null,
  close_at timestamptz not null,
  password text
);

-- Attempts
create table if not exists attempts (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid references assignments(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  student_name text,
  started_at timestamptz default now(),
  submitted_at timestamptz,
  score numeric,
  duration_sec int not null
);

create table if not exists attempt_items (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid references attempts(id) on delete cascade,
  question_id uuid references question_bank(id) on delete cascade,
  answer_text text,
  answer_index int,
  is_correct boolean,
  created_at timestamptz default now()
);

-- Views for convenience
create or replace view attempts_view as
select a.id, a.assignment_id, a.user_id, a.student_name, a.started_at, a.submitted_at, a.score, asg.title as assignment_title
from attempts a
join assignments asg on asg.id = a.assignment_id;

create or replace view available_assignments as
select asg.id as assignment_id,
       asg.title as assignment_title,
       c.code as class_code,
       asg.open_at, asg.close_at
from assignments asg
join classes c on c.id = asg.class_id
where now() between asg.open_at and asg.close_at;

-- RPC: create class (idempotent by name -> code)
create or replace function create_or_get_class(cname text)
returns classes
language plpgsql
security definer
as $$
declare
  c classes;
begin
  select * into c from classes where name = cname and owner_id = auth.uid();
  if not found then
    insert into classes (owner_id, name, code)
    values (auth.uid(), cname, substring(md5(random()::text) for 8))
    returning * into c;
  end if;
  return c;
end $$;

-- RPC: insert question with children (choices or answers)
create or replace function insert_question_with_children(payload jsonb)
returns question_bank
language plpgsql
security definer
as $$
declare
  q question_bank;
  ch jsonb;
begin
  insert into question_bank (owner_id, type, stem, explanation, tags)
  values (
    coalesce((payload->>'owner_id')::uuid, auth.uid()),
    (payload->>'type')::text,
    (payload->>'stem')::text,
    (payload->>'explanation')::text,
    (payload->>'tags')::text
  )
  returning * into q;

  if (payload->>'type') = 'mcq' then
    for ch in select * from jsonb_array_elements(payload->'choices')
    loop
      insert into question_choices(question_id, text, is_correct)
      values (q.id, (ch->>'text')::text, (ch->>'is_correct')::boolean);
    end loop;
  else
    for ch in select * from jsonb_array_elements(payload->'answers')
    loop
      insert into question_answers(question_id, text)
      values (q.id, (ch->>'text')::text);
    end loop;
  end if;

  return q;
end $$;

-- RPC: create quiz with items
create or replace function create_quiz_with_items(payload jsonb)
returns quizzes
language plpgsql
security definer
as $$
declare
  q quizzes;
  id uuid;
  i int := 0;
begin
  insert into quizzes (owner_id, title, description, duration, attempts, feedback_mode)
  values (
    coalesce((payload->>'owner_id')::uuid, auth.uid()),
    payload->>'title', payload->>'desc',
    (payload->>'duration')::int,
    (payload->>'attempts')::int,
    payload->>'feedback_mode'
  ) returning * into q;

  for id in select (jsonb_array_elements_text(payload->'item_ids'))::uuid
  loop
    insert into quiz_items (quiz_id, question_id, position) values (q.id, id, i);
    i := i + 1;
  end loop;

  return q;
end $$;

-- RPC: start attempt
create or replace function start_attempt(assignment_id uuid)
returns jsonb
language plpgsql
security definer
as $$
declare
  a assignments;
  q quizzes;
  dur int;
  att attempts;
  rec jsonb;
begin
  select * into a from assignments where id = start_attempt.assignment_id;
  if not found then raise exception 'Assignment not found'; end if;

  select * into q from quizzes where id = a.quiz_id;
  dur := q.duration * 60;

  insert into attempts (assignment_id, user_id, student_name, duration_sec)
  values (a.id, auth.uid(), (select full_name from profiles where id = auth.uid()), dur)
  returning * into att;

  -- build items payload
  select jsonb_agg(jsonb_build_object(
    'question_id', qb.id,
    'type', qb.type,
    'stem', qb.stem,
    'choices', (select jsonb_agg(jsonb_build_object('text', qc.text)) from question_choices qc where qc.question_id = qb.id)
  ))
  into rec
  from quiz_items qi
  join question_bank qb on qb.id = qi.question_id
  where qi.quiz_id = q.id
  order by qi.position;

  return jsonb_build_object(
    'id', att.id,
    'duration_sec', att.duration_sec,
    'items', rec
  );
end $$;

-- RPC: answer MCQ
create or replace function answer_mcq(attempt_id uuid, question_id uuid, choice_index int)
returns jsonb
language plpgsql
security definer
as $$
declare
  ok boolean := false;
begin
  select is_correct into ok from question_choices
  where question_id = answer_mcq.question_id
  order by id asc
  offset choice_index limit 1;

  insert into attempt_items (attempt_id, question_id, answer_index, is_correct)
  values (attempt_id, question_id, choice_index, ok)
  on conflict (id) do nothing;

  return jsonb_build_object('is_correct', ok);
end $$;

-- RPC: answer SAQ (keyword contains)
create or replace function answer_saq(attempt_id uuid, question_id uuid, text text)
returns jsonb
language plpgsql
security definer
as $$
declare
  ok boolean := false;
begin
  select exists (
    select 1 from question_answers where question_id = answer_saq.question_id
    and lower(answer_saq.text) like '%' || lower(question_answers.text) || '%'
  ) into ok;

  insert into attempt_items (attempt_id, question_id, answer_text, is_correct)
  values (attempt_id, question_id, text, ok);

  return jsonb_build_object('is_correct', ok);
end $$;

-- RPC: submit attempt (compute score)
create or replace function submit_attempt(attempt_id uuid)
returns attempts
language plpgsql
security definer
as $$
declare
  total int;
  correct int;
  at attempts;
begin
  select count(*) into total from attempt_items where attempt_id = submit_attempt.attempt_id;
  select count(*) into correct from attempt_items where attempt_id = submit_attempt.attempt_id and is_correct = true;
  update attempts set submitted_at = now(), score = case when total=0 then 0 else correct::numeric/total end
  where id = submit_attempt.attempt_id
  returning * into at;
  return at;
end $$;
