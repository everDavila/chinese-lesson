// Cómo se dice en español hacia dónde va un trazo («baja a la izquierda»), a partir de su línea central
// (`medians` de hanzi-writer-data, con la y hacia arriba). La usa «Escribir» para explicar el trazo que falló.
// Describe el recorrido, no el nombre del trazo: no hace falta saber qué es un 撇 para corregirlo.

type Point = readonly [number, number];
type Segment = readonly [Point, Point];

const length = ([a, b]: Segment) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** La línea reducida a tramos rectos (Ramer-Douglas-Peucker). */
function simplify(points: readonly Point[], tolerance: number): Point[] {
  const a = points[0];
  const b = points[points.length - 1];
  const total = length([a, b]) || 1;
  let max = 0;
  let at = 0;
  points.forEach((p, i) => {
    const d = Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / total;
    if (d > max) [max, at] = [d, i];
  });
  return max > tolerance ? [...simplify(points.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(points.slice(at), tolerance)] : [a, b];
}

function direction([a, b]: Segment): string {
  const deg = (Math.atan2(a[1] - b[1], b[0] - a[0]) * 180) / Math.PI;
  if (Math.abs(deg) > 170) return "va a la izquierda";
  if (deg < -110) return "sube a la izquierda";
  if (deg < -70) return "sube";
  if (deg < -28) return "sube a la derecha";
  if (deg < 25) return "va a la derecha";
  if (deg < 70) return "baja a la derecha";
  if (deg < 105) return "baja recto";
  return "baja a la izquierda";
}

export function strokeWay(median: readonly Point[]): string {
  const corners = simplify(median, 48);
  const parts: Segment[] = corners.slice(1).map((p, i) => [corners[i], p]);
  // La entrada del pincel no es un tramo.
  if (parts.length > 1 && length(parts[0]) < 150 && length(parts[0]) < 0.4 * length(parts[1])) parts.shift();
  // El gancho es un final corto que sube o vuelve.
  let ending = "";
  if (parts.length > 1) {
    const last = parts[parts.length - 1];
    const before = parts[parts.length - 2];
    const straight = direction(before) === "baja recto";
    if ((length(last) < 190 || direction(last) === "sube") && (direction(last).startsWith("sube") || direction(last) === "va a la izquierda" || (length(last) < 0.45 * length(before) && straight))) {
      ending = direction(last) === "sube a la derecha" && straight ? " y sube a la derecha" : ", con gancho";
      parts.pop();
      if (parts.length > 1 && length(parts[parts.length - 1]) < 130 && direction(parts[parts.length - 1]) !== "baja recto") parts.pop();
    }
  }
  // 横钩 (宀): el trazo es la línea; la caída corta del final es su gancho.
  // Si cae más derecha es la esquina de una caja baja (虫), no un gancho.
  if (!ending && parts.length > 1 && direction(parts[0]) === "va a la derecha") {
    const corner = median.reduce((far, p) => (p[0] >= far[0] ? p : far));
    const end = median[median.length - 1];
    const fall = parts.slice(1).reduce((sum, p) => sum + length(p), 0);
    if (direction(parts[parts.length - 1]) === "baja a la izquierda" && fall < 0.5 * length(parts[0]) && corner[0] - end[0] > 0.75 * (corner[1] - end[1])) return "va a la derecha, con gancho";
  }
  const same = (d: string, i: number, all: string[]) => d !== all[i - 1];
  const steps = parts.map(direction).filter(same)
    // La curva entre bajar y seguir a la derecha no es otro tramo.
    .filter((d, i, all) => !(d === "baja a la derecha" && all[i + 1] === "va a la derecha" && all[i - 1] === "baja recto"))
    // Ni la cola de una pincelada que cae a la derecha (人, 心).
    .filter((d, i, all) => !(i === 1 && d === "va a la derecha" && all[0] === "baja a la derecha"));
  // Con tantos dobleces la frase ya no ayuda: lo enseña el trazo, que se vuelve a dibujar.
  if (steps.length > 3) return `dobla varias veces${ending}`;
  const text = steps.length > 1 ? `${steps.slice(0, -1).join(", ")} y luego ${steps[steps.length - 1]}` : steps[0];
  return text.replace(/baja recto(?: y luego|,) baja a/, "baja y se curva a") + ending;
}
