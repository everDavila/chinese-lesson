-- «Frases» y «Teclear» (rama ejercicios-nuevos) también entran en la memoria de respuestas: se
-- admiten aquí para que unir esa rama no necesite otra migración.
alter table student_answers drop constraint student_answers_exercise_check;
alter table student_answers add constraint student_answers_exercise_check
  check (exercise in ('emparejar', 'tonos', 'escuchar', 'completar', 'elegir', 'pinyin', 'sonidos', 'ordenar', 'gramatica', 'frases', 'teclear'));
