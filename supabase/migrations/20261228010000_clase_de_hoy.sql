-- «Clase de hoy» (BRIEF-CLASE-DE-HOY.md, pieza 2), piloto en /lab/clase: la clase del día con su plan
-- ya decidido, los ajustes del alumno y a qué clase pertenece cada respuesta.
--
-- - El plan se guarda al empezar: si se recalculara, al recargar cambiaría a mitad de clase. Son ids de
--   palabras y de ejercicios, dos o tres frases que explican la decisión y ningún texto del alumno.
-- - Una sola clase abierta por día (hora de Lima). La de ayer se queda como estaba: no se arrastra.
-- - El alumno solo mueve por dónde va: el día, los minutos y el plan no se editan.

create table student_classes (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null default auth.uid() references profiles on delete cascade,
  day date not null default (now() at time zone 'America/Lima')::date,
  minutes smallint not null check (minutes in (15, 30, 60)),
  plan jsonb not null check (jsonb_typeof(plan) = 'object' and octet_length(plan::text) <= 40000),
  -- Cuántos bloques van hechos; el que toca es plan.blocks[block].
  block smallint not null default 0 check (block between 0 and 20),
  active_ms integer not null default 0 check (active_ms between 0 and 86400000),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create unique index student_classes_open_idx on student_classes (student_id, day) where finished_at is null;
create index student_classes_student_idx on student_classes (student_id, created_at desc);

alter table student_classes enable row level security;
create policy "leer clases propias" on student_classes for select to authenticated
  using (student_id = (select auth.uid()));
create policy "empezar clases propias" on student_classes for insert to authenticated
  with check (student_id = (select auth.uid()));
create policy "avanzar clases propias" on student_classes for update to authenticated
  using (student_id = (select auth.uid())) with check (student_id = (select auth.uid()));

revoke all on student_classes from anon, authenticated;
grant select on student_classes to authenticated;
-- student_id y day no están: los pone la base.
grant insert (minutes, plan) on student_classes to authenticated;
grant update (block, active_ms, finished_at) on student_classes to authenticated;

-- Minutos por clase y desde qué nivel empezar. Sin nivel, todavía no se le ha preguntado.
alter table student_settings
  add column class_minutes smallint not null default 30 check (class_minutes in (15, 30, 60)),
  add column start_level smallint check (start_level between 1 and 3);

-- En qué clase se dio cada respuesta (nulo fuera de una clase).
alter table student_answers add column class_id uuid references student_classes on delete set null;
create index student_answers_class_idx on student_answers (class_id) where class_id is not null;
grant insert (class_id) on student_answers to authenticated;

-- La llave foránea no mira de quién es la clase: lo mira la política.
drop policy "crear respuestas propias" on student_answers;
create policy "crear respuestas propias" on student_answers for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and (class_id is null or exists (select 1 from student_classes c where c.id = class_id and c.student_id = (select auth.uid())))
  );
