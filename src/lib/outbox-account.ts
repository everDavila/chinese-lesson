// De qué cuenta es lo que se responde en este dispositivo. La página que abre un alumno con sesión lo anota, y
// cada envío de la cola lleva su dueño: si entra otra persona en el mismo celular, lo pendiente espera al suyo.
const KEY = "renshi:cuenta";

export function currentAccount(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** null: alguien está entrando y aún no se sabe quién. */
export function setCurrentAccount(id: string | null): void {
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
  } catch {
    // Sin almacenamiento la cola tampoco sobrevive a cerrar la app: no hay nada que mezclar.
  }
}
