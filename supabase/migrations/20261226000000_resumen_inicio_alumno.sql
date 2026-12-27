-- Las cuatro cifras del inicio del alumno, calculadas en la base: palabras practicadas,
-- palabras que ya sabe (sus dos últimos intentos, correctos), palabras que le cuestan
-- (falló alguna vez y el último intento no fue correcto, o falla más de la mitad) y
-- minutos activos de la semana. Antes la app traía hasta 2 000 eventos con su palabra
-- para contar eso en cada visita al inicio. Mismas reglas y misma ventana (los 2 000
-- eventos más recientes) que getStudentStats, para que el inicio y el perfil coincidan.
-- security invoker: las políticas de RLS siguen mandando; el filtro por auth.uid() es
-- para que use los índices (student_id, at).
create or replace function student_home_stats()
returns table (
  words_practiced int,
  words_known int,
  hard_count int,
  week_active_ms bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with ev as (
    select e.sense_id, e.outcome, row_number() over (order by e.at desc) as rn
    from public.student_events e
    where e.student_id = (select auth.uid())
    order by e.at desc
    limit 2000
  ),
  per as (
    select
      sense_id,
      count(*) as n,
      count(*) filter (where outcome in ('wrong', 'gave_up')) as wrong,
      (array_agg(outcome order by rn))[1] as last1,
      (array_agg(outcome order by rn))[2] as last2
    from ev
    group by sense_id
  )
  select
    (select count(*) from per)::int,
    (select count(*) from per where n >= 2 and last1 = 'correct' and last2 = 'correct')::int,
    (select count(*) from per where wrong > 0 and (last1 <> 'correct' or wrong::numeric / n > 0.5))::int,
    (select coalesce(sum(s.active_ms), 0) from public.student_sessions s
      where s.student_id = (select auth.uid()) and s.started_at >= now() - interval '7 days')::bigint;
$$;

-- Solo alumnos con sesión (sin sesión devolvería ceros, pero no hay por qué exponerla).
revoke execute on function student_home_stats() from public, anon;
grant execute on function student_home_stats() to authenticated;
