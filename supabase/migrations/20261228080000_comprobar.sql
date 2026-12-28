-- «¿Ya las sabes?» (BRIEF-PALABRAS-YA-SABIDAS.md): antes de las palabras nuevas, la clase pregunta por las que vienen.
--
-- - Lo que responde se guarda en la memoria de respuestas con su propio ejercicio, para no volver a preguntarlo y
--   saber cuáles enseñar. El código lo deja fuera de «Lo que te cuesta» y del acierto de la clase: no es un error.
-- - Las palabras nuevas se deciden al terminar ese bloque: el servidor completa entonces el plan guardado. El alumno
--   ya podía escribir su plan al empezar (insert); esto no le da nada ajeno. Siguen igual el tope de 40 KB y RLS.

alter table student_answers drop constraint student_answers_exercise_check;
alter table student_answers add constraint student_answers_exercise_check
  check (exercise in ('emparejar', 'tonos', 'escuchar', 'completar', 'elegir', 'pinyin', 'sonidos', 'ordenar', 'gramatica', 'frases', 'teclear', 'corregir', 'conversa', 'comprobar'));

grant update (plan) on student_classes to authenticated;
