// Icono de cada tema del alumno. El nombre lo guarda la base (`collections.icon`)
// y, si falta o no es válido, se deduce del título y, en último caso, del grupo.
// Lógica pura: el dibujo (Lucide) vive en components/student/theme-icon.tsx.

import type { ThemeGroup } from "./practice-pick.ts";

/** Nombres admitidos: los que `ThemeIcon` sabe dibujar. Un nombre fuera de esta lista se ignora. */
export const THEME_ICON_NAMES = [
  "utensils", "apple", "shopping-bag", "bus", "plane", "heart-pulse", "calendar-days", "briefcase", "laptop", "users",
  "leaf", "cloud-sun", "shirt", "smile", "house", "brush-cleaning", "clapperboard", "landmark", "shapes", "palette",
  "graduation-cap", "dumbbell", "wallet", "paw-print", "clock", "map-pin", "hash", "case-sensitive", "message-circle", "library",
] as const;
export type ThemeIconName = (typeof THEME_ICON_NAMES)[number];

const valid = new Set<string>(THEME_ICON_NAMES);
export const isThemeIconName = (value: string | null | undefined): value is ThemeIconName => !!value && valid.has(value);

const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

// Más específico primero: «quehaceres del hogar» es limpieza, no casa.
const BY_TITLE: [RegExp, ThemeIconName][] = [
  [/quehacer|limpieza/, "brush-cleaning"],
  [/numero|cifra|contar/, "hash"],
  [/fruta/, "apple"],
  [/color/, "palette"],
  [/comer|comida|bebida|restaurante|cocina|alimento/, "utensils"],
  [/compra|tienda|mercado|dinero/, "shopping-bag"],
  [/transporte|autobus|metro|trafico/, "bus"],
  [/viaje|turismo|vacacion/, "plane"],
  [/salud|cuerpo|medic|hospital/, "heart-pulse"],
  [/vida diaria|rutina|cotidian/, "calendar-days"],
  [/trabajo|oficina|empleo|profesion/, "briefcase"],
  [/tecnolog|internet|computad/, "laptop"],
  [/sociedad|familia|persona|amigo|social/, "users"],
  [/ambiente|naturaleza|animal|planta/, "leaf"],
  [/clima|estacion|tiempo atmosferico|meteo/, "cloud-sun"],
  [/ropa|vestid/, "shirt"],
  [/emocion|sentimiento|estado de animo|caracter/, "smile"],
  [/hogar|casa|vivienda/, "house"],
  [/entreten|ocio|cine|juego|musica/, "clapperboard"],
  [/cultura|tradicion|fiesta|historia|china/, "landmark"],
  [/pictograma|radical|trazo/, "shapes"],
  [/escuela|educacion|estudio|universidad|clase/, "graduation-cap"],
  [/deporte|ejercicio/, "dumbbell"],
  [/hora|calendario|fecha/, "clock"],
  [/^tiempo$|frecuencia/, "clock"],
  [/lugar|direccion|pais|ciudad/, "map-pin"],
];

const BY_GROUP: Record<ThemeGroup, ThemeIconName> = {
  situations: "map-pin",
  topics: "hash",
  wordTypes: "case-sensitive",
  functions: "message-circle",
  other: "library",
};

/** El icono de un tema: el guardado si es válido; si no, el que sugiere su título; si no, el de su grupo. */
export function resolveThemeIcon(title: string, group: ThemeGroup, stored?: string | null): ThemeIconName {
  if (isThemeIconName(stored)) return stored;
  const t = norm(title);
  return BY_TITLE.find(([re]) => re.test(t))?.[1] ?? BY_GROUP[group];
}

/** Nombre de cada icono para quien elige (el panel del admin). Solo en español: es una herramienta interna. */
export const THEME_ICON_LABELS: Record<ThemeIconName, string> = {
  utensils: "Cubiertos (comida)", apple: "Manzana (fruta)", "shopping-bag": "Bolsa (compras)", bus: "Autobús (transporte)",
  plane: "Avión (viajes)", "heart-pulse": "Corazón (salud)", "calendar-days": "Calendario (vida diaria)", briefcase: "Maletín (trabajo)",
  laptop: "Portátil (tecnología)", users: "Personas (sociedad)", leaf: "Hoja (naturaleza)", "cloud-sun": "Sol y nube (clima)",
  shirt: "Camisa (ropa)", smile: "Sonrisa (emociones)", house: "Casa (hogar)", "brush-cleaning": "Escoba (limpieza)",
  clapperboard: "Claqueta (ocio)", landmark: "Templo (cultura)", shapes: "Formas (pictogramas)", palette: "Paleta (colores)",
  "graduation-cap": "Birrete (escuela)", dumbbell: "Pesa (deporte)", wallet: "Cartera (dinero)", "paw-print": "Huella (animales)",
  clock: "Reloj (tiempo)", "map-pin": "Marcador (situaciones)", hash: "Almohadilla (temas)", "case-sensitive": "Letras (tipos de palabra)",
  "message-circle": "Burbuja (funciones)", library: "Biblioteca (otros)",
};
