-- Gramática con IA (BRIEF-GRAMATICA-IA.md): caché compartido de los veredictos de la IA sobre
-- frases que no están en la base, techo diario por alumno y gasto diario global.
--
-- Seguridad: Vercel no lleva la clave secreta de Supabase; el servidor escribe con la sesión del
-- usuario. Si el caché se escribiera con la sesión del alumno, cualquiera podría guardar un
-- veredicto falso que les saldría a todos. Por eso la única vía de escritura de veredictos es
-- grammar_ai_save, que exige el token del servidor (GRAMMAR_AI_SECRET, solo en el servidor):
-- aquí va su huella SHA-256, no el token.
-- Las frases se guardan sin datos del alumno. El techo por alumno va en otra tabla, sin frases.

create table grammar_ai_verdicts (
  id bigint generated always as identity primary key,
  prompt_id text not null check (char_length(prompt_id) between 1 and 60),
  answer text not null check (char_length(answer) between 1 and 40),
  prompt_hash text not null check (char_length(prompt_hash) between 1 and 64),
  correct boolean not null,
  same_meaning boolean not null,
  explanation text not null check (char_length(explanation) between 1 and 600),
  suggested text not null default '' check (char_length(suggested) <= 80),
  model text not null default '' check (char_length(model) <= 60),
  -- ai: lo dijo la IA · disputed: alguien no estuvo de acuerdo · confirmed / corrected: lo revisó el equipo.
  status text not null default 'ai' check (status in ('ai', 'disputed', 'confirmed', 'corrected')),
  seen int not null default 1,
  disputes int not null default 0,
  reviewed_by uuid references profiles on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (prompt_id, answer, prompt_hash)
);

alter table grammar_ai_verdicts enable row level security;

-- El equipo (docente, revisor, admin) lee la lista para revisarla. Nadie escribe directo.
create policy "el equipo lee los veredictos de gramática" on grammar_ai_verdicts for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('teacher', 'reviewer', 'admin')));

revoke all on grammar_ai_verdicts from anon, authenticated;
grant select on grammar_ai_verdicts to authenticated;

-- Llamadas a la IA por alumno y día (hora de Lima). Sin frases.
create table grammar_ai_usage (
  student_id uuid not null references profiles on delete cascade,
  day date not null,
  calls int not null default 0,
  primary key (student_id, day)
);
alter table grammar_ai_usage enable row level security;
revoke all on grammar_ai_usage from anon, authenticated;

-- Gasto global por día: lo que lleva el tope diario.
create table grammar_ai_spend (
  day date primary key,
  calls int not null default 0,
  prompt_tokens bigint not null default 0,
  completion_tokens bigint not null default 0,
  usd numeric(10, 5) not null default 0
);
alter table grammar_ai_spend enable row level security;
revoke all on grammar_ai_spend from anon, authenticated;

-- Busca un veredicto guardado (y cuenta que se volvió a ver). Solo con sesión.
create or replace function public.grammar_ai_lookup(p_prompt text, p_answer text, p_hash text)
returns table (correct boolean, same_meaning boolean, explanation text, suggested text, status text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return;
  end if;
  return query
    update public.grammar_ai_verdicts v
       set seen = v.seen + 1, last_seen_at = now()
     where v.prompt_id = p_prompt and v.answer = p_answer and v.prompt_hash = p_hash
    returning v.correct, v.same_meaning, v.explanation, v.suggested, v.status;
end;
$$;

-- Reserva una llamada: false si no hay sesión, si el alumno llegó a su techo (100 al día) o si el
-- gasto del día llegó al tope (USD 1). Gastar el propio techo no daña a nadie más.
create or replace function public.grammar_ai_reserve()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  today date := (now() at time zone 'America/Lima')::date;
  used int;
begin
  if uid is null then
    return false;
  end if;
  if coalesce((select s.usd from public.grammar_ai_spend s where s.day = today), 0) >= 1.00 then
    return false;
  end if;
  insert into public.grammar_ai_usage as u (student_id, day, calls)
  values (uid, today, 1)
  on conflict (student_id, day) do update set calls = u.calls + 1 where u.calls < 100
  returning u.calls into used;
  return used is not null;
end;
$$;

-- Guarda un veredicto de la IA y suma el gasto. Única vía de escritura: exige el token del servidor.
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
  insert into public.grammar_ai_verdicts (prompt_id, answer, prompt_hash, correct, same_meaning, explanation, suggested, model)
  values (p_prompt, p_answer, p_hash, p_correct, p_same, p_explanation, coalesce(p_suggested, ''), coalesce(p_model, ''))
  on conflict (prompt_id, answer, prompt_hash) do nothing;
  insert into public.grammar_ai_spend as s (day, calls, prompt_tokens, completion_tokens, usd)
  values (today, 1, greatest(0, p_prompt_tokens), greatest(0, p_completion_tokens), greatest(0, p_usd))
  on conflict (day) do update set
    calls = s.calls + 1,
    prompt_tokens = s.prompt_tokens + excluded.prompt_tokens,
    completion_tokens = s.completion_tokens + excluded.completion_tokens,
    usd = s.usd + excluded.usd;
end;
$$;

-- «¿No estás de acuerdo?»: marca el veredicto para revisarlo. Solo con sesión; no cambia el veredicto.
create or replace function public.grammar_ai_dispute(p_prompt text, p_answer text, p_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return;
  end if;
  update public.grammar_ai_verdicts v
     set disputes = v.disputes + 1,
         status = case when v.status = 'ai' then 'disputed' else v.status end
   where v.prompt_id = p_prompt and v.answer = p_answer and v.prompt_hash = p_hash;
end;
$$;

-- Revisión del equipo: confirma el veredicto o lo corrige (vale para todos desde ese momento).
create or replace function public.grammar_ai_review(
  p_id bigint, p_correct boolean, p_same boolean, p_explanation text, p_suggested text
)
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
  update public.grammar_ai_verdicts v
     set status = case when v.correct = p_correct and v.same_meaning = p_same and v.explanation = p_explanation
                         and v.suggested = coalesce(p_suggested, '') then 'confirmed' else 'corrected' end,
         correct = p_correct,
         same_meaning = p_same,
         explanation = p_explanation,
         suggested = coalesce(p_suggested, ''),
         reviewed_by = uid,
         reviewed_at = now()
   where v.id = p_id;
end;
$$;

-- Supabase concede EXECUTE a anon y authenticated por defecto: se cierra y se abre solo a authenticated.
revoke all on function public.grammar_ai_lookup(text, text, text) from public, anon;
revoke all on function public.grammar_ai_reserve() from public, anon;
revoke all on function public.grammar_ai_save(text, text, text, text, boolean, boolean, text, text, text, int, int, numeric) from public, anon;
revoke all on function public.grammar_ai_dispute(text, text, text) from public, anon;
revoke all on function public.grammar_ai_review(bigint, boolean, boolean, text, text) from public, anon;
grant execute on function public.grammar_ai_lookup(text, text, text) to authenticated;
grant execute on function public.grammar_ai_reserve() to authenticated;
grant execute on function public.grammar_ai_save(text, text, text, text, boolean, boolean, text, text, text, int, int, numeric) to authenticated;
grant execute on function public.grammar_ai_dispute(text, text, text) to authenticated;
grant execute on function public.grammar_ai_review(bigint, boolean, boolean, text, text) to authenticated;
