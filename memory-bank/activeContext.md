# Active Context: SYNC 2030

## Foco Actual
- **Fase:** Control de acceso basado en responsable (RBAC) en aprobaciones humanas y privacidad estricta en reuniones, videollamadas, Sala de Alineación y minutas (`src/utils/accessControl.js`, `src/context/SyncContext.jsx`, `GemeloSincroniaView.jsx`, `MeetingsDrawer.jsx`, `PanelGlobalView.jsx`, `TopBar.jsx` y `CallRoomModal.jsx`), preservando la visibilidad 100% pública del **Tablero por Valor**.
- **Estado de código:** `npm run build` pasa limpiamente en ~1.68s sin errores ni advertencias. Verificado que al cambiar de usuario a **Fernando Garrido** se ocultan los botones de aprobación en solicitudes de **Jorge Moranchel** mostrando `"Pendiente de resolución por: Jorge Moranchel"`, y no aparecen reuniones privadas ajenas (ej. `test`), ni acceso a su sala, ni su banner o minuta en el panel de Fernando. Las 7 pruebas funcionales y el orden incondicional de 43 Hooks en `CallRoomModal.jsx` permanecen intactos.

## Decisiones e Implementaciones Recientes

### 0. Control de Acceso por Responsable (RBAC) y Privacidad de Sesiones y Minutas (`accessControl.js` y `SyncContext.jsx`)
- **Restricción Estricta de Aprobación Humana (`GemeloSincroniaView.jsx` y `SyncContext.jsx`):**
  - Cada solicitud incluye explícitamente `responsable`, `responsableId`, `destinatario` y `destinatarioId` (además de normalizar retrocompatiblemente solicitudes existentes en `localStorage`).
  - Solo cuando el usuario activo en sesión (`currentUser.nombre` / `currentUser.id`) coincide con el responsable asignado se muestran y habilitan las acciones operativas (`Confirmar / Aprobar`, `Posponer`, `Solicitar detalles por correo`, `Rechazar`), blindadas tanto en la UI como en los mutadores de `SyncContext`.
  - Usuarios no responsables visualizan en su lugar la insignia informativa `"Pendiente de resolución por: [Nombre del Responsable]"`.
- **Privacidad de Reuniones, Convocatorias y Llamadas (`MeetingsDrawer.jsx`, `PanelGlobalView.jsx`, `TopBar.jsx`, `CallRoomModal.jsx`):**
  - Todo objeto de reunión contiene `convocadoPor` y `participantes` (`[nombre, ...]`) / `participanteIds`.
  - `visibleMeetings` y `openCallRoom` filtran estrictamente para mostrar y dar acceso a videollamada o Sala de Alineación únicamente cuando el usuario activo es el organizador (`convocadoPor`), fue invitado explícitamente (`participantes`), o delegó a su Gemelo Digital (`delegated_twin`).
- **Privacidad de Minutas y Resúmenes de Llamada (`PanelGlobalView.jsx` y `GemeloSincroniaView.jsx`):**
  - El banner `"Minuta Automática Registrada"` (`visibleLatestCallMinute`) y el listado `"Resumen de Reuniones Recientes"` (`visibleRecentMeetings`) se filtran con `canUserViewMinute` para mostrarse exclusivamente a quienes estuvieron presentes en la sesión (`participants`) o cuyos Gemelos asistieron en su representación (`coveredAbsentees`).
- **Visibilidad Compartida del Tablero por Valor (`TableroValorView.jsx`):**
  - El Kanban de 4 columnas, límites WIP y Semáforo Cultural permanecen 100% visibles para todos los integrantes sin importar la sede.

### 1. Cuadrícula Multi-Gemelo Simultánea en la Llamada (`src/components/meetings/CallRoomModal.jsx`)
- **Eliminación del Selector Desplegable Único:** Ya no se alterna un solo Gemelo en una tarjeta única. Cuando una reunión cuenta con 2 o más integrantes delegados (por ejemplo, **Jorge Moranchel** en Berlín y **Alan Gadiel** en Tokio), la cuadrícula renderiza en simultáneo una tarjeta dedicada para **cada Gemelo presente** junto a la tarjeta del usuario local (además de permitir sumar en vivo a otros Gemelos ausentes sin reemplazar los actuales).
- **Identidad Visual por Sede y Controles Individuales por Tarjeta:**
  - Avatar e iniciales con paleta distintiva por sede: **Berlín** (`🇩🇪 CET · UTC+1`, esmeralda), **Tokio** (`🇯🇵 JST · UTC+9`, rosa) y **Guadalajara** (`🇲🇽 CST · UTC-6`, ámbar).
  - Nombre completo, handle de mención (`@Jorge`, `@Alan`), rol y sede local con su jornada activa (`09:00 a 18:00`).
  - Indicador individual de estado en tiempo real (`En línea · Escuchando`, `Pensando...`, `Hablando...`) y ecualizador animado exclusivo cuando ese Gemelo emite voz.
  - Botón individual de silenciar/activar voz (`Volume2` / `VolumeX`) por Gemelo para escuchar únicamente a quien se desee, con cola secuencial asíncrona de locución (`speakTwinTurnAsync`) para que las voces no se encimen cuando responden varios Gemelos.

