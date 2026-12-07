# Active Context: SYNC 2030

## Foco Actual
- **Fase:** Conexión conversacional real del **Gemelo de Sincronía** con **Groq (`llama-3.3-70b-versatile`, `temperature: 0.4`)**, clasificación dinámica de solicitudes de cambio (`esSolicitudCambio`), barra de **"Intervenciones sugeridas"** en `CallRoomModal.jsx` y resiliencia de audio cuando no existe micrófono de entrada (`getUserMedia`), 100% completada y verificada.
- **Estado de código:** `npm run build` pasa limpiamente en 1.80s sin errores ni advertencias. Cero términos prohibidos en la UI (100% conforme a la Regla de Producto Real).

## Decisiones e Implementaciones Recientes

### 1. Conexión Conversacional Real con Groq sin Plantillas Fijas (`src/services/gemeloService.js`)
- **Eliminación de Plantillas Repetitivas:** Se eliminaron el `switch/if-else` que recitaba el reporte completo cuando el texto no coincidía por palabras clave y la sobreescritura literal fija de respuestas.
- **Petición Real a Groq:** Cada mensaje libre del usuario (escrito o dictado por voz) se envía a `https://api.groq.com/openai/v1/chat/completions` con el modelo `llama-3.3-70b-versatile` (respaldo secundario `llama-3.1-8b-instant`), `temperature: 0.4`, historial reciente de la conversación y `response_format: { type: "json_object" }`.
- **Resolución de Credencial:** Prioriza `localStorage` (`sync2030_ai_api_key`), `import.meta.env.VITE_GROQ_API_KEY` e `import.meta.env.VITE_AI_API_KEY` con saneamiento automático de comillas y espacios.
- **System Prompt Conversacional y Estricto:**
  - Inyecta la identidad del integrante representado (ej. Jorge Moranchel, Ingeniero de IA en Berlín, u otro integrante delegado) y su reporte vigente de avances, pendientes y bloqueos.
  - Si consultan avances, estado, bloqueos o saludan: responde de forma natural, concisa y humana enfocándose únicamente en lo preguntado sin soltar todo el reporte en un solo bloque.
  - Si solicitan **cualquier cambio** (pantallas, fechas, colores, seguridad, endpoints, módulos o tareas, incluso con lenguaje coloquial o errores tipográficos): clasifica `esSolicitudCambio: true`, declina amablemente confirmar el compromiso en vivo explicando que tomará nota para notificar al responsable humano y resume la intención en `solicitudDetalle`.
- **Contrato JSON Oficial:**
  `{ textoRespuesta, esSolicitudCambio, solicitudDetalle, nivelRiesgo: "VERDE | AMARILLO | ROJO" }`.

### 2. Chat de Videollamada, Burbujas Dinámicas, Sugerencias y Resiliencia de Audio (`src/components/meetings/CallRoomModal.jsx`)
- **Burbujas por Clasificación y Registro Inmediato:**
  - `esSolicitudCambio === true`: Pinta la burbuja del Gemelo en **rojo**, muestra el cambio detectado con su nivel de riesgo y llama inmediatamente a `addSuggestedRequest` en `SyncContext` para que aparezca al instante en la bandeja de *Solicitudes y Aprobaciones*.
  - `esSolicitudCambio === false`: Responde de forma fluida y natural en la burbuja **azul** estándar.
- **Barra Discreta de "Intervenciones sugeridas":** Ubicada en el panel del chat sobre el campo de texto libre 100% operativo con accesos rápidos: *"¿Qué avances llevas?"*, *"¿Tienes algún bloqueo?"*, *"Necesitamos mover la entrega al viernes"* y *"¿Puedes agregar un endpoint más?"*.
- **Continuidad sin Micrófono (`getUserMedia`):** Si el navegador o dispositivo no cuenta con micrófono de entrada, la sala permanece 100% activa mostrando un aviso sutil, manteniendo habilitados tanto el chat escrito como la reproducción de voz del Gemelo por los altavoces (`window.speechSynthesis`).

## Siguientes Pasos
- Los 4 módulos principales y las 7 pruebas funcionales operativas se mantienen verificados y listos para operación continua.
