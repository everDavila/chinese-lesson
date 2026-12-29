// Familias temáticas de las colecciones del sistema. No hay columna `family` en la base:
// el título decide (mapa de abajo). Una colección que no esté aquí cae en «other» y se ve
// igual, así que una colección nueva nunca desaparece. Cuando el admin pueda editarlas,
// esto pasa a ser una columna (migración probada primero en `hanzi-dev`).
// Sin imports: lo usan componentes de servidor y de cliente, y las pruebas.

export type FamilyId = "essential" | "daily" | "people" | "travel" | "world" | "concepts" | "other";

export type Family = {
  id: FamilyId;
  /** Hanzi de la familia: identidad visual mientras no haya ilustración. */
  hanzi: string;
  /** Ruta opcional de la ilustración (WebP en /public). Sin archivo, se ve el hanzi con degradado. */
  art?: string;
};

/** En el orden en que se muestran. */
export const FAMILIES: readonly Family[] = [
  { id: "essential", hanzi: "语" },
  { id: "daily", hanzi: "生" },
  { id: "people", hanzi: "人" },
  { id: "travel", hanzi: "行" },
  { id: "world", hanzi: "世" },
  { id: "concepts", hanzi: "数" },
  { id: "other", hanzi: "集" },
];

/** Minúsculas y sin acentos: para comparar títulos y para buscar. */
export const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

const BY_FAMILY: Record<Exclude<FamilyId, "other">, string[]> = {
  essential: ["Adjetivos", "Adverbios", "Verbos", "Verbos modales", "Pronombres", "Clasificadores", "Partículas y conectores", "Palabras interrogativas", "Opiniones y acuerdo", "Básico 3"],
  daily: ["Comidas", "Frutas", "Comer fuera", "Compras", "Ropa", "Hogar", "Vida diaria", "Salud y cuerpo"],
  people: ["Familia", "Emociones", "Gustos y preferencias", "Sociedad y cultura", "Profesiones", "Trabajo"],
  travel: ["Transporte", "Viajes", "Países y ciudades", "Lugar y dirección"],
  world: ["Cultura china", "Animales", "Clima y estaciones", "Deportes", "Entretenimiento", "Tecnología", "Medio ambiente", "Pictogramas"],
  concepts: ["Números", "Tiempo", "Colores", "Frecuencia", "Grado"],
};

const TITLE_TO_FAMILY = new Map<string, FamilyId>(
  Object.entries(BY_FAMILY).flatMap(([family, titles]) => titles.map((t) => [fold(t), family as FamilyId] as const)),
);

export const familyOf = (title: string): FamilyId => TITLE_TO_FAMILY.get(fold(title)) ?? "other";

/** Títulos con familia asignada (para la prueba de cobertura). */
export const MAPPED_TITLES: readonly string[] = Object.values(BY_FAMILY).flat();
