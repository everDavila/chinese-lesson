# Brief — «Resumen semanal»

GO de Ever (2026-12-27) para el piloto en `/lab/resumen-semanal`, rama `resumen-semanal`. Propuesta con ejemplo
(privada de Ever): https://claude.ai/artifact/TzXmqJzdwRyeHSSWA8hpSs

## Tesis

Perfil y Diagnóstico dicen cómo está el alumno. Falta decirle **qué cambió en la semana** y por dónde empezar la
siguiente. Todo sale de lo que ya se guarda. Sin IA: el código ya sabe las cifras y una IA solo podría redactarlas
mejor, con riesgo de interpretarlas mal.

## Qué muestra

| Bloque | Regla |
|---|---|
| Días y minutos | Tiempo activo por día de Lima, de lunes a domingo. Se compara con la semana anterior solo si hubo práctica |
| Palabras nuevas | Primer intento con tarjetas o trazos en esa semana, o palabra que conoció en una clase |
| Ahora sí recuerdas | Sus dos últimos intentos, bien; el domingo anterior no lo eran (la regla del inicio) |
| Ya no te cuesta | Estaba en «Lo que te cuesta» el domingo anterior y salió con 3 aciertos seguidos |
| Te sigue costando | Las 3 primeras de «Lo que te cuesta», como estaban ese domingo |
| Siguiente paso | Un solo botón, a lo que más falló; si no hay, al repaso pendiente. Solo en la última semana cerrada |

- Con un solo día de práctica no hay diagnóstico: propone repasar 10 palabras.
- Se puede volver a semanas anteriores; se calculan como estaban ese domingo.
- Sin cuenta, o con `?ejemplo=1`, se ve una semana inventada, y lo dice.

## Límites conocidos

- Las palabras vistas solo en Elegir, Escuchar o Completar no cuentan como nuevas: esos ejercicios no guardan en
  `student_events`. Es la misma regla de la proyección de ritmo.
- La memoria de fallos empezó a fines de diciembre de 2026: las primeras semanas saldrá corto.

## Fuera de alcance

Correos y avisos al celular, comparar con otros alumnos, predecir cuándo se llega a HSK 3, enseñárselo a la docente.

## En Inicio (rama `semana-en-inicio`, GO de Ever el 2026-12-28)

- Una fila en «Tu ritmo»: «Tu semana pasada», con días y minutos. Abre `/estudiante/semana`.
- Está toda la semana, no solo el lunes. Si la semana pasada no hubo práctica, no sale.
- `/lab/resumen-semanal` se queda, con su ejemplo inventado.
