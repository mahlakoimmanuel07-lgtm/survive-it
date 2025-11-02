
alter table profiles enable row level security;
alter table classes enable row level security;
alter table enrollments enable row level security;
alter table question_bank enable row level security;
alter table question_choices enable row level security;
alter table question_answers enable row level security;
alter table quizzes enable row level security;
alter table quiz_items enable row level security;
alter table assignments enable row level security;
alter table attempts enable row level security;
alter table attempt_items enable row level security;

-- Profiles
create policy "own profile" on profiles for select using ( id = auth.uid() );
create policy "update own profile" on profiles for update using ( id = auth.uid() );
create policy "insert own profile" on profiles for insert with check ( id = auth.uid() );

-- Classes (teachers can see their classes; students can see classes they are enrolled in)
create policy "teacher own classes" on classes for all using ( owner_id = auth.uid() ) with check ( owner_id = auth.uid() );
create policy "student see classes enrolled" on classes for select using ( exists (select 1 from enrollments e where e.class_id = classes.id and e.user_id = auth.uid()) );

-- Enrollments
create policy "insert self enrollment" on enrollments for insert with check ( user_id = auth.uid() );
create policy "view my enrollments" on enrollments for select using ( user_id = auth.uid() or exists (select 1 from classes c where c.id = enrollments.class_id and c.owner_id = auth.uid()) );

-- Question bank (owned by teacher)
create policy "teacher owns questions" on question_bank for all using ( owner_id = auth.uid() ) with check ( owner_id = auth.uid() );
create policy "choices view by owner" on question_choices for select using ( exists (select 1 from question_bank qb where qb.id = question_choices.question_id and qb.owner_id = auth.uid()) );
create policy "answers view by owner" on question_answers for select using ( exists (select 1 from question_bank qb where qb.id = question_answers.question_id and qb.owner_id = auth.uid()) );

-- Quizzes
create policy "teacher owns quizzes" on quizzes for all using ( owner_id = auth.uid() ) with check ( owner_id = auth.uid() );
create policy "teacher owns quiz_items" on quiz_items for all using ( exists (select 1 from quizzes q where q.id = quiz_items.quiz_id and q.owner_id = auth.uid()) ) with check ( exists (select 1 from quizzes q where q.id = quiz_items.quiz_id and q.owner_id = auth.uid()) );

-- Assignments (teacher can manage, students can view only their class)
create policy "teacher manage assignments" on assignments for all using ( exists (select 1 from quizzes q where q.id = assignments.quiz_id and q.owner_id = auth.uid()) ) with check ( exists (select 1 from quizzes q where q.id = assignments.quiz_id and q.owner_id = auth.uid()) );
create policy "student view assignments" on assignments for select using ( exists (select 1 from classes c join enrollments e on e.class_id = c.id where assignments.class_id = c.id and e.user_id = auth.uid()) );

-- Attempts (student create & view own, teacher view class attempts)
create policy "student own attempts" on attempts for all using ( user_id = auth.uid() ) with check ( user_id = auth.uid() );
create policy "teacher view attempts in class" on attempts for select using (
  exists (
    select 1 from assignments asg
    join quizzes q on q.id = asg.quiz_id
    join classes c on c.id = asg.class_id
    where asg.id = attempts.assignment_id and q.owner_id = auth.uid()
  )
);

-- Attempt items
create policy "student own attempt items" on attempt_items for all using ( exists (select 1 from attempts a where a.id = attempt_items.attempt_id and a.user_id = auth.uid()) ) with check ( exists (select 1 from attempts a where a.id = attempt_items.attempt_id and a.user_id = auth.uid()) );

