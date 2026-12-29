-- Audios con voz neuronal (Azure Speech), pregenerados una sola vez.
-- Se identifican por (voz, hash del texto): la misma frase en varias lecciones
-- reutiliza un único archivo, y añadir una segunda voz no pisa la primera.
-- Archivo en Storage: audio/azure/<voz>/<hash>.mp3 (bucket público de lectura;
-- solo el servicio con la clave secreta escribe).
create table audios_voz (
  voz text not null,                 -- p. ej. 'zh-CN-XiaoxiaoNeural'
  texto_hash text not null,          -- sha256 (hex, 16 primeros) del texto exacto
  texto text not null,               -- el texto que se sintetizó
  motor text not null default 'azure-tts',
  bytes integer not null check (bytes > 0),
  created_at timestamptz not null default now(),
  primary key (voz, texto_hash)
);

alter table audios_voz enable row level security;

create policy "audios_voz lectura publica" on audios_voz for select to anon, authenticated
  using (true);

revoke all on audios_voz from anon;
revoke all on audios_voz from authenticated;
grant select on audios_voz to anon, authenticated;

-- Bucket público para reproducir sin sesión. Sin políticas de escritura: solo
-- la clave secreta (scripts) puede subir.
insert into storage.buckets (id, name, public)
values ('audio', 'audio', true)
on conflict (id) do nothing;
