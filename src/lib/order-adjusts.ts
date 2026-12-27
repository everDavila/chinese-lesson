import data from "../../contenido/ordenar-ajustes.json" with { type: "json" };
import type { OrderAdjusts } from "./order.ts";

/**
 * Ajustes de «Ordenar» por frase (clave: el chino tal como está en la base): el corte
 * revisado cuando el automático se equivoca y los otros órdenes que también valen.
 * Solo se lee en el servidor, al armar las preguntas.
 */
export const ORDER_ADJUSTS: OrderAdjusts = data.frases;
