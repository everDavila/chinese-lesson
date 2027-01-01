-- «Pide tu clase» (BRIEF-PIDE-TU-CLASE.md): techo por alumno y tope de gasto propios.
--
-- - Lo que el alumno pide NO se guarda en ninguna tabla: solo cuántas veces pidió y cuánto costó.
-- - Tope aparte de los de Gramática, Corregir y Conversa: que uno se agote no apaga a los otros.
-- - Se reserva el peor caso ANTES de llamar y al terminar se cambia por el gasto real. El ajuste exige el token del
--   servidor (GRAMMAR_AI_SECRET; aquí va su huella): con la sesión de un alumno no se puede liberar gasto.

create table class_request_usage (
  student_id uuid not null references profiles on delete cascade,
  day date not null,
  calls int not null default 0,
  primary key (student_id, day)
);
alter table class_request_usage enable row level security;
revoke all on class_request_usage from anon, authenticated;

create table class_request_spend (
  day date primary key,
  -- Lo que cuenta para el tope: reservas en curso más gasto real de las terminadas.
  committed_usd numeric(10, 5) not null default 0,
  calls int not null default 0,
  prompt_tokens bigint not null default 0,
  completion_tokens bigint not null default 0,
  usd numeric(10, 5) not null default 0
);
alter table class_request_spend enable row level security;
revoke all on class_request_spend from anon, authenticated;

-- Reserva un pedido. Devuelve el día, o null si no hay sesión, si el alumno llegó a 20 en el día o si el gasto
-- comprometido pasaría de USD 1. Peor caso: dos llamadas de 4000 tokens de entrada (los 100 temas) y 250 de salida,
-- a la tarifa del código: 2 × 0,00209.
create or replace function public.class_request_reserve()
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  today date := (now() at time zone 'America/Lima')::date;
  worst constant numeric := 0.00418;
  used int;
begin
  if uid is null then
    return null;
  end if;
  insert into public.class_request_spend (day) values (today) on conflict (day) do nothing;
  -- La fila del día queda bloqueada hasta terminar: dos reservas a la vez no se saltan el tope.
  perform 1 from public.class_request_spend s where s.day = today and s.committed_usd + worst <= 1.00 for update;
  if not found then
    return null;
  end if;
  insert into public.class_request_usage as u (student_id, day, calls)
  values (uid, today, 1)
  on conflict (student_id, day) do update set calls = u.calls + 1 where u.calls < 20
  returning u.calls into used;
  if used is null then
    return null;
  end if;
  update public.class_request_spend s set committed_usd = s.committed_usd + worst where s.day = today;
  return today;
end;
$$;

-- Cambia la reserva por el gasto real. Solo el servidor (token).
create or replace function public.class_request_settle(p_secret text, p_day date, p_prompt_tokens int, p_completion_tokens int, p_usd numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_secret is null or encode(sha256(convert_to(p_secret, 'UTF8')), 'hex') <> '3bfb8ce8cfc4f49189434ae90d862332ac85e6974558c6b4048d65ea3c40228a' then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  update public.class_request_spend s set
    committed_usd = greatest(0, s.committed_usd - 0.00418 + greatest(0, p_usd)),
    calls = s.calls + 1,
    prompt_tokens = s.prompt_tokens + greatest(0, p_prompt_tokens),
    completion_tokens = s.completion_tokens + greatest(0, p_completion_tokens),
    usd = s.usd + greatest(0, p_usd)
  where s.day = p_day;
end;
$$;

revoke all on function public.class_request_reserve() from public, anon;
revoke all on function public.class_request_settle(text, date, int, int, numeric) from public, anon;
grant execute on function public.class_request_reserve() to authenticated;
grant execute on function public.class_request_settle(text, date, int, int, numeric) to authenticated;
