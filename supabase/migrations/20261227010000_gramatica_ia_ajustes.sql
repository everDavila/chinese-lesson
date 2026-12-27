-- Gramática con IA: ajustes de la revisión de seguridad y privacidad (2026-12-27), sobre
-- 20261227000000_gramatica_ia.sql (ya aplicada en hanzi-dev).
-- 1. El tope diario contaba solo las llamadas que terminaban bien: las fallidas, los reintentos y
--    las vencidas no sumaban, y con una inyección que hiciera fallar la respuesta el gasto quedaba
--    fuera del tope. Ahora grammar_ai_reserve reserva el peor caso (dos llamadas, con el reintento)
--    ANTES de llamar, y el tope mira lo reservado. El gasto real se anota aparte, al guardar.
-- 2. grammar_ai_lookup ya no cuenta «vista»: cualquiera con sesión podía inflar el contador que
--    ordena la lista del equipo. Lo cuenta grammar_ai_touch, con el token del servidor.
-- 3. Disputas: como mucho 20 al día por alumno (contadas en grammar_ai_usage, sin ligar la frase al alumno).
-- 4. El equipo puede borrar una frase guardada (p. ej. si trae un dato personal).

alter table grammar_ai_spend add column reserved_usd numeric(10, 5) not null default 0;
alter table grammar_ai_usage add column disputes int not null default 0;

create or replace function public.grammar_ai_reserve()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  today date := (now() at time zone 'America/Lima')::date;
  -- Peor caso de una reserva: dos llamadas (con el reintento) de ~700 tokens de entrada y 400 de
  -- salida con la tarifa de hora pico de deepseek-flash: 2 × 0,0009 USD.
  worst numeric := 0.0018;
  used int;
begin
  if uid is null then
    return false;
  end if;
  if coalesce((select s.reserved_usd from public.grammar_ai_spend s where s.day = today), 0) + worst > 1.00 then
    return false;
  end if;
  insert into public.grammar_ai_usage as u (student_id, day, calls)
  values (uid, today, 1)
  on conflict (student_id, day) do update set calls = u.calls + 1 where u.calls < 100
  returning u.calls into used;
  if used is null then
    return false;
  end if;
  insert into public.grammar_ai_spend as s (day, reserved_usd)
  values (today, worst)
  on conflict (day) do update set reserved_usd = s.reserved_usd + worst;
  return true;
end;
$$;

create or replace function public.grammar_ai_lookup(p_prompt text, p_answer text, p_hash text)
returns table (correct boolean, same_meaning boolean, explanation text, suggested text, status text)
language sql
stable
security definer
set search_path = ''
as $$
  select v.correct, v.same_meaning, v.explanation, v.suggested, v.status
    from public.grammar_ai_verdicts v
   where (select auth.uid()) is not null
     and v.prompt_id = p_prompt and v.answer = p_answer and v.prompt_hash = p_hash;
$$;

-- Cuenta que un veredicto guardado se volvió a servir. Solo el servidor (token).
create or replace function public.grammar_ai_touch(p_secret text, p_prompt text, p_answer text, p_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_secret is null or encode(sha256(convert_to(p_secret, 'UTF8')), 'hex') <> '3bfb8ce8cfc4f49189434ae90d862332ac85e6974558c6b4048d65ea3c40228a' then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  update public.grammar_ai_verdicts v
     set seen = v.seen + 1, last_seen_at = now()
   where v.prompt_id = p_prompt and v.answer = p_answer and v.prompt_hash = p_hash;
end;
$$;

create or replace function public.grammar_ai_dispute(p_prompt text, p_answer text, p_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  today date := (now() at time zone 'America/Lima')::date;
  n int;
begin
  if uid is null then
    return;
  end if;
  insert into public.grammar_ai_usage as u (student_id, day, disputes)
  values (uid, today, 1)
  on conflict (student_id, day) do update set disputes = u.disputes + 1 where u.disputes < 20
  returning u.disputes into n;
  if n is null then
    return;
  end if;
  update public.grammar_ai_verdicts v
     set disputes = v.disputes + 1,
         status = case when v.status = 'ai' then 'disputed' else v.status end
   where v.prompt_id = p_prompt and v.answer = p_answer and v.prompt_hash = p_hash;
end;
$$;

-- El gasto real (tokens y USD) se anota al guardar; lo reservado ya se contó en grammar_ai_reserve.
create or replace function public.grammar_ai_save(
  p_secret text, p_prompt text, p_answer text, p_hash text,
  p_correct boolean, p_same boolean, p_explanation text, p_suggested text, p_model text,
  p_prompt_tokens int, p_completion_tokens int, p_usd numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'America/Lima')::date;
begin
  if p_secret is null or encode(sha256(convert_to(p_secret, 'UTF8')), 'hex') <> '3bfb8ce8cfc4f49189434ae90d862332ac85e6974558c6b4048d65ea3c40228a' then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  if p_correct is not null and coalesce(p_explanation, '') <> '' then
    insert into public.grammar_ai_verdicts (prompt_id, answer, prompt_hash, correct, same_meaning, explanation, suggested, model)
    values (p_prompt, p_answer, p_hash, p_correct, p_same, p_explanation, coalesce(p_suggested, ''), coalesce(p_model, ''))
    on conflict (prompt_id, answer, prompt_hash) do nothing;
  end if;
  insert into public.grammar_ai_spend as s (day, calls, prompt_tokens, completion_tokens, usd)
  values (today, 1, greatest(0, p_prompt_tokens), greatest(0, p_completion_tokens), greatest(0, p_usd))
  on conflict (day) do update set
    calls = s.calls + 1,
    prompt_tokens = s.prompt_tokens + excluded.prompt_tokens,
    completion_tokens = s.completion_tokens + excluded.completion_tokens,
    usd = s.usd + excluded.usd;
end;
$$;

create or replace function public.grammar_ai_delete(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('teacher', 'reviewer', 'admin')) then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  delete from public.grammar_ai_verdicts v where v.id = p_id;
end;
$$;

revoke all on function public.grammar_ai_touch(text, text, text, text) from public, anon;
revoke all on function public.grammar_ai_delete(bigint) from public, anon;
revoke all on function public.grammar_ai_lookup(text, text, text) from public, anon;
grant execute on function public.grammar_ai_touch(text, text, text, text) to authenticated;
grant execute on function public.grammar_ai_delete(bigint) to authenticated;
grant execute on function public.grammar_ai_lookup(text, text, text) to authenticated;
