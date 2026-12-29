-- «Responde» en Practicar (BRIEF-RESPONDE.md): cada respuesta va a la memoria con su propio ejercicio.
--
-- - `item` lleva la conversación y el turno («h1-te#2»); no hay palabra, así que no toca el repaso.
-- - Solo se amplía la lista de ejercicios admitidos: las filas que ya hay siguen siendo válidas y RLS no cambia.

alter table student_answers drop constraint student_answers_exercise_check;
alter table student_answers add constraint student_answers_exercise_check
  check (exercise in ('emparejar', 'tonos', 'escuchar', 'completar', 'elegir', 'pinyin', 'sonidos', 'ordenar', 'gramatica', 'frases', 'teclear', 'corregir', 'conversa', 'comprobar', 'responde'));
