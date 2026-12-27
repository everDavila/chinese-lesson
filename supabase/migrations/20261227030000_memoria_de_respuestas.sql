-- Memoria de respuestas (BRIEF-CLASE-DE-HOY.md, pieza 1): qué se preguntó, qué respondió el alumno a
-- la primera y qué tipo de error fue. La usan «Lo que te cuesta» y, más adelante, «Clase de hoy».
--
-- Va aparte de student_events a propósito: allí dos aciertos seguidos cuentan como palabra dominada
-- (student_home_stats) y un acierto entre tres opciones no lo es. Esta tabla no mueve el repaso
-- espaciado, la racha ni ninguna cifra anterior.
--
-- - sense_id: la palabra; item: la consigna de Gramática, que no parte de una palabra. Uno de los dos.
-- - session_id sin llave foránea: la respuesta puede llegar antes que su sesión (cola sin conexión).
-- - Nunca se guarda la frase escrita en Gramática, solo la consigna y el tipo de error.
-- - Solo se inserta y se lee lo propio. Los valores coinciden con src/lib/answer-memory.ts.

create table student_answers (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null default auth.uid() references profiles on delete cascade,
  session_id uuid,
  exercise text not null check (exercise in ('emparejar', 'tonos', 'escuchar', 'completar', 'elegir', 'pinyin', 'sonidos', 'ordenar', 'gramatica')),
  sense_id uuid references senses on delete cascade,
  item text check (char_length(item) between 1 and 60),
  hit boolean not null,
  error_kind text check (error_kind in ('word', 'sound', 'tone', 'syllable', 'order', 'missing_piece', 'typical', 'meaning', 'incorrect', 'gave_up')),
  chosen_sense uuid references senses on delete set null,
  chosen text check (char_length(chosen) between 1 and 80),
  expected text check (char_length(expected) between 1 and 80),
  ms_total integer check (ms_total >= 0),
  at timestamptz not null default now(),
  check (sense_id is not null or item is not null),
  check (hit = (error_kind is null))
);

create index student_answers_student_at_idx on student_answers (student_id, at desc);
create index student_answers_sense_idx on student_answers (sense_id);
create index student_answers_chosen_idx on student_answers (chosen_sense) where chosen_sense is not null;

alter table student_answers enable row level security;

create policy "leer respuestas propias" on student_answers for select to authenticated
  using (student_id = (select auth.uid()));
create policy "crear respuestas propias" on student_answers for insert to authenticated
  with check (student_id = (select auth.uid()));

revoke all on student_answers from anon, authenticated;
grant select on student_answers to authenticated;
-- student_id no está: lo pone la base.
grant insert (id, session_id, exercise, sense_id, item, hit, error_kind, chosen_sense, chosen, expected, ms_total, at) on student_answers to authenticated;
