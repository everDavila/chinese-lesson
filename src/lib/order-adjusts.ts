import data from "../../contenido/ordenar-ajustes.json" with { type: "json" };
import notes from "../../contenido/ordenar-notas.json" with { type: "json" };
import type { OrderAdjusts, OrderNotes } from "./order.ts";

/**
 * Ajustes de «Ordenar» por frase (clave: el chino tal como está en la base): el corte
 * revisado cuando el automático se equivoca y los otros órdenes que también valen.
 * Solo se lee en el servidor, al armar las preguntas.
 */
export const ORDER_ADJUSTS: OrderAdjusts = data.frases;

/** El porqué de cada frase, ya escrito (sin IA en vivo). Sin revisar por la profesora: se puede reportar con la bandera. */
export const ORDER_NOTES: OrderNotes = notes.notas;
