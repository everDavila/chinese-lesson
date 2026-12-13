// Ilustración de cada tema (WebP con transparencia en /public/aprende/temas). El enlace es
// un mapa explícito de título a archivo, como el de las familias (collection-families.ts):
// no hay columna en la base. Un tema sin entrada, o sin archivo, muestra el respaldo de
// siempre (su hanzi), así que el arte puede llegar tema por tema sin dejar huecos.
//
// Para añadir una pieza: guardar el WebP en public/aprende/temas/ y sumar una línea aquí,
// con el título tal como lo conoce la app. La prueba (tests/unit/theme-art.test.ts) falla
// si el título no es de un tema conocido o si el archivo no existe: así renombrar un tema
// rompe una prueba, no una pantalla.
//
// Sin imports del servidor: lo usan componentes de servidor y de cliente, y las pruebas.

import { fold } from "./collection-families.ts";

export const ART_DIR = "/aprende/temas";

/** Título del tema → nombre del archivo (sin carpeta). Vacío hasta que haya ilustraciones. */
export const THEME_ART_FILES: Readonly<Record<string, string>> = {
  // "Comidas": "comidas.webp",
};

export function createThemeArt(files: Readonly<Record<string, string>>) {
  const byTitle = new Map(Object.entries(files).map(([title, file]) => [fold(title), `${ART_DIR}/${file}`] as const));
  /** La ruta pública de la ilustración del tema, o undefined si todavía no tiene. */
  return (title: string): string | undefined => byTitle.get(fold(title));
}

export const themeArt = createThemeArt(THEME_ART_FILES);
