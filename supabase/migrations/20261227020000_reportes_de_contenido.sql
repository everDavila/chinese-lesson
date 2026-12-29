-- «Reportar» en las prácticas (design/practicar/DIRECCION-VISUAL.md, panel de abajo): el alumno
-- marca una pregunta que cree mal y el equipo la revisa. Cada reporte guarda solo lo que se vio en
-- pantalla (ejercicio, ítem, pregunta, respuesta correcta, lo que respondió y si acertó), el motivo,
-- un comentario opcional, quién lo mandó (user_id) y cuándo. Sin correo ni nombre.
--
-- Seguridad:
-- - El alumno solo inserta los suyos: user_id lo pone la base (auth.uid()) y la política lo exige.
--   No lee ninguno, tampoco los suyos (no hace falta y así no hay qué filtrar).
-- - Techo de abuso: 30 reportes por alumno al día (hora de Lima), en la misma política.
-- - El equipo (docente, revisor, admin) lee la lista y marca «Resuelto» con content_report_resolve.
--   Nadie edita ni borra un reporte directamente.
-- Los valores y largos coinciden con src/lib/content-report.ts.

create table content_reports (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references profiles on delete cascade,
  exercise text not null check (exercise in ('elegir', 'completar', 'oir', 'pinyin', 'tonos', 'ordenar', 'sonidos', 'gramatica')),
  item_id text not null check (char_length(item_id) between 1 and 80),
  question text not null check (char_length(question) between 1 and 300),
  expected text not null default '' check (char_length(expected) <= 300),
  answer text not null default '' check (char_length(answer) <= 300),
  correct boolean not null,
  reason text not null check (reason in ('wrong_answer', 'also_valid', 'bad_question', 'other')),
  comment text not null default '' check (char_length(comment) <= 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references profiles on delete set null
);

create index content_reports_user_day on content_reports (user_id, created_at);
create index content_reports_pending on content_reports (created_at) where resolved_at is null;

alter table content_reports enable row level security;

-- Cuántos reportes mandó hoy (hora de Lima) quien llama. security definer: el alumno no puede leer
-- la tabla, así que la cuenta no se puede hacer con sus permisos.
create or replace function public.content_reports_today()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int
    from public.content_reports r
   where r.user_id = (select auth.uid())
     and r.created_at >= ((now() at time zone 'America/Lima')::date::timestamp at time zone 'America/Lima');
$$;

create policy "el alumno manda sus reportes, hasta 30 al día" on content_reports for insert to authenticated
  with check (user_id = (select auth.uid()) and public.content_reports_today() < 30);

create policy "el equipo lee los reportes" on content_reports for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('teacher', 'reviewer', 'admin')));

-- Marca un reporte como resuelto (queda firmado). Solo el equipo.
create or replace function public.content_report_resolve(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if not exists (select 1 from public.profiles p where p.id = uid and p.role in ('teacher', 'reviewer', 'admin')) then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  update public.content_reports r
     set resolved_at = now(), resolved_by = uid
   where r.id = p_id and r.resolved_at is null;
end;
$$;

-- Columnas que el alumno puede escribir: user_id no está (lo pone el default) y tampoco lo de resolver.
revoke all on content_reports from anon, authenticated;
grant insert (exercise, item_id, question, expected, answer, correct, reason, comment) on content_reports to authenticated;
grant select on content_reports to authenticated;

-- Supabase concede EXECUTE a anon y authenticated por defecto: se cierra y se abre solo a authenticated.
revoke all on function public.content_reports_today() from public, anon;
revoke all on function public.content_report_resolve(bigint) from public, anon;
grant execute on function public.content_reports_today() to authenticated;
grant execute on function public.content_report_resolve(bigint) to authenticated;
