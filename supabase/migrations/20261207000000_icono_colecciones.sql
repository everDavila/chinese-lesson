-- Icono de cada colección (los temas del alumno). Es el nombre de un icono de
-- Lucide de la lista que conoce la app (src/lib/theme-icons.ts); null deja que la
-- app lo deduzca del título. Solo letras minúsculas, números y guiones.
alter table collections
  add column icon text check (icon is null or icon ~ '^[a-z0-9-]{1,40}$');
