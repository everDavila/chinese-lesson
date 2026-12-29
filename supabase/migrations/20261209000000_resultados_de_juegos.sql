-- Resultados de los juegos por nivel (camino de «La radio de Xiaomo»): la mejor marca
-- (estrellas, 0–3) de cada alumno en cada nivel de un episodio. Solo guarda lo del propio
-- alumno. Los juegos NO alimentan el repaso espaciado: esta tabla es aparte de
-- student_events y student_word_state.
create table game_level_results (
  student_id uuid not null references profiles on delete cascade,
  game text not null,
  episode text not null,
  level smallint not null check (level between 1 and 99),
  stars smallint not null default 0 check (stars between 0 and 3),
  plays int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (student_id, game, episode, level)
);

alter table game_level_results enable row level security;

create policy "resultados de juegos propios" on game_level_results for all to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());

revoke all on game_level_results from anon;
revoke all on game_level_results from authenticated;
-- La función es security invoker, así que quien llama necesita insert y update; la política
-- de RLS limita todo a sus propias filas (no hay nada en juego: son sus propias estrellas).
grant select, insert, update on game_level_results to authenticated;

-- Anota una partida: suma una jugada y conserva la mejor marca. Es la única vía de escritura.
create or replace function record_game_result(p_game text, p_episode text, p_level int, p_stars int)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.game_level_results (student_id, game, episode, level, stars, plays)
  values ((select auth.uid()), p_game, p_episode, p_level, greatest(0, least(3, p_stars)), 1)
  on conflict (student_id, game, episode, level) do update
    set stars = greatest(public.game_level_results.stars, excluded.stars),
        plays = public.game_level_results.plays + 1,
        updated_at = now();
$$;

revoke all on function record_game_result(text, text, int, int) from public, anon;
grant execute on function record_game_result(text, text, int, int) to authenticated;
