// Cuando una pregunta fallada vuelve al final, sus opciones cambian de sitio: así el
// alumno no responde por la posición que acaba de ver («era la de arriba a la derecha»).
// Sin azar: se rotan, de modo que el cambio es seguro y no cuestión de suerte.

/** Las opciones rotadas un puesto: la respuesta (y todas las demás) cambia de sitio. */
export function moveAnswer<T>(options: readonly T[]): T[] {
  if (options.length < 2) return [...options];
  return [options[options.length - 1], ...options.slice(0, -1)];
}

/**
 * Las piezas de una frase en otro desorden: la primera rotación que no deja la frase
 * ya resuelta (`solved`). Si ninguna sirve, las deja como estaban.
 */
export function rescramble<T>(mixed: readonly T[], solved: (tiles: readonly T[]) => boolean): T[] {
  for (let k = 1; k < mixed.length; k++) {
    const rotated = [...mixed.slice(-k), ...mixed.slice(0, -k)];
    if (!solved(rotated)) return rotated;
  }
  return [...mixed];
}
