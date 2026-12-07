# Mapa de integración UX

| Superficie | Presencia | Ubicación / regla |
|---|---|---|
| Inicio alumno | Baja | Reutilizar instancia existente; bienvenida solo primera visita, regreso estático |
| Onboarding (si existe) | Media | Junto a bienvenida, no crear flujo nuevo |
| Práctica anverso | Ninguna por defecto | No competir con hanzi/trazos/audio; pista solo solicitada y sin revelar respuesta |
| Práctica reverso | Baja | Feedback después de autoevaluar si hay espacio/tiempo; nunca retrasar avance |
| Ficha ampliada / cultura | Contextual | Junto a nota abierta por usuario; no reemplazar fuente o contenido |
| Resultados | Media | Una celebración por sesión realmente terminada; datos y CTA primero |
| Perfil | Baja | Preservar uso existente o estático; no repetir bienvenida |
| Inicio docente | Mínima | No duplicar decoración existente |
| Crear/revisar lección | Mínima | Solo orientación de estado vacío si corresponde |
| Panel resultados docente | Ninguna | Priorizar semáforo y datos |
| Presentación compartida | Ninguna | Sin distracciones |
| Configuración | Ninguna | Preferencias nativas existentes |
| Error / carga | Baja | Nunca sustituir mensaje accesible o indicador real |

## Orden de implementación
1. Inventariar rutas, eventos, i18n, variantes existentes y tests en rama xiaomo-lab; confirmar estado del #22 y no alterar su alcance.
2. Revisar esta propuesta con manifest y API reales de v0.8.1; adaptar nombres sin duplicar configuración. Los JSON de diseño son contrato de intención, no catálogo runtime paralelo. Integrar mensajes en messages/* existente, sin duplicar traducciones.
3. Extender Xiaomo Lab con escenarios y estados, usando componente real. Validar las combinaciones, cooldown, reducción de movimiento y fallback.
4. Piloto en inicio alumno (sin nueva decoración), pista solicitada y resultados si existen; preservar comportamiento. Implementar autoevaluación solo si no interrumpe flujo. Después estados vacíos docentes.
5. Revisar con usuario antes de extender a pantallas restantes. No crear achievements, onboarding, tracking, nuevas rutas productivas o ejercicios inexistentes para justificar una mascota.
6. Ejecutar pruebas y reportar diferencias frente a la propuesta; commits locales separados, sin push/PR sin autorización.
