-- Índice de word_levels por sense_id. student_theme_progress() calcula el nivel
-- HSK 3.0 mínimo de cada palabra con una subconsulta por sense_id; sin índice era
-- un Seq Scan de toda la tabla por palabra (4,3 s en Practicar). Con él, 94 ms.
create index if not exists word_levels_sense_idx on word_levels (sense_id, standard, level);
