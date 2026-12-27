-- Tope de clases por alumno y día. El índice único solo frena las abiertas: cerrando y abriendo en bucle,
-- con un plan de hasta 40 KB cada una, un alumno podría llenar la base. Diez al día sobran.
create or replace function public.student_classes_daily_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.student_classes c where c.student_id = new.student_id and c.day = new.day) >= 10 then
    raise exception 'demasiadas clases hoy' using errcode = '54000';
  end if;
  return new;
end;
$$;
revoke all on function public.student_classes_daily_limit() from public, anon, authenticated;

create trigger student_classes_daily_limit before insert on student_classes
  for each row execute function public.student_classes_daily_limit();
