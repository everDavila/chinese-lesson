# Plan: actualizar la portada pública (`/` sin sesión)

> Escrito el 2026-12-07. Solo plan; no se tocó código. Verificado contra
> `src/components/landing/landing.tsx`, `messages/es.json` (clave `Landing`),
> `globals.css` y el `git log`.

## Cómo evolucionó Renshi (lo que importa a la portada)

| Fecha | Hito | ¿Lo refleja la portada? |
|---|---|---|
| 2026-10-10/12 | Idea, demo, HSK 1–3 completo, catálogo HSK 4–9, renombre a Renshi | Sí (cifras, «10 896 palabras») |
| 2026-10-18/19 | Portada pública para **profesoras**, tema claro, créditos, i18n zh/es/en | Es la portada actual |
| 2026-11-09/12 | **Espacio del alumno**: cuenta, racha, meta diaria, repaso espaciado, rastreador, 3 ejercicios | No |
| 2026-11 | Escritura en clase, clase de escritura, «Saber más» con trazos, Quehaceres del hogar | No |
| 2026-12-06 | Aprende/Practicar rediseñados (Tonos, Emparejar, Escuchar, Estudiar), temas con icono y dificultad, barra inferior de 4 pestañas, Perfil | No |
| 2026-12-06 | **Identidad «papel y tinta / tinta y oro»**, rojo sello = dar clase, serif en el shell docente | Solo a medias |
| 2026-12-06 | Mascota **Xiaomo** (gota de tinta) con assets en `public/mascot/xiaomo/` | No |

La portada se quedó en el 2026-10-19: vende una sola cosa (herramienta para
profesoras) y el producto ya es también app de estudio para alumnos.

## Desfases concretos (verificados)

1. **Solo habla a docentes.** Cero mención del espacio del alumno, práctica,
   repaso, racha, ejercicios ni «Aprende».
2. **Cifras viejas:** `stats` dice «~2700 frases»; hay más contenido (Básico 3,
   Quehaceres del hogar, temas). Actualizar leyendo de la base, no a mano.
3. **Colores a mano:** `cta` usa `bg-[oklch(0.5_0.15_25)]` en vez del token
   `seal` / `Button variant="seal"`. En dark debería ser el dorado de la
   identidad (CTA dorado en dark, rojo sello en light).
4. **Tipografía:** usa `font-hanzi` para titulares; la identidad nueva usa serif
   `font-display` en el shell docente. Decidir si la portada la adopta.
5. **Sin Xiaomo.** AGENTS.md exige un único componente `Xiaomo` centralizado y
   prohíbe provisionales; hoy no existe el componente en `src/components`
   (solo los assets). La portada no puede usarlo hasta que exista.
6. **Nav:** enlace «Laboratorio» en la cabecera pública; es experimento, no
   debería ser lo segundo que ve una profesora.
7. **Secciones 01–03** (Preparar / Enseñar / Participar) siguen vigentes, pero
   no cubren «clase de escritura» ni el lado alumno.

## Plan por fases

**Fase 0 — Decidir con Ever (bloquea el resto).**
- ¿A quién le habla la portada: docente primero y alumno como segunda entrada
  (recomendado), o dos portadas?
- ¿Entra Xiaomo en la portada? Recomendado: sí, una vez, en el cierre o en la
  sección alumno; nunca junto a los caracteres de 认识.

**Fase 1 — Identidad (bajo riesgo, sin texto nuevo).**
- Sustituir `cta` por `Button variant="seal"` / token; CTA dorado en dark.
- Aplicar paleta nueva (`--seal`, `--gold`, fondo papel/tinta) y decidir serif.
- Quitar «Laboratorio» de la cabecera (dejarlo en el pie).
- Verificar contraste claro/oscuro y que `color-scheme` siga correcto.

**Fase 2 — Contenido.**
- Nueva sección «04 / Estudiar»: alumnos con cuenta practican, repasan y ven su
  racha (captura real o vista previa con componentes de `student/`, como ya se
  hizo con `CatalogPreview`/`PhonePreview`).
- Añadir «escribir en clase» a la sección Participar (hoy solo votación).
- Cifras vivas: contar palabras/frases desde la base (o `demo-lesson`), con
  respaldo estático.
- Segundo CTA para alumnos: «Entrar a estudiar» → `/login`.

**Fase 3 — Xiaomo (si Ever aprueba).**
- Crear componente `Xiaomo` único (WebP por tema, `prefers-reduced-motion`,
  expresión validada contra `manifest.json`).
- Colocarla en el cierre. Sin decoración extra.

**Fase 4 — i18n y verificación.**
- Textos en `messages/{es,en,zh}.json` (clave `Landing`); la portada es hoy
  trilingüe, mantenerlo.
- Probar en navegador claro/oscuro, móvil 360 px (logo 认识 no se parte), y
  auditoría de accesibilidad básica. Playwright si ya hay recorrido de portada.
- Sin migración: todo es front. Se puede ir directo, pero hay que pasar por
  `master` solo con permiso de Ever.

## Orden de trabajo y dónde

- **Rama/worktree propio** (no en la carpeta principal: hay cambios ajenos sin
  commit de Xiaomo y otras instancias en paralelo). Sugerida: `portada-2026-12`.
- Commits pequeños: 1) tokens y CTA, 2) cabecera, 3) sección alumno, 4) cifras,
  5) Xiaomo, 6) textos zh/en.
- Al terminar: bitácora y `ESTADO-ACTUAL.md`.

## Lo que no sé / no verifiqué

- No vi la portada renderizada en navegador; el diagnóstico sale del código.
- No sé si hay recorrido Playwright que dependa de textos de la portada.
- Falta confirmar con Ever el público objetivo (Fase 0).
