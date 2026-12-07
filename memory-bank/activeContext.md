# Active Context: SYNC 2030

## Foco Actual
- **Fase:** Presencia simultánea **Multi-Gemelo** en videollamada (`CallRoomModal.jsx`), cumplimiento estricto del orden incondicional de **43 Hooks de React** antes del retorno anticipado (`if (!activeCallMeeting) return null;`), enrutamiento inteligente por mención (`@Jorge`, `@Alan`, `@Todos` y lenguaje natural), contexto compartido global para **validación cruzada entre integrantes ausentes** y conversación libre con **Groq (`llama-3.3-70b-versatile`)** sin respuestas enlatadas repetitivas, 100% implementada y verificada.
- **Estado de código:** `npm run build` pasa limpiamente en ~1.62s sin errores ni advertencias. Cero cambios de orden de Hooks al abrir o cerrar `CallRoomModal.jsx` (43 hooks incondicionales verificados tanto cerrado como abierto). Cero términos prohibidos en la UI (100% conforme a la Regla de Producto Real) y las 7 pruebas funcionales operativas intactas.

## Decisiones e Implementaciones Recientes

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

### 4. Conversación Libre en Groq sin Respuestas Enlatadas y Gobernanza en Semáforo Rojo
- Se eliminó definitivamente el fallback rígido repetitivo. Ante preguntas generales o de contexto (*"¿Cuál es el horario de Jorge?"*, *"¿En qué sede está?"*, *"Gracias, sería todo"*), Groq (y el respaldo offline) contestan de forma directa, breve y humana en 1 o 2 oraciones.
- Se mantiene intacta la regla inviolable *"El humano siempre aprueba"*: cualquier solicitud de cambio de alcance, fechas o tareas se declina amablemente en vivo, se registra como solicitud pendiente para aprobación humana en `SyncContext` y se marca obligatoriamente en **Semáforo Rojo** (`nivelRiesgo: "ROJO"`, `riskLevel: "rojo"`).

## Siguientes Pasos
- Los 4 módulos principales y las 7 pruebas funcionales de gobernanza operan sincronizados de extremo a extremo.
