/** Las páginas a las que «Entrar» devuelve al alumno que llegó sin sesión. Lista cerrada: la dirección no decide a dónde se va. */
const RETURNS = ["/estudiante/clase", "/estudiante/semana"] as const;
export type LoginReturn = (typeof RETURNS)[number];

/** A dónde ir tras entrar: `volver` si está en la lista; si no, Inicio. */
export const returnAfterLogin = (volver: unknown): LoginReturn | "/" => RETURNS.find((r) => r === volver) ?? "/";
