-- «Preguntar en la ficha» (BRIEF-PREGUNTAR-IA.md): respuestas de la IA compartidas entre todos, techo por
-- alumno y tope de gasto propios, y el ejercicio admitido en los reportes.
--
-- - Se guarda la pregunta con su respuesta para no pagar dos veces lo mismo, SIN quién la hizo.
-- - Tope aparte de los de Gramática y Corregir: que uno se agote no apaga a los otros.
-- - Se reserva el peor caso ANTES de llamar y al terminar se cambia por el gasto real. Guardar y ajustar
--   exigen el token del servidor (GRAMMAR_AI_SECRET; aquí va su huella): un alumno no puede escribir
--   respuestas falsas para otros ni liberar gasto.

alter table content_reports drop constraint content_reports_exercise_check;
alter table content_reports add constraint content_reports_exercise_check
  check (exercise in ('elegir', 'completar', 'oir', 'pinyin', 'tonos', 'ordenar', 'sonidos', 'gramatica', 'corregir', 'preguntar'));

create table word_question_answers (
  -- Huella de la palabra tal como la vio la IA más la pregunta normalizada.
  key text primary key check (char_length(key) = 64),
  source_order int not null check (source_order between 1 and 1000),
  question text not null check (char_length(question) between 1 and 200),
  answer jsonb not null check (pg_column_size(answer) < 6000),
  model text not null default '' check (char_length(model) <= 60),
  created_at timestamptz not null default now()
);
alter table word_question_answers enable row level security;
create policy "el equipo lee las preguntas de la ficha" on word_question_answers for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('teacher', 'reviewer', 'admin')));
-- Una respuesta mala se borra y la siguiente vez se vuelve a preguntar.
create policy "el equipo borra respuestas malas" on word_question_answers for delete to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('teacher', 'reviewer', 'admin')));
revoke all on word_question_answers from anon, authenticated;
grant select, delete on word_question_answers to authenticated;

create table word_question_usage (
  student_id uuid not null references profiles on delete cascade,
  day date not null,
  calls int not null default 0,
  primary key (student_id, day)
);
alter table word_question_usage enable row level security;
revoke all on word_question_usage from anon, authenticated;

create table word_question_spend (
  day date primary key,
  -- Lo que cuenta para el tope: reservas en curso más gasto real de las terminadas.
  committed_usd numeric(10, 5) not null default 0,
  calls int not null default 0,
  prompt_tokens bigint not null default 0,
  completion_tokens bigint not null default 0,
  usd numeric(10, 5) not null default 0
);
alter table word_question_spend enable row level security;
revoke all on word_question_spend from anon, authenticated;

create or replace function public.word_question_lookup(p_key text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select a.answer from public.word_question_answers a where (select auth.uid()) is not null and a.key = p_key;
$$;

-- Reserva una pregunta nueva. Devuelve el día, o null si no hay sesión, si el alumno llegó a 40 en el
-- día o si el gasto comprometido pasaría de USD 1. Peor caso: dos llamadas de ~900 tokens de
-- entrada, una razonando (2500 de salida, 0,00370) y otra rápida (500, 0,00106), a la tarifa del código.
create or replace function public.word_question_reserve()
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  today date := (now() at time zone 'America/Lima')::date;
  worst constant numeric := 0.00476;
  used int;
begin
  if uid is null then
    return null;
  end if;
  insert into public.word_question_spend (day) values (today) on conflict (day) do nothing;
  -- La fila del día queda bloqueada hasta terminar: dos reservas a la vez no se saltan el tope.
  perform 1 from public.word_question_spend s where s.day = today and s.committed_usd + worst <= 1.00 for update;
  if not found then
    return null;
  end if;
  insert into public.word_question_usage as u (student_id, day, calls)
  values (uid, today, 1)
  on conflict (student_id, day) do update set calls = u.calls + 1 where u.calls < 40
  returning u.calls into used;
  if used is null then
    return null;
  end if;
  update public.word_question_spend s set committed_usd = s.committed_usd + worst where s.day = today;
  return today;
end;
$$;

-- Cambia la reserva por el gasto real y, si hubo respuesta útil, la guarda para todos. Solo el servidor.
create or replace function public.word_question_settle(
  p_secret text, p_day date, p_prompt_tokens int, p_completion_tokens int, p_usd numeric,
  p_key text, p_source_order int, p_question text, p_answer jsonb, p_model text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_secret is null or encode(sha256(convert_to(p_secret, 'UTF8')), 'hex') <> '3bfb8ce8cfc4f49189434ae90d862332ac85e6974558c6b4048d65ea3c40228a' then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  update public.word_question_spend s set
    committed_usd = greatest(0, s.committed_usd - 0.00476 + greatest(0, p_usd)),
    calls = s.calls + 1,
    prompt_tokens = s.prompt_tokens + greatest(0, p_prompt_tokens),
    completion_tokens = s.completion_tokens + greatest(0, p_completion_tokens),
    usd = s.usd + greatest(0, p_usd)
  where s.day = p_day;
  if p_answer is not null then
    insert into public.word_question_answers (key, source_order, question, answer, model)
    values (p_key, p_source_order, p_question, p_answer, coalesce(p_model, ''))
    on conflict (key) do nothing;
  end if;
end;
$$;

revoke all on function public.word_question_lookup(text) from public, anon;
revoke all on function public.word_question_reserve() from public, anon;
revoke all on function public.word_question_settle(text, date, int, int, numeric, text, int, text, jsonb, text) from public, anon;
grant execute on function public.word_question_lookup(text) to authenticated;
grant execute on function public.word_question_reserve() to authenticated;
grant execute on function public.word_question_settle(text, date, int, int, numeric, text, int, text, jsonb, text) to authenticated;
