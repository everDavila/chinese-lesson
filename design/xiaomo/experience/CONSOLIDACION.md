# Xiaomo v0.9 · informe de consolidación (previo al piloto)

Aplica las siete decisiones de Ever sobre el inventario. Sigue sin integrarse ningún comportamiento nuevo en
pantallas reales; lo único que cambia en una pantalla real son las **etiquetas de valoración** y el **saludo del
inicio**, que Ever pidió expresamente.

## 1. Etiquetas de valoración
Unificadas a **No la sé · Me costó · Bien · Fácil** en `messages/{es,en,zh}.json` → `Ratings`
(en: Don't know it · Struggled · Good · Easy; zh: 不会 · 吃力 · 不错 · 轻松), con el hook `useRatingLabel`
(`src/components/student/rating-labels.ts`). Se aplicó en `study-card`, `student-card` y el prototipo
`lab/tarjetas-prototipo`; la votación de clase (`student-labels.ts`, idioma del contenido) ya usaba las mismas
palabras. Los valores internos 1–4, `suggestRating`, el SRS y los datos guardados no cambian (el texto no se
guarda en ningún sitio). No se añadió ningún paso al avance de las tarjetas.

## 2. `recordPracticeEvent` y la autoevaluación
**Quién lo llama** (4 pantallas + una importación):

| Origen | skill | `outcome` que escribe |
|---|---|---|
| `study-card` (autoevaluación 1–4) | recognize | rating ≥ 3 → `correct`, si no `wrong` |
| `student-card` (escribir; valoración o sugerida) | write | `gave_up` si se rindió; si no, rating efectivo ≥ 3 → `correct`, si no `wrong` |
| `pairing-game`, `listening-game` (objetivos) | recognize | solo `wrong` (los aciertos van por `markStudied`, que no escribe evento) |
| `importLocalProgress` (progreso local antiguo) | — | igual que `student-card` |

**Quién lee `outcome`:** `srs.nextState` (`wrong`/`gave_up` → «frágil», repetir en minutos; `correct` sube
la escalera, `rating === 4` salta un peldaño), `student-accuracy` («Acierto al reconocer/escribir» = `correct`+`known`
sobre intentos), `student-stats` («palabras que cuestan», «sabidas» = dos `correct` seguidos), `exportar`, y las
restricciones CHECK de `student_events` / `student_word_state`. No encontré `outcome` en funciones SQL.

**Implicaciones (no se modificó nada):**
1. En `recognize` el `outcome` de una autoevaluación **es** la regla «≥ 3 = correcto»; el SRS depende de ello. Cambiarla
   altera cuándo vuelve cada palabra.
2. «Acierto al reconocer» mezcla autoevaluaciones (≥ 3) con fallos objetivos de los juegos: no es acierto objetivo, y
   el perfil lo llama «acierto». Es una cuestión de **rotulado**, no de datos; cambiarlo es decisión de Ever.
3. Los datos históricos conservan `rating` en cada evento, así que `outcome` de la autoevaluación se puede reconstruir
   sin migrar; por eso no hace falta tocar el registro para distinguirlos más adelante.
4. Lo que sí se hizo, sin tocar registro ni métricas: **la capa de Xiaomo no lee `outcome`**. Las valoraciones solo
   generan `practice.rating.*`, y `practice.correct` / `practice.incorrect` exigen `objectiveResult: true` (reglas en
   `experience.ts`, probado en unitarias y Playwright). Quien integre esos dos eventos en un ejercicio objetivo
   (`FeedbackPanel` de escuchar, emparejar y tonos) deberá pasar ese indicador.

## 3. `maxDuration` en `<Xiaomo>`
Prop opcional en milisegundos. Al cumplirse, queda estática (pose fija, `data-xiaomo-state="static"`) y no se mueve de
nuevo hasta cambiar `animation` o `replayKey`. Solo detiene la animación: no cancela ni toca la operación del que la usa
(p. ej. una carga). El temporizador corre solo mientras se mueve: con movimiento reducido o en pausa no existe, y al
reanudar cuenta de nuevo. Se limpia al cambiar de animación, de estado, de duración o al desmontar. La clave del
temporizador no depende de la ruta del archivo (que cambia al detenerse; si no, detenerla la reiniciaría). El Lab lo
usa (configurador y Experience). Pruebas: parada, reinicio, reducido, pausa y ausencia de temporizadores vivos
(envoltura de `setTimeout`/`clearTimeout`) al cambiar de estado y desmontar.

## 4. Saludo del inicio
`StudentGreeting` (`src/components/student/student-greeting.tsx`): primera visita registrada → `greeting` + `greet`;
después `neutral` sin animación. Marca en `localStorage` por usuario (`renshi:alumno:saludo:v1:<id del perfil>`); no hay
tabla ni escritura en Supabase. Se pinta neutral también en el servidor y el saludo entra tras hidratar: no parpadea ni
se repite por rerender, tema o idioma. Si `localStorage` no está disponible, se queda neutral. Limitación: otro
dispositivo u otro navegador cuenta como primera visita; borrar los datos del sitio también. Probado en el Lab con el
mismo componente (A/B, volver a entrar, recargar, borrar marcas); **no probado en la pantalla real** (necesita sesión de
alumno).

## 5. Mensajes
`practice.incorrect` ya no habla de pistas ni de reintentos (es: «No era esa. Mira la respuesta y sigue.»; también en/zh
y su frase en chino, que era «再试一次»). Los textos viven solo en `messages/*.json`; la frase corta en chino (hanzi y
pinyin) pasó de importarse del pack a `messages/zh.json` → `XiaomoPhrase`. Los textos de `xiaomo-messages.json` del pack
quedan como registro de diseño y ya no son la fuente. Una prueba comprueba que ningún mensaje de `incorrect` mencione
pista o reintento.

## 6. Laboratorio y validación
- **Franja sticky:** la franja del laboratorio reserva su alto real (cambia al ajustarse el texto) como
  `scroll-padding-top`; ya no tapa lo que recibe el foco ni lo que se alcanza con un ancla. Probado.
- **Ambos temas:** revisados a mano en claro y oscuro (capturas en el informe).
- **Zoom 200 % / 400 %:** 640 y 320 px de ancho, sin desborde y con todos los botones a la vista.
- **Pestaña oculta:** `visibilitychange` congela el movimiento y se reanuda al volver (el estado del componente pasa a
  `paused`).
- **Navegadores:** solo Chromium; Firefox y WebKit **no están instalados** en esta máquina y no los instalé.
- Se conservan todas las pruebas anteriores.

## 7. Archivos sin seguimiento en `chinese-lessons`
`design/xiaomo/experience/` en el worktree principal (rama `vista-temas-agregada`, de otra instancia) **no está
rastreado** allí. Verificado: los 7 archivos (los 3 Markdown, los 2 JSON, el HTML y el README) son **idénticos** (mismo
hash) a los del commit `c93ea8b` de `xiaomo-lab`. Ese respaldo existe **solo en local** (la rama no se ha subido). Si
`xiaomo-lab` se fusiona o se hace `checkout` en ese worktree, Git se negará a sobrescribir los archivos sin seguimiento.
Antes de borrarlos allí: confirmar que `xiaomo-lab` está empujada (o hacer una copia aparte) y repetir
`diff -r` entre ambos directorios (`INVENTARIO.md` y este informe solo existen en `xiaomo-lab`). **No se borró nada.**
