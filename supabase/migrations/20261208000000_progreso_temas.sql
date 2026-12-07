-- Avance del alumno en cada tema (colecciones del sistema), calculado en la base:
-- cuántas palabras distintas tiene, cuántas domina y cuántas lleva en progreso en
-- «reconocer», cuándo fue su última actividad y el nivel HSK 3.0 medio (la
-- dificultad). Antes la app traía todas las palabras de todos los temas para
-- contarlas. security invoker: las políticas de RLS siguen mandando, y el
-- estado de palabras solo cuenta el del propio alumno.
create or replace function student_theme_progress()
returns table (
  collection_id uuid,
  words int,
  mastered int,
  in_progress int,
  last_at timestamptz,
  avg_level numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with items as (
    select distinct c.id as collection_id, li.sense_id
    from public.collections c
    join public.lessons l on l.collection_id = c.id and l.archived_at is null
    join public.lesson_items li on li.lesson_id = l.id
    where c.owner_id is null
  )
  select
    i.collection_id,
    count(*)::int as words,
    (count(*) filter (where s.stage = 'mastered'))::int as mastered,
    (count(*) filter (where s.stage in ('seen', 'fragile')))::int as in_progress,
    max(s.updated_at) as last_at,
    avg(lv.level)::numeric as avg_level
  from items i
  left join public.student_word_state s
    on s.sense_id = i.sense_id and s.skill = 'recognize' and s.student_id = (select auth.uid())
  left join lateral (
    select min(wl.level) as level
    from public.word_levels wl
    where wl.sense_id = i.sense_id and wl.standard = 'hsk-3.0'
  ) lv on true
  group by i.collection_id;
$$;

grant execute on function student_theme_progress() to authenticated;
