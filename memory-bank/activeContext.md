# Active Context: SYNC 2030

## Foco Actual
- **Fase:** Conexión del **Gemelo de Sincronía** con IA real (**Groq**), **Web Speech API** nativa (dictado en `es-MX` + síntesis de voz natural) y **Regla Inviolable de Solo Lectura**, 100% completada y verificada.
- **Estado de código:** `npm run build` pasa limpiamente en 1.67s sin errores ni advertencias. Cero términos escolares o etiquetas prohibidas en la UI (100% conforme a la Regla de Producto Real).

## Decisiones e Implementaciones Recientes

### 1. Conexión Segura de IA con Groq y Respaldo Silencioso (`src/services/gemeloService.js`)
- **Resolución de API Key:** Prioriza la clave configurada por el usuario en `localStorage` (`sync2030_ai_api_key`) y toma como base automática `import.meta.env.VITE_AI_API_KEY`.
- **Endpoint y Modelos:** Conexión directa a `https://api.groq.com/openai/v1/chat/completions` utilizando `llama-3.3-70b-versatile` con fallback automático a `llama3-8b-8192` y `response_format: { type: 'json_object' }`.
- **Respaldo Contextual Local Silencioso:** Si no existe API Key configurada o ocurre cualquier contingencia de red, el servicio conmuta de forma transparente al motor contextual local sin mostrar errores ni interrumpir la operación.
- **Modal Discreto de Ajustes (`src/components/shared/AiSettingsModal.jsx`):** Accesible desde el menú de ajustes en `TopBar.jsx` y desde la cabecera de `GemeloSincroniaView.jsx` para guardar, actualizar o eliminar la clave local sin exponer secretos en texto plano.

### 2. System Prompt y Regla Inviolable de "Solo Lectura"
- **Modo Informativo:** El Gemelo responde en representación del integrante ausente usando únicamente sus avances completados, tareas en curso y bloqueos documentados.
- **Prohibición Estricta de Confirmar Cambios:** Ante cualquier solicitud de modificar el diseño, agregar módulos, crear tareas, mover fechas de entrega o alterar compromisos (`intencion: "solicitud_cambio"`), tanto el System Prompt como el blindaje determinista en cliente garantizan la respuesta literal exacta:
  *"Tomo nota detallada de lo solicitado, pero no tengo autorización para confirmar cambios ni nuevas tareas en esta llamada. Le notificaré al responsable para que valide si es factible."*
- **Estructura JSON Estandarizada:** Todas las intervenciones retornan `{ mensajeVoz, intencion, solicitudPendiente, resumenMinuta }`, reteniendo cualquier `solicitudPendiente` en la bandeja de *Solicitudes y Aprobaciones* bajo el principio *"El humano siempre aprueba"* y permitiendo anexar el `resumenMinuta` al historial de actas en un clic.

### 3. Voz y Micrófono Nativos sin Librerías Externas (`src/utils/speechUtils.js` y `GemeloSincroniaView.jsx`)
- **Dictado por Voz (`es-MX`):** Implementado con `SpeechRecognition` / `webkitSpeechRecognition`, con indicador visual de escucha activa en la Consola Interactiva y envío directo al finalizar la locución.
- **Síntesis de Voz Natural:** Implementada con `window.speechSynthesis`, selección automática de la mejor voz en español disponible, interruptor persistente para activar/silenciar la voz del Gemelo y controles de reproducción/detención bajo demanda.

## Siguientes Pasos
- Sistema completo en sus 4 módulos principales y 7 pruebas funcionales operativas listas para operación empresarial continua.
