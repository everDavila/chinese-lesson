-- «Reportar» en Escribir, Frases y Teclear: tres ejercicios más admitidos en los reportes.
-- Solo amplía la lista; no cambia permisos ni datos. La misma lista está en src/lib/content-report.ts.
alter table content_reports drop constraint content_reports_exercise_check;
alter table content_reports add constraint content_reports_exercise_check
  check (exercise in ('elegir', 'completar', 'oir', 'pinyin', 'tonos', 'ordenar', 'sonidos', 'gramatica', 'corregir', 'preguntar', 'escribir', 'frases', 'teclear'));
