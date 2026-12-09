# Active Context: SYNC 2030

## Foco Actual
- **Fase:** Alineación exacta de los 7 Indicadores de Retorno del **Módulo 4: Medición de Aplicación e Impacto** con el documento oficial y presentación ejecutiva, eliminación absoluta del término `"supuesto"` en todo `src/`, y migración automática de `localStorage` desde cifras previas (`src/data/seedData.js`, `src/context/SyncContext.jsx`, `src/components/views/MedicionView.jsx`, `src/components/views/medicion/KpiCard.jsx` y `src/components/views/medicion/KpiEditModal.jsx`).
- **Estado de código:** `npm run build` pasa limpiamente sin errores ni advertencias. Cero apariciones de la cadena `"supuesto"` en todo `src/` y cero términos prohibidos de UI. Las 7 pruebas funcionales de gobernanza y el control de acceso por responsable (RBAC) permanecen intactos.

## Decisiones e Implementaciones Recientes

### 0. Alineación Ejecutiva de los 7 Indicadores de Retorno y Migración de `localStorage` (`seedData.js`, `SyncContext.jsx`, `MedicionView.jsx`, `KpiCard.jsx`, `KpiEditModal.jsx`)
- **Métricas Oficiales Exactas (`RETURN_KPIS` en `src/data/seedData.js`):**
  1. **Horas de reuniones en vivo:** Línea Base `11 h/semana` · Actual `4.5 h/semana` (*En trayectoria*) · Meta Sem 12 `≤ 3 h/semana` (reducción del -60% o superior).
  2. **Bienestar digital:** Línea Base `54.6 / 100` (equiv. 3.9/5 fatiga digital inicial) · Actual `72 / 100` (*En trayectoria*) · Meta Sem 12 `75 / 100`.
  3. **Conflictos escalados a gerencia:** Línea Base `6 por trimestre` · Actual `2 casos/trimestre` (*Meta Consolidada*) · Meta Sem 12 `≤ 3 por trimestre` (-50%).
  4. **Confianza intercultural:** Línea Base `3.1 / 5.0` · Actual `3.6 / 5.0` (*En trayectoria*) · Meta Sem 12 `3.8 / 5.0`.
  5. **Entregas a tiempo:** Línea Base `58%` · Actual `81%` (*En trayectoria*) · Meta Sem 12 `85%`.
  6. **Retrabajo por entrega:** Línea Base `34%` · Actual `24%` (*En trayectoria*) · Meta Sem 12 `≤ 20%`.
  7. **Mejoras del equipo aplicadas:** Línea Base `0.3 por sprint` · Actual `1 mejoras/sprint` (*Meta Consolidada*) · Meta Sem 12 `≥ 1.0 por sprint`.
- **Regla de Confianza Ejecutiva (0 ocurrencias de `"supuesto"`):**
  - Se eliminaron todas las etiquetas `(supuesto)` de las metas de tarjetas y modales.
  - Pie de tarjeta en `KpiCard.jsx` y referencia en `KpiEditModal.jsx` actualizados a `"Objetivo auditado Sem 12"`.
  - Banner ejecutivo superior de `MedicionView.jsx` actualizado a *"comparando la línea base medida contra los objetivos operativos de la Semana 12"*, con cálculo dinámico en vivo de reuniones (`4.5 h/sem`, `-59% · Meta: ≤ 3 h`) y bienestar digital (`72 / 100`).
- **Migración Automática en `localStorage` (`SyncContext.jsx`):**
  - `migrateReturnKpis` con sello `KPI_SCHEMA_VERSION = '2030-official-v2'` detecta cualquier registro previo en `sync2030_state_v4` (cifras antiguas como `15 h/semana`, `48 / 100`, `62%` o `35%`) y actualiza automáticamente el estado al cargar la página sin requerir borrado manual de caché, preservando a la vez futuras ediciones manuales del usuario una vez migrado.

### 1. Control de Acceso por Responsable (RBAC) y Privacidad de Sesiones y Minutas (`accessControl.js` y `SyncContext.jsx`)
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
