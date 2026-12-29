-- Mazos del alumno (2026-12-28): listas de palabras con nombre, hechas desde el
-- rastreador HSK («Guardar» en la selección) y practicadas desde Aprende. Son
-- del propio alumno; RLS por auth.uid(), igual que el resto de student_*.
-- Topes en la base y no solo en la app, porque la API REST deja insertar directo:
-- 30 mazos por alumno y 60 palabras por mazo (lo que cabe en una práctica).

create table student_decks (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null default auth.uid() references profiles on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index student_decks_student_idx on student_decks (student_id, created_at);

create table student_deck_words (
  deck_id uuid not null references student_decks on delete cascade,
  sense_id uuid not null references senses on delete cascade,
  added_at timestamptz not null default now(),
  primary key (deck_id, sense_id)
);

create function student_decks_limit() returns trigger
language plpgsql set search_path = public as $$
begin
  if (select count(*) from student_decks where student_id = new.student_id) >= 30 then
    raise exception 'Tope de 30 mazos por alumno' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger student_decks_limit before insert on student_decks
  for each row execute function student_decks_limit();

create function student_deck_words_limit() returns trigger
language plpgsql set search_path = public as $$
begin
  if (select count(*) from student_deck_words where deck_id = new.deck_id) >= 60 then
    raise exception 'Tope de 60 palabras por mazo' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger student_deck_words_limit before insert on student_deck_words
  for each row execute function student_deck_words_limit();

alter table student_decks enable row level security;
alter table student_deck_words enable row level security;

create policy "mazos propios" on student_decks for all to authenticated
  using (student_id = (select auth.uid())) with check (student_id = (select auth.uid()));
create policy "palabras de mazos propios" on student_deck_words for all to authenticated
  using (exists (select 1 from student_decks d where d.id = deck_id and d.student_id = (select auth.uid())))
  with check (exists (select 1 from student_decks d where d.id = deck_id and d.student_id = (select auth.uid())));

revoke all on student_decks, student_deck_words from anon;
revoke all on student_decks, student_deck_words from authenticated;
grant select, insert, update, delete on student_decks, student_deck_words to authenticated;
revoke all on function student_decks_limit(), student_deck_words_limit() from public, anon, authenticated;
