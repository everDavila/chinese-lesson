# Xiaomo Experience v0.9 · propuesta para validación

## Rol y personalidad
Xiaomo (小墨) es compañero de aprendizaje, no profesor, evaluador ni chatbot. Curioso, tranquilo, breve y respetuoso con adultos. Su función es orientar, celebrar progreso real y reducir fricción. No atribuir emociones al usuario ni convertir errores en castigos. No inventar explicaciones lingüísticas, resultados o logros.

## Principios
- Priorizar hanzi, pinyin, audio y ejemplos. En presentación docente y durante audio o trazos: sin mascota animada; preferir ocultarla durante la presentación.
- Una mascota visible por región de interacción, máximo una por pantalla activa. No superponer contenido ni mover botones. Reservar espacio.
- Una aparición significativa vale más que una mascota permanente. Sin bucles por defecto, sin sonidos propios, sin notificaciones de culpa ni rachas inventadas.
- Mantener ilustraciones aprobadas, halo CSS oscuro, rojo del collar, tokens existentes. 48 px mínimo, 64 preferido; SVG aprobado hasta 32 px. No sustituir marca/favicon.
- La frase breve en chino es opcional y complementaria. Mostrar traducción según idioma y pinyin solo cuando el usuario lo permita; nunca revelar la respuesta en anverso. Usar lang adecuado, no texto incrustado en imagen.
- En HSK inicial preferir una frase breve; las frases aquí no tienen certificación HSK, requieren revisión lingüística docente antes de etiquetar nivel.

## Retroalimentación
El MVP usa cuatro autoevaluaciones: No la sé, Me costó, Bien, Fácil. No equivalen a acierto/error objetivo. Usar los eventos rating correspondientes solo después de confirmar la valoración. Correct/incorrect son opcionales únicamente si existe un ejercicio objetivamente evaluado. No bloquear la transición ni introducir espera obligatoria para una animación. Si la tarjeta avanza inmediatamente, usar feedback estático no intrusivo o suprimir mascota.

## Movimiento y frecuencia
Consultar xiaomo-behaviors.json. Cooldown global 15 s para animaciones no esenciales, no para texto o estado funcional. Máximo un movimiento simultáneo. Las animaciones de carga se permiten tras 800 ms y pasan a estático a los 5 s; el indicador funcional continúa. Pausa manual distinta de reduced motion. No descargar WebP animado cuando reduced motion esté activo. Al ocultar la pestaña o desmontar cancelar temporizadores y movimientos. No reproducir de nuevo por rerender, cambio de idioma o tema.

Las frecuencias son límites, no obligaciones: once_account requiere mecanismo existente de persistencia; si no existe, omitir o usar once_session sin prometer persistencia. once_card se vincula al intento/tarjeta estable; once_practice al identificador de sesión de práctica; once_achievement al logro real. No crear telemetría ni almacenamiento nuevo sin autorización. En conflicto, el estado funcional más importante gana; no encolar celebraciones obsoletas.

## Animación pesada
allowHeavy solo para logro excepcional confirmado y visible, nunca precarga, nunca bucle general. Si ahorro de datos, movimiento reducido o contexto no apto: pose estática. Los WebP por fotogramas contienen una pose propia: no combinar con una expresión arbitraria. En la matriz, ink-reassemble utiliza default según fallback del manifest v0.8. Claude debe confirmar contra el manifest actual.