### 2. Mención Natural, Chips Rápidos y Enrutamiento Inteligente (`CallRoomModal.jsx` y `gemeloService.js`)
- **Motor `resolveTargetTwins`:**
  - Detecta etiquetas explícitas (`@Jorge`, `@Alan`, `@Todos`, `@Equipo`) y vocativos naturales al inicio o cuerpo de la frase (*"Jorge, ¿en qué vas?"*, *"Alan, ¿cómo va Tokio?"*, *"Alan, ¿sabes en qué está atorado Jorge?"*).
  - Cuando no se menciona a nadie específico o se habla al `"equipo"` / `"todos"`, enruta al Gemelo más relevante según la sede o dominio técnico consultado, o coordina respuestas concisas en orden de ambos Gemelos presentes (pasando al segundo Gemelo lo que acaba de responder el primero en `peerTurnReplies` para que complemente sin repetir).
- **Chips Rápidos de Mención:** Barra superior sobre el input de texto con chips clicables (`[@Jorge]`, `[@Alan]`, `[@Todos]`) que insertan o alternan la etiqueta con un solo clic.

### 3. Contexto Compartido Global, Validación Cruzada y Minutas Inter-Sede (`gemeloService.js` y `SyncContext.jsx`)
- **Conocimiento de Todo el Equipo:** `buildGemeloSystemPrompt` inyecta los perfiles, husos horarios, jornadas activas y reportes vigentes de **todos los integrantes de SYNC 2030**, permitiendo que un Gemelo responda con naturalidad sobre el bloqueo o estado de otro compañero y cómo impacta a su propia sede.
- **Minutas Consolidadas con Dependencias Cruzadas:** Al finalizar la llamada, `buildCallSessionMinute` y `finalizeLiveCallSession` consolidan en `SyncContext` los acuerdos multi-gemelo, las solicitudes pendientes en semáforo rojo y la lista de **dependencias y bloqueos cruzados entre sedes** (`crossSiteDependencies`), visibles tanto en `PanelGlobalView.jsx` como en `GemeloSincroniaView.jsx`.

### 4. Conexión Directa a Groq (`temperature: 0.6`), System Prompt de Colega Corporativo y JSON Estricto
- **Eliminación Total de Plantillas e Interceptores Locales:** Se suprimió por completo `buildContingencyFallbackResponse` y cualquier cadena fija repetitiva. Todo mensaje del usuario se envía junto con los **últimos 4 mensajes** del historial conversacional a `${baseUrl}/chat/completions` en modo JSON (`response_format: { type: 'json_object' }`).
- **Descubrimiento y Resiliencia de Modelos Groq:** Se mantiene `llama-3.3-70b-versatile` como modelo primario y se incorpora caché de sesión de modelos activos en la cuenta Groq (`openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `openai/gpt-oss-20b`) evitando que errores HTTP 404 de modelos retirados provoquen caídas silenciosas.
- **Diferenciación Semántica Precisa:** Saludos, cortesía, consultas de día/hora y preguntas informativas sobre fechas de entrega o estimaciones responden con honestidad según los reportes (`esSolicitudCambio: false`, `nivelRiesgo: "VERDE"`). Únicamente las peticiones formales de alterar fechas pactadas, añadir pantallas/módulos fuera de alcance o modificar especificaciones aprobadas activan `esSolicitudCambio: true`, extraen `solicitudDetalle` conciso y despliegan la burbuja destacada en **Semáforo Rojo** en `CallRoomModal.jsx`.

## Siguientes Pasos
- Los 4 módulos principales y las 7 pruebas funcionales de gobernanza operan sincronizados de extremo a extremo.
