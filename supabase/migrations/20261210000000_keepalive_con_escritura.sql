-- Keep-alive con escritura (auditoría 2026-12-10, §2.9). Supabase pausa los
-- proyectos gratuitos tras 7 días sin actividad, y un RPC de solo lectura como
-- anon no garantizó contarla: hanzi-dev estuvo pausada del 28-nov al 6-dic.
-- El workflow diario llama a keepalive_ping(), que escribe una fila.
create table keepalive (
  id smallint primary key default 1 check (id = 1),  -- una sola fila
  pinged_at timestamptz not null default now(),
  pings bigint not null default 0
);

alter table keepalive enable row level security;
-- Sin políticas: nadie la lee ni la escribe directamente; solo la función.
revoke all on keepalive from anon, authenticated;

create function public.keepalive_ping()
returns timestamptz
language sql
volatile
security definer
set search_path = public
as $$
  insert into keepalive (id, pinged_at, pings) values (1, now(), 1)
  on conflict (id) do update set pinged_at = now(), pings = keepalive.pings + 1
  returning pinged_at;
$$;

revoke all on function public.keepalive_ping() from public;
grant execute on function public.keepalive_ping() to anon, authenticated;
