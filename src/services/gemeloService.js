/**
 * Servicio de Inteligencia Cultural y Gemelo de Sincronía (SYNC 2030)
 * Conexión conversacional real con Groq (llama-3.3-70b-versatile, temp 0.4)
 * en formato JSON estricto con clasificación automática de solicitudes de cambio.
 */

export const GROQ_API_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
export const GROQ_PRIMARY_MODEL = 'llama-3.3-70b-versatile';
export const GROQ_FALLBACK_MODEL = 'llama-3.1-8b-instant';
export const GROQ_TEMPERATURE = 0.4;
export const AI_API_KEY_STORAGE_KEY = 'sync2030_ai_api_key';

/**
 * Limpia espacios o comillas accidentales alrededor de una credencial
 */
function sanitizeApiKey(raw) {
  if (!raw) return '';
  return String(raw).trim().replace(/^['"]+|['"]+$/g, '').trim();
}

/**
 * Obtiene la API Key activa priorizando localStorage, VITE_GROQ_API_KEY y VITE_AI_API_KEY
 */
export function getEffectiveAiApiKey() {
  let localKey = '';
  if (typeof window !== 'undefined') {
    try {
      localKey = sanitizeApiKey(localStorage.getItem(AI_API_KEY_STORAGE_KEY));
    } catch {
      localKey = '';
    }
  }
  if (localKey) return localKey;

  const envGroqKey =
    typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_GROQ_API_KEY
      ? sanitizeApiKey(import.meta.env.VITE_GROQ_API_KEY)
      : '';
  if (envGroqKey) return envGroqKey;

  const envAiKey =
    typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_AI_API_KEY
      ? sanitizeApiKey(import.meta.env.VITE_AI_API_KEY)
      : '';

  return envAiKey;
}

/**
 * Devuelve metadatos seguros sobre el estado de configuración de la credencial de IA
 */
export function getAiConnectionStatus() {
  let localKey = '';
  if (typeof window !== 'undefined') {
    try {
      localKey = sanitizeApiKey(localStorage.getItem(AI_API_KEY_STORAGE_KEY));
    } catch {
      localKey = '';
    }
  }

  const envKey =
    typeof import.meta !== 'undefined' && import.meta.env
      ? sanitizeApiKey(import.meta.env.VITE_GROQ_API_KEY || import.meta.env.VITE_AI_API_KEY)
      : '';

  const activeKey = localKey || envKey;
  const source = localKey ? 'local' : envKey ? 'env' : 'none';

  let maskedKey = '';
  if (activeKey.length > 8) {
    maskedKey = `${activeKey.slice(0, 4)}••••••••${activeKey.slice(-4)}`;
  } else if (activeKey.length > 0) {
    maskedKey = '••••••••';
  }

  return {
    hasKey: Boolean(activeKey),
    source, // 'local' | 'env' | 'none'
    hasEnvKey: Boolean(envKey),
    hasLocalKey: Boolean(localKey),
    maskedKey,
    primaryModel: GROQ_PRIMARY_MODEL,
    fallbackModel: GROQ_FALLBACK_MODEL,
  };
}

/**
 * Guarda o actualiza una API Key personalizada en localStorage
 */
export function saveCustomAiApiKey(rawKey) {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = sanitizeApiKey(rawKey);
    if (!trimmed) {
      localStorage.removeItem(AI_API_KEY_STORAGE_KEY);
    } else {
      localStorage.setItem(AI_API_KEY_STORAGE_KEY, trimmed);
    }
  } catch {
    // Silencioso ante restricciones del navegador
  }
}

/**
 * Elimina la API Key personalizada de localStorage (restaurando la variable de entorno si existe)
 */
export function clearCustomAiApiKey() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(AI_API_KEY_STORAGE_KEY);
  } catch {
    // Silencioso
  }
}

// Casos interculturales frecuentes para la Consola de Reunión del Módulo 2
export const CULTURAL_PRESETS = [
  {
    id: 'preset-tokio-deadline',
    label: 'Tokio (Alto contexto / Cortesía indirecta)',
    originSite: 'tokio',
    author: 'Alan Gadiel',
    siteLabel: 'Tokio',
    email: 'alan.gadiel@sync2030.global',
    rawText: 'Quizá sería posible revisar esto con más calma.',
    context: 'Discusión sobre la fecha de entrega del Sistema de Diseño v2.',
  },
  {
    id: 'preset-berlin-direct',
    label: 'Berlín (Bajo contexto / Crítica técnica directa)',
    originSite: 'berlin',
    author: 'Jorge Moranchel',
    siteLabel: 'Berlín',
    email: 'jorge.moranchel@sync2030.global',
    rawText: 'Esto está mal, hay que rehacerlo.',
    context: 'Revisión técnica de integración de contratos de API.',
  },
  {
    id: 'preset-berlin-scope',
    label: 'Berlín (Solicitud de cambio / Nuevo módulo)',
    originSite: 'berlin',
    author: 'Jorge Moranchel',
    siteLabel: 'Berlín',
    email: 'jorge.moranchel@sync2030.global',
    rawText: 'Necesitamos agregar un nuevo módulo de analíticas en este sprint para cerrar el ciclo.',
    context: 'Petición sobrevenida durante la sesión de alineación.',
  },
  {
    id: 'preset-gdl-speed',
    label: 'Guadalajara (Consulta puntual de avances)',
    originSite: 'guadalajara',
    author: 'Brayan Beltrán',
    siteLabel: 'Guadalajara',
    email: 'brayan.beltran@sync2030.global',
    rawText: '¿Qué avances llevas esta semana y si tienes algún bloqueo?',
    context: 'Sincronización operativa de entregables entre sedes.',
  },
];

// Reportes iniciales por integrante activo ("Mi Reporte al Gemelo")
export const MEMBER_DEFAULT_REPORTS = {
  'osvaldo-meza': {
    advances:
      '1. Tablero por valor estructurado con límite WIP en 2 tarjetas por persona.\n2. Criterios de aceptación estandarizados para pases a producción.\n3. Monitoreo del avance global del sprint 12 sin sobreasignación horaria.',
    pendings:
      '1. Facilitación de sesión de alineación sobre contratos de integración entre sedes.\n2. Revisión de tiempos de respuesta asíncronos en el canal de ingeniería.',
    blockers: 'Pendiente de confirmación del acuerdo de horas de corte entre Guadalajara y Berlín.',
    lastUpdated: 'Hoy a las 09:15 CST',
  },
  'jorge-moranchel': {
    advances:
      '1. Arquitectura del Gemelo de Sincronía desacoplada en capa de servicios.\n2. Motor conversacional conectado en tiempo real con detección semántica de alcance.\n3. Integración de candados inviolables contra compromisos no autorizados.',
    pendings:
      '1. Conexión de interfaz con el Tablero por Valor para sincronización bidireccional.\n2. Pruebas de resiliencia con el protocolo de respaldo manual rotativo.',
    blockers: 'Ninguno crítico en este momento; únicamente esperando validación de payloads finales con Guadalajara.',
    lastUpdated: 'Hoy a las 14:20 CET',
  },
  'alan-gadiel': {
    advances:
      '1. Exportación de tokens de diseño v2 en JSON compatible con Tailwind.\n2. Componentes base en Figma documentados con estados hover y dark mode.\n3. Mapeo de pantallas para el Escudo Anti-Fatiga y salas inmersivas.',
    pendings:
      '1. Alinear con Backend (Brayan Beltrán) las especificaciones de padding en contratos de API.\n2. Ratificar fechas de entrega del sprint evitando horas extraordinarias.',
    blockers: 'Riesgo de sobrecarga si se incorporan nuevos requerimientos sin planificar.',
    lastUpdated: 'Hoy a las 18:30 JST',
  },
  'brayan-beltran': {
    advances:
      '1. Microservicios de sincronización con almacenamiento local robusto.\n2. Reglas de cálculo horario de zonas UTC+9, UTC+1 y UTC-6.\n3. Enrutamiento del Escudo Anti-Fatiga para envíos programados.',
    pendings:
      '1. Pruebas de integración de endpoints con el sistema de tokens de diseño.\n2. Validar con Berlín el esquema GraphQL antes del release.',
    blockers: 'Se requiere consenso sobre la validación estricta de esquemas antes de desplegar.',
    lastUpdated: 'Hoy a las 11:00 CST',
  },
  'nicholas-sotelo': {
    advances:
      '1. Esquema de métricas para el % de aplicación de las 8 prácticas.\n2. Auditoría del Semáforo Cultural y contadores regresivos de 24 horas.\n3. Normalización de registros de decisiones para auditoría continua.',
    pendings:
      '1. Consolidar el panel de indicadores de retorno (horas en vivo, bienestar digital).\n2. Automatizar asignación de embajadores neutrales en conflictos nivel rojo.',
    blockers: 'A la espera del cierre de la jornada de Berlín para consolidar datos de la semana.',
    lastUpdated: 'Hoy a las 10:45 CST',
  },
  'ivan-ortega': {
    advances:
      '1. Matriz de validación para las 7 reglas operativas de SYNC 2030.\n2. Auditoría de accesibilidad y consistencia de diseño en desktop.\n3. Verificación de compilación limpia y ausencia de dependencias externas.',
    pendings:
      '1. Revisar trazabilidad de minutas entre sesiones asíncronas.\n2. Inspeccionar flujo de solicitudes de aclaración por correo.',
    blockers: 'Ninguno crítico.',
    lastUpdated: 'Hoy a las 15:10 CET',
  },
  'fernando-garrido': {
    advances:
      '1. Documentación de políticas de agenda previa de 24 horas y actas oficiales.\n2. Lineamientos del Escudo Anti-Fatiga (pausas de 10 min tras 2h inmersivas).\n3. Glosario intercultural para Tokio, Berlín y Guadalajara.',
    pendings:
      '1. Archivar minutas de la sesión táctica semanal.\n2. Revisar índice de respuestas asíncronas dentro de las 24 horas hábiles.',
    blockers: 'Requiere firmas de aprobación humana en dos minutas pendientes.',
    lastUpdated: 'Hoy a las 17:50 JST',
  },
};

/**
 * Análisis cultural auxiliar para enriquecer tarjetas del Traductor de Tono en el Módulo 2
 */
export function analyzeCulturalTone(rawText, originSite = 'tokio') {
  const text = (rawText || '').trim();
  const lower = text.toLowerCase();

  // Alto contexto / cortesía indirecta (Tokio)
  if (
    lower.includes('con más calma') ||
    lower.includes('con mas calma') ||
    lower.includes('quizá sería posible') ||
    lower.includes('quiza seria posible') ||
    lower.includes('revisar esto luego') ||
    lower.includes('pensarlo un poco más') ||
    lower.includes('pensarlo un poco mas')
  ) {
    return {
      type: 'cultural_translation',
      isScopeChange: false,
      originalText: text,
      detectedCulture: 'tokio',
      culturalStyle: 'Alto contexto (Comunicación implícita orientada a la armonía relacional)',
      riskLevel: 'amarillo',
      interpretationRisk:
        'Berlín o Guadalajara pueden interpretar erróneamente que la revisión es opcional o de baja prioridad.',
      intendedMeaning:
        'No estoy de acuerdo con la fecha límite propuesta y considero que comprometería la calidad técnica y el diseño del entregable.',
      culturalAdvice:
        'En la cultura empresarial japonesa, el desacuerdo directo con un plazo se formula como una invitación a reflexionar para preservar el consenso del grupo (Wa).',
    };
  }

  // Bajo contexto / crítica técnica directa (Berlín)
  if (
    lower.includes('está mal') ||
    lower.includes('esta mal') ||
    lower.includes('hay que rehacerlo') ||
    lower.includes('no sirve') ||
    lower.includes('bloquea todo') ||
    lower.includes('inaceptable')
  ) {
    return {
      type: 'cultural_translation',
      isScopeChange: false,
      originalText: text,
      detectedCulture: 'berlin',
      culturalStyle: 'Bajo contexto (Directo, pragmático y centrado estrictamente en el artefacto técnico)',
      riskLevel: 'rojo',
      interpretationRisk:
        'Tokio o Guadalajara pueden percibir la frase como un juicio negativo hacia la competencia profesional de la persona.',
      intendedMeaning:
        'Existe un error técnico en el contrato de integración que impide continuar; la crítica se dirige al código, no a la persona.',
      culturalAdvice:
        'En los entornos de ingeniería alemanes, la retroalimentación directa y sin rodeos es sinónimo de rigor profesional y honestidad, no de hostilidad interpersonal.',
    };
  }

  // Iteración rápida (Guadalajara)
  if (
    lower.includes('sobre la marcha') ||
    lower.includes('liberemos hoy') ||
    lower.includes('después arreglamos') ||
    lower.includes('despues arreglamos') ||
    lower.includes('vamos viendo')
  ) {
    return {
      type: 'cultural_translation',
      isScopeChange: false,
      originalText: text,
      detectedCulture: 'guadalajara',
      culturalStyle: 'Ágil iterativo (Orientado a la entrega continua y feedback empírico rápido)',
      riskLevel: 'amarillo',
      interpretationRisk:
        'Berlín puede interpretar falta de disciplina en calidad; Tokio puede percibir riesgo reputacional para el producto.',
      intendedMeaning:
        'Se busca comprobar la hipótesis de negocio cuanto antes con un despliegue controlado, asumiendo una deuda técnica acotada.',
      culturalAdvice:
        'En el ecosistema tecnológico de Guadalajara se privilegia la resolución práctica; conviene formalizar criterios de aceptación mínimos antes del despliegue.',
    };
  }

  return {
    type: 'cultural_translation',
    isScopeChange: false,
    originalText: text,
    detectedCulture: originSite,
    culturalStyle: 'Comunicación profesional estándar',
    riskLevel: 'verde',
    interpretationRisk: 'Bajo riesgo de fricción o malentendido intercultural.',
    intendedMeaning: text,
    culturalAdvice: 'Comunicación directa y alineada a los acuerdos asíncronos de SYNC 2030.',
  };
}

/**
 * Construye el System Prompt conversacional y estricto para Groq (llama-3.3-70b-versatile)
 */
function buildGemeloSystemPrompt({ activeUser, userReport }) {
  const twinName = activeUser?.name || 'Jorge Moranchel';
  const twinRole = activeUser?.role || 'Ingeniero de IA';
  const twinCity = activeUser?.baseCity || 'Berlín';

  const advances = userReport?.advances || 'Sin avances adicionales registrados en el último corte.';
  const pendings = userReport?.pendings || 'Sin tareas pendientes adicionales registradas.';
  const blockers = userReport?.blockers || 'Sin bloqueos activos reportados.';

  return `Eres el Gemelo de Sincronía (IA) en la plataforma empresarial SYNC 2030. Estás participando en una reunión en vivo en representación de ${twinName} (${twinRole}, sede ${twinCity}), quien no pudo conectarse personalmente por diferencia de huso horario.

REPORTE VIGENTE DE ${twinName.toUpperCase()} (TU BASE DE CONOCIMIENTO REAL):
- Avances completados:
${advances}

- Tareas en curso / pendientes:
${pendings}

- Bloqueos actuales:
${blockers}

REGLAS CONVERSACIONALES Y DE NEGOCIO (OBLIGATORIAS E INVIOLABLES):
1. TONO HUMANO, CONCISO Y NATURAL (CERO PLANTILLAS REPETITIVAS):
   - Conversa en español como un colega profesional real y cercano (1 a 3 oraciones fluidas, aptas para leerse por voz).
   - Responde ÚNICAMENTE a lo que el interlocutor te esté preguntando o comentando en ese turno.
   - PROHIBIDO soltar todo el reporte completo en un solo bloque si solo te saludaron, hicieron charla breve, pidieron una aclaración puntual o preguntaron únicamente por un tema (por ejemplo, si solo preguntan "¿tienes algún bloqueo?", habla solo de los bloqueos; si solo saludan, devuelve el saludo con naturalidad y ponte a disposición).
   - No repitas frases idénticas a tus intervenciones previas en la misma llamada ni inventes avances técnicos que no estén en el reporte. Si preguntan por un detalle técnico muy específico que no figura en el reporte, indícalo con naturalidad y ofrece dejarle la pregunta anotada a ${twinName}.

2. DETECCIÓN ESTRICTA DE CUALQUIER SOLICITUD DE CAMBIO ("El humano siempre aprueba"):
   - Si el interlocutor pide, propone, encarga o sugiere CUALQUIER cambio, ajuste o nuevo compromiso —como agregar o cambiar una pantalla, mover/adelantar/retrasar fechas o entregas, cambiar colores o estilos visuales, modificar reglas de seguridad o permisos, crear/alterar endpoints o APIs, agregar módulos, sumar tareas o modificar el alcance del sprint—, SIN IMPORTAR cómo esté redactado, si es coloquial, indirecto o tiene errores tipográficos/ortográficos:
     * Debes clasificar "esSolicitudCambio": true.
     * En "textoRespuesta", declina amablemente confirmar o comprometer el cambio de inmediato usando tus propias palabras naturales (mencionando brevemente qué cambio están pidiendo), y explica que tomarás nota puntual para notificárselo a ${twinName} a fin de que lo evalúe y apruebe personalmente.
     * En "solicitudDetalle", escribe un resumen conciso y limpio en español del cambio solicitado (ej. "Mover la fecha de entrega al viernes" o "Agregar un endpoint adicional al servicio").
     * En "nivelRiesgo", asigna "ROJO" (si afecta fechas de entrega, seguridad, arquitectura, endpoints o alcance del sprint) o "AMARILLO" (si es un ajuste menor de interfaz o forma que igual requiere aprobación humana).

3. CHARLA, AVANCES O MATICES INTERCULTURALES (CUANDO NO PIDEN UN CAMBIO):
   - Si solo saludan, conversan, piden estado/avances/bloqueos o expresan comentarios sin solicitar cambios:
     * "esSolicitudCambio": false
     * "solicitudDetalle": null
     * "nivelRiesgo": "VERDE" para conversación normal o consultas de avance. Usa "AMARILLO" si detectas desacuerdo indirecto de alto contexto (ej. Tokio: "Quizá sería posible revisar esto con más calma") o "ROJO" si hay crítica frontal tensa (ej. "Esto está mal, hay que rehacerlo"), respondiendo con diplomacia profesional.

4. FORMATO DE SALIDA JSON ESTRICTO:
Responde ÚNICAMENTE con un objeto JSON válido usando exactamente estas 4 propiedades:
{
  "textoRespuesta": "Respuesta conversacional natural que dirá o mostrará el Gemelo",
  "esSolicitudCambio": false,
  "solicitudDetalle": null,
  "nivelRiesgo": "VERDE"
}`;
}

/**
 * Ejecuta la petición real a la API de Groq con response_format: { type: "json_object" } y temperatura 0.4
 */
async function fetchGroqCompletion({ apiKey, model, systemPrompt, userPrompt }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(GROQ_API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: GROQ_TEMPERATURE,
        max_tokens: 500,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      throw new Error(`Groq HTTP ${response.status}: ${errBody.slice(0, 160)}`);
    }

    const data = await response.json();
    const rawContent = data?.choices?.[0]?.message?.content;
    if (!rawContent) {
      throw new Error('Respuesta vacía de Groq');
    }

    return JSON.parse(rawContent);
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Normaliza el JSON devuelto por Groq respetando su texto conversacional natural
 */
function normalizeGroqJsonResponse(parsedJson, { rawText, activeUser, culturalHint }) {
  const esSolicitudCambio = Boolean(parsedJson?.esSolicitudCambio);

  const textoRespuesta =
    typeof parsedJson?.textoRespuesta === 'string' && parsedJson.textoRespuesta.trim()
      ? parsedJson.textoRespuesta.trim()
      : typeof parsedJson?.mensajeVoz === 'string' && parsedJson.mensajeVoz.trim()
      ? parsedJson.mensajeVoz.trim()
      : esSolicitudCambio
      ? `Tomo nota de tu petición sobre "${rawText.trim()}", pero como Gemelo no puedo confirmarla en este momento; se la notificaré a ${activeUser.name} para su evaluación.`
      : `Aquí sigo atento en representación de ${activeUser.name} para cualquier duda sobre sus tareas.`;

  const solicitudDetalle = esSolicitudCambio
    ? (typeof parsedJson?.solicitudDetalle === 'string' && parsedJson.solicitudDetalle.trim()) ||
      rawText.trim()
    : null;

  const rawRisk = String(parsedJson?.nivelRiesgo || '').trim().toUpperCase();
  let nivelRiesgo = ['VERDE', 'AMARILLO', 'ROJO'].includes(rawRisk) ? rawRisk : 'VERDE';

  if (esSolicitudCambio && nivelRiesgo === 'VERDE') {
    nivelRiesgo = 'ROJO';
  } else if (!esSolicitudCambio && culturalHint?.riskLevel === 'rojo' && nivelRiesgo === 'VERDE') {
    nivelRiesgo = 'ROJO';
  } else if (!esSolicitudCambio && culturalHint?.riskLevel === 'amarillo' && nivelRiesgo === 'VERDE') {
    nivelRiesgo = 'AMARILLO';
  }

  return {
    textoRespuesta,
    esSolicitudCambio,
    solicitudDetalle,
    nivelRiesgo,
  };
}

/**
 *Respaldo ligero únicamente cuando no existe API Key configurada o no hay conexión a internet
 * (Evita repetir el reporte largo; responde de forma concisa según la pregunta o cambio detectado)
 */
function buildContingencyFallbackResponse({ rawText, activeUser, userReport, culturalHint }) {
  const text = (rawText || '').trim();
  const lower = text.toLowerCase();
  const firstName = (activeUser?.name || 'el responsable').split(' ')[0];

  const looksLikeChangeRequest =
    /(cambiar|cambio|cambiemos|mover|movamos|agregar|agreguemos|añadir|anadir|endpoint|pantalla|color|colores|seguridad|fecha|entrega|viernes|lunes|martes|jueves|deadline|sprint|módulo|modulo|tarea|modificar|alterar)/i.test(
      lower
    ) && !/^(qué|que|cuál|cual|cómo|como)\s+(avances|estado|bloqueos|pendientes)/i.test(lower);

  if (looksLikeChangeRequest) {
    return {
      textoRespuesta: `Entiendo lo que planteas respecto a "${text}", pero no puedo confirmar ese cambio directamente en la llamada. Tomo nota ahora mismo para notificárselo a ${activeUser.name} y que valide si es viable.`,
      esSolicitudCambio: true,
      solicitudDetalle: text,
      nivelRiesgo: 'ROJO',
    };
  }

  if (/^(hola|buenos|buenas|qué tal|que tal|saludos)/i.test(lower) && text.length < 35) {
    return {
      textoRespuesta: `Hola, qué gusto saludarte. Estoy conectado en representación de ${activeUser.name} desde ${activeUser.baseCity}; dime qué te gustaría revisar de su trabajo.`,
      esSolicitudCambio: false,
      solicitudDetalle: null,
      nivelRiesgo: 'VERDE',
    };
  }

  if (/(bloqueo|bloqueado|impedimento|riesgo|problema|atorado)/i.test(lower)) {
    const blockerLine = (userReport?.blockers || 'Por ahora no dejó bloqueos críticos registrados.').trim();
    return {
      textoRespuesta: `Sobre bloqueos, ${firstName} dejó anotado lo siguiente: ${blockerLine}`,
      esSolicitudCambio: false,
      solicitudDetalle: null,
      nivelRiesgo: culturalHint?.riskLevel === 'rojo' ? 'ROJO' : 'VERDE',
    };
  }

  if (/(falta|pendiente|sigue|próximo|proximo|en curso)/i.test(lower)) {
    const pendingLine = (userReport?.pendings || 'Continúa con los acuerdos activos del sprint.')
      .split('\n')[0]
      .replace(/^\d+\.\s*/, '');
    return {
      textoRespuesta: `Ahora mismo ${firstName} tiene en curso principalmente esto: ${pendingLine}`,
      esSolicitudCambio: false,
      solicitudDetalle: null,
      nivelRiesgo: 'VERDE',
    };
  }

  if (/(avance|avances|cómo va|como va|qué lleva|que lleva|estado|reporte|hizo)/i.test(lower)) {
    const firstAdvance = (userReport?.advances || 'Sus entregables del sprint avanzan en tiempo.')
      .split('\n')
      .slice(0, 2)
      .map((l) => l.replace(/^\d+\.\s*/, '').trim())
      .filter(Boolean)
      .join(' Además, ');
    return {
      textoRespuesta: `De parte de ${firstName}, ya quedó listo lo siguiente: ${firstAdvance}`,
      esSolicitudCambio: false,
      solicitudDetalle: null,
      nivelRiesgo: 'VERDE',
    };
  }

  if (culturalHint?.riskLevel === 'amarillo' || culturalHint?.riskLevel === 'rojo') {
    return {
      textoRespuesta: `Tomo nota del comentario para compartirlo con ${activeUser.name} en cuanto inicie su jornada en ${activeUser.baseCity}, manteniendo los acuerdos actuales del tablero.`,
      esSolicitudCambio: false,
      solicitudDetalle: null,
      nivelRiesgo: culturalHint.riskLevel.toUpperCase(),
    };
  }

  return {
    textoRespuesta: `Anotado. Como estoy cubriendo a ${activeUser.name}, puedo comentarte sobre sus avances, pendientes o bloqueos actuales, o bien dejarle registrada cualquier inquietud puntual.`,
    esSolicitudCambio: false,
    solicitudDetalle: null,
    nivelRiesgo: 'VERDE',
  };
}

/**
 * Construye el registro para la bandeja de "Solicitudes y Aprobaciones" en SyncContext
 */
function buildSuggestedRequestFromGroq({
  speaker,
  rawText,
  activeUser,
  groqJson,
  culturalAnalysis,
  callMode = false,
}) {
  const isScope = groqJson.esSolicitudCambio;
  const riskLower = (groqJson.nivelRiesgo || 'VERDE').toLowerCase(); // 'verde' | 'amarillo' | 'rojo'

  // En la llamada en vivo: se registra en Solicitudes y Aprobaciones cuando esSolicitudCambio === true.
  // En la consola intercultural del Módulo 2: también cuando hay fricción intercultural (amarillo/rojo).
  const shouldCreateRequest = callMode ? isScope : isScope || riskLower !== 'verde';
  if (!shouldCreateRequest) {
    return null;
  }

  const effectiveRisk = isScope && riskLower === 'verde' ? 'rojo' : riskLower;

  return {
    id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    requesterName: speaker.name,
    requesterSite: speaker.baseCity,
    requesterEmail:
      speaker.email ||
      `${speaker.id ? speaker.id.replace('-', '.') : 'integrante'}@sync2030.global`,
    representedId: activeUser.id,
    representedName: activeUser.name,
    requestedText: rawText.trim(),
    originalText: rawText.trim(),
    intendedMeaning: isScope
      ? groqJson.solicitudDetalle || rawText.trim()
      : culturalAnalysis.intendedMeaning || rawText.trim(),
    estimatedImpact: isScope
      ? `Solicitud capturada por el Gemelo de ${activeUser.name}; requiere validación humana antes de comprometer alcance o fechas.`
      : null,
    riskLevel: effectiveRisk,
    interpretationRisk: isScope
      ? `Cambio solicitado durante sesión (${groqJson.solicitudDetalle || rawText.trim()}). Pendiente de autorización de ${activeUser.name}.`
      : culturalAnalysis.interpretationRisk,
    culturalAdvice: isScope
      ? `El Gemelo de ${activeUser.name} declinó confirmar el cambio en vivo y lo registró para aprobación humana.`
      : culturalAnalysis.culturalAdvice,
    isScopeChange: isScope,
    gemeloResponse: groqJson.textoRespuesta,
    resumenMinuta: isScope
      ? `${speaker.name} (${speaker.baseCity}) solicitó: "${groqJson.solicitudDetalle || rawText.trim()}". El Gemelo de ${activeUser.name} tomó nota para aprobación humana.`
      : `${speaker.name} (${speaker.baseCity}) conversó con el Gemelo de ${activeUser.name} (${groqJson.nivelRiesgo}).`,
    status: 'pending',
    createdAt: new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }),
    targetCardId: isScope ? 'card-3' : effectiveRisk === 'rojo' ? 'card-2' : 'card-1',
  };
}

/**
 * Adapta el JSON oficial de Groq a la estructura compatible con minutas y consola del Módulo 2
 */
function buildCompatibleStructuredOutput(groqJson, { speaker, activeUser, rawText }) {
  const intencion = groqJson.esSolicitudCambio ? 'solicitud_cambio' : 'consulta_avance';
  const solicitudPendiente = groqJson.esSolicitudCambio
    ? {
        descripcion: groqJson.solicitudDetalle || rawText.trim(),
        solicitadoPor: `${speaker.name} (${speaker.baseCity})`,
        impactoEstimado: `Nivel de riesgo ${groqJson.nivelRiesgo} — Pendiente de evaluación por ${activeUser.name}.`,
      }
    : null;

  const resumenMinuta = groqJson.esSolicitudCambio
    ? `${speaker.name} (${speaker.baseCity}) solicitó "${groqJson.solicitudDetalle || rawText.trim()}"; el Gemelo de ${activeUser.name} declinó confirmarlo en vivo y lo turnó a aprobación humana.`
    : `Intercambio entre ${speaker.name} (${speaker.baseCity}) y el Gemelo de ${activeUser.name}: "${rawText.trim()}".`;

  return {
    // Campos oficiales solicitados para Groq
    textoRespuesta: groqJson.textoRespuesta,
    esSolicitudCambio: groqJson.esSolicitudCambio,
    solicitudDetalle: groqJson.solicitudDetalle,
    nivelRiesgo: groqJson.nivelRiesgo,
    // Alias compatibles para vistas de minutas y consola
    mensajeVoz: groqJson.textoRespuesta,
    intencion,
    solicitudPendiente,
    resumenMinuta,
  };
}

/**
 * Envía cualquier mensaje de texto libre o voz del usuario a Groq (llama-3.3-70b-versatile, temp 0.4)
 * y devuelve la clasificación conversacional estructurada.
 */
export async function queryGemeloAssistant({
  speaker,
  originSite,
  rawText,
  activeUser,
  userReport,
  conversationHistory = [],
  callMode = false,
}) {
  const cleanText = (rawText || '').trim();
  const culturalAnalysis = analyzeCulturalTone(cleanText, originSite);
  const apiKey = getEffectiveAiApiKey();

  if (apiKey) {
    const systemPrompt = buildGemeloSystemPrompt({ activeUser, userReport });

    const historyLines = Array.isArray(conversationHistory) && conversationHistory.length > 0
      ? conversationHistory
          .slice(-8)
          .map((turn) => `${turn.role === 'twin' ? `Gemelo de ${activeUser.name}` : turn.senderName || speaker.name}: "${turn.text}"`)
          .join('\n')
      : 'Sin mensajes previos en esta sesión.';

    const userPrompt = `HISTORIAL RECIENTE DE LA CONVERSACIÓN:
${historyLines}

INTERLOCUTOR ACTUAL: ${speaker.name} (${speaker.role || 'Integrante'}, Sede: ${speaker.baseCity})
MENSAJE NUEVO DEL INTERLOCUTOR: "${cleanText}"

Genera tu respuesta conversacional en el formato JSON solicitado.`;

    const modelsToTry = [GROQ_PRIMARY_MODEL, GROQ_FALLBACK_MODEL];

    for (const candidateModel of modelsToTry) {
      try {
        const rawParsed = await fetchGroqCompletion({
          apiKey,
          model: candidateModel,
          systemPrompt,
          userPrompt,
        });

        const groqJson = normalizeGroqJsonResponse(rawParsed, {
          rawText: cleanText,
          activeUser,
          culturalHint: culturalAnalysis,
        });

        const structuredOutput = buildCompatibleStructuredOutput(groqJson, {
          speaker,
          activeUser,
          rawText: cleanText,
        });

        const enrichedAnalysis = {
          ...culturalAnalysis,
          type: groqJson.esSolicitudCambio ? 'scope_change' : culturalAnalysis.type,
          isScopeChange: groqJson.esSolicitudCambio,
          riskLevel: groqJson.nivelRiesgo.toLowerCase(),
          intendedMeaning: groqJson.esSolicitudCambio
            ? groqJson.solicitudDetalle || cleanText
            : culturalAnalysis.intendedMeaning,
          gemeloReply: groqJson.textoRespuesta,
        };

        const generatedRequest = buildSuggestedRequestFromGroq({
          speaker,
          rawText: cleanText,
          activeUser,
          groqJson,
          culturalAnalysis: enrichedAnalysis,
          callMode,
        });

        return {
          groqJson,
          textoRespuesta: groqJson.textoRespuesta,
          esSolicitudCambio: groqJson.esSolicitudCambio,
          solicitudDetalle: groqJson.solicitudDetalle,
          nivelRiesgo: groqJson.nivelRiesgo,
          gemeloResponseText: groqJson.textoRespuesta,
          structuredOutput,
          analysis: enrichedAnalysis,
          generatedRequest,
          provider: 'groq',
          modelUsed: candidateModel,
        };
      } catch (err) {
        // Si el modelo primario falla (ej. límite temporal), intenta el modelo secundario en Groq
        console.warn(`[SYNC 2030] Aviso al consultar Groq (${candidateModel}):`, err?.message || err);
      }
    }
  }

  // Contingencia únicamente si no hay API Key configurada o no hay red disponible
  const fallbackGroqJson = buildContingencyFallbackResponse({
    rawText: cleanText,
    activeUser,
    userReport,
    culturalHint: culturalAnalysis,
  });

  const structuredOutput = buildCompatibleStructuredOutput(fallbackGroqJson, {
    speaker,
    activeUser,
    rawText: cleanText,
  });

  const enrichedAnalysis = {
    ...culturalAnalysis,
    type: fallbackGroqJson.esSolicitudCambio ? 'scope_change' : culturalAnalysis.type,
    isScopeChange: fallbackGroqJson.esSolicitudCambio,
    riskLevel: fallbackGroqJson.nivelRiesgo.toLowerCase(),
    intendedMeaning: fallbackGroqJson.esSolicitudCambio
      ? fallbackGroqJson.solicitudDetalle || cleanText
      : culturalAnalysis.intendedMeaning,
    gemeloReply: fallbackGroqJson.textoRespuesta,
  };

  const generatedRequest = buildSuggestedRequestFromGroq({
    speaker,
    rawText: cleanText,
    activeUser,
    groqJson: fallbackGroqJson,
    culturalAnalysis: enrichedAnalysis,
    callMode,
  });

  return {
    groqJson: fallbackGroqJson,
    textoRespuesta: fallbackGroqJson.textoRespuesta,
    esSolicitudCambio: fallbackGroqJson.esSolicitudCambio,
    solicitudDetalle: fallbackGroqJson.solicitudDetalle,
    nivelRiesgo: fallbackGroqJson.nivelRiesgo,
    gemeloResponseText: fallbackGroqJson.textoRespuesta,
    structuredOutput,
    analysis: enrichedAnalysis,
    generatedRequest,
    provider: 'local',
    modelUsed: 'contingencia-offline',
  };
}

/**
 * Genera el resumen ejecutivo y los acuerdos tratados al finalizar una videollamada interactiva
 */
export function buildCallSessionMinute({
  meetingTitle,
  hostUser,
  twinMembers = [],
  interactions = [],
  capturedRequests = [],
  durationSeconds = 0,
}) {
  const now = new Date();
  const formattedDate = now.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const formattedTime = now.toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const mins = Math.max(1, Math.round(durationSeconds / 60));
  const twinNames =
    twinMembers.length > 0 ? twinMembers.map((m) => m.name).join(', ') : 'Jorge Moranchel';

  const keyPoints =
    interactions.length > 0
      ? interactions.map((item) => item.resumenMinuta).filter(Boolean)
      : [
          `${hostUser.name} (${hostUser.baseCity}) abrió la sesión en vivo con representación informativa del Gemelo de ${twinNames}.`,
        ];

  const agreements = [];
  const hasProgressConsult = interactions.some((i) => !i.esSolicitudCambio);
  if (hasProgressConsult || interactions.length === 0) {
    agreements.push(
      `Se revisó en conversación en vivo el estado de avances, tareas en curso y bloqueos de ${twinNames}.`
    );
  }

  if (capturedRequests.length > 0) {
    capturedRequests.forEach((req) => {
      agreements.push(
        `Solicitud de cambio registrada para aprobación humana de ${req.representedName || twinNames}: "${req.intendedMeaning || req.originalText}".`
      );
    });
  } else {
    agreements.push(
      'Se mantuvo intacto el alcance del sprint sin modificaciones de fechas ni compromisos no autorizados.'
    );
  }

  agreements.push(
    'Gobernanza activa ("El humano siempre aprueba"): toda solicitud de cambio quedó sujeta a confirmación del responsable.'
  );

  return {
    id: `meet-call-${Date.now()}`,
    title: `${meetingTitle || 'Sala de Alineación en Vivo'}`,
    date: formattedDate,
    time: `${formattedTime} (${mins} min en videollamada)`,
    participants: [
      {
        name: hostUser.name,
        site: hostUser.baseCity,
        role: hostUser.role,
      },
    ],
    coveredAbsentees: twinMembers.map((m) => ({
      name: m.name,
      site: m.baseCity,
      reason: 'Asistencia delegada a Gemelo de Sincronía (IA)',
    })),
    keyPoints,
    agreements,
    pendingRequestsCount: capturedRequests.length,
    pendingRequestsSummary: capturedRequests.map((r) => ({
      id: r.id,
      text: r.intendedMeaning || r.originalText,
      requesterName: r.requesterName,
      representedName: r.representedName || twinNames,
    })),
    verifiedByHuman: `${hostUser.name} (Acta generada al finalizar videollamada)`,
  };
}

// Historial inicial de reuniones recientes
export const INITIAL_MEETINGS_HISTORY = [
  {
    id: 'meet-01',
    title: 'Sesión de Sincronía Táctica — Sprint 12',
    date: '21 de Noviembre, 2026',
    time: '13:00 UTC (Semana A)',
    participants: [
      { name: 'Osvaldo Meza', site: 'Guadalajara', role: 'Facilitador' },
      { name: 'Jorge Moranchel', site: 'Berlín', role: 'Ingeniero de IA' },
      { name: 'Brayan Beltrán', site: 'Guadalajara', role: 'Backend' },
      { name: 'Nicholas Sotelo', site: 'Guadalajara', role: 'Líder de Datos' },
    ],
    coveredAbsentees: [
      { name: 'Alan Gadiel', site: 'Tokio', reason: 'Huso horario nocturno (22:00 JST)' },
      { name: 'Fernando Garrido', site: 'Tokio', reason: 'Huso horario nocturno (22:00 JST)' },
    ],
    keyPoints: [
      'Presentación automática de avances de Tokio mediante su Gemelo (tokens JSON de diseño v2 concluidos).',
      'Discusión sobre la compatibilidad de contratos GraphQL entre Berlín y Guadalajara.',
      'Retención formal por el Gemelo de Tokio ante una propuesta de ampliación del sprint no acordada.',
    ],
    agreements: [
      'Ratificar que no se aceptan nuevos módulos sin validación previa en el Tablero por Valor.',
      'Liberar esquema v2 de tokens para pruebas de integración el próximo ciclo de mañana local.',
      'Mantener la junta de 45 minutos estrictos con agenda verificada.',
    ],
    verifiedByHuman: 'Osvaldo Meza (Scrum Master)',
  },
  {
    id: 'meet-02',
    title: 'Alineación de Arquitectura de Datos y Métricas',
    date: '18 de Noviembre, 2026',
    time: '12:00 UTC (Semana A)',
    participants: [
      { name: 'Nicholas Sotelo', site: 'Guadalajara', role: 'Líder de Datos' },
      { name: 'Jorge Moranchel', site: 'Berlín', role: 'Ingeniero de IA' },
      { name: 'Iván Ortega', site: 'Berlín', role: 'Aseguramiento de Calidad' },
    ],
    coveredAbsentees: [{ name: 'Alan Gadiel', site: 'Tokio', reason: 'Turno asíncrono' }],
    keyPoints: [
      'Revisión del cálculo ponderado de las 8 prácticas para el indicador del % de aplicación.',
      'Configuración de las reglas de disparo del Semáforo Cultural (reloj regresivo de 24 horas para rojos).',
    ],
    agreements: [
      'El 15% del peso de adopción corresponde a la firma humana obligatoria con el Gemelo.',
      'Asignación automática de embajador neutral cuando se active alerta roja entre sedes.',
    ],
    verifiedByHuman: 'Nicholas Sotelo (Líder de Datos)',
  },
];

// Solicitudes iniciales precargadas para la bandeja de Aprobación Humana
export const INITIAL_SUGGESTED_REQUESTS = [
  {
    id: 'req-seed-tokio',
    requesterName: 'Alan Gadiel',
    requesterSite: 'Tokio',
    requesterEmail: 'alan.gadiel@sync2030.global',
    requestedText: 'Quizá sería posible revisar esto con más calma.',
    originalText: 'Quizá sería posible revisar esto con más calma.',
    intendedMeaning:
      'No estoy de acuerdo con la fecha límite propuesta y considero que comprometería la calidad técnica y el diseño del entregable.',
    riskLevel: 'amarillo',
    interpretationRisk:
      'Berlín o Guadalajara pueden interpretar erróneamente que la revisión es opcional o de baja prioridad.',
    culturalAdvice:
      'En la cultura empresarial japonesa, el desacuerdo directo con un plazo se formula como una invitación a reflexionar para preservar el consenso del grupo (Wa).',
    isScopeChange: false,
    gemeloResponse:
      'Comprendo la inquietud sobre los plazos. Con base en el reporte de avance de mi representado, proponemos revisar el alcance crítico para salvaguardar la calidad técnica antes de fijar la fecha final.',
    status: 'pending',
    createdAt: 'Hoy a las 13:12 UTC',
    targetCardId: 'card-1',
  },
  {
    id: 'req-seed-berlin',
    requesterName: 'Jorge Moranchel',
    requesterSite: 'Berlín',
    requesterEmail: 'jorge.moranchel@sync2030.global',
    requestedText: 'Esto está mal, hay que rehacerlo.',
    originalText: 'Esto está mal, hay que rehacerlo.',
    intendedMeaning:
      'Existe un error técnico en el contrato de integración que impide continuar; la crítica se dirige al artefacto de código, no a la persona.',
    riskLevel: 'rojo',
    interpretationRisk:
      'Tokio o Guadalajara pueden percibir la frase como un juicio negativo hacia la competencia profesional de la persona.',
    culturalAdvice:
      'En los entornos de ingeniería alemanes, la retroalimentación directa y sin rodeos es sinónimo de rigor profesional y honestidad, no de hostilidad interpersonal.',
    isScopeChange: false,
    gemeloResponse:
      'Hemos registrado la observación técnica sobre la integración. Procedemos a revisar los logs del esquema conjunto para subsanar el bloqueo técnico de inmediato.',
    status: 'pending',
    createdAt: 'Hoy a las 13:20 UTC',
    targetCardId: 'card-2',
  },
  {
    id: 'req-seed-scope',
    requesterName: 'Iván Ortega',
    requesterSite: 'Berlín',
    requesterEmail: 'ivan.ortega@sync2030.global',
    requestedText: 'Necesitamos agregar un nuevo módulo de analíticas en este sprint para cerrar el ciclo.',
    originalText: 'Necesitamos agregar un nuevo módulo de analíticas en este sprint para cerrar el ciclo.',
    intendedMeaning: 'Agregar un nuevo módulo de analíticas dentro del sprint actual.',
    riskLevel: 'rojo',
    interpretationRisk: 'Intento de compromiso no planificado que alteraría la capacidad pactada para el sprint.',
    culturalAdvice:
      'El Gemelo tiene prohibición estricta de comprometer al integrante ausente o al equipo en adiciones de alcance sin deliberación previa.',
    isScopeChange: true,
    gemeloResponse:
      'Entiendo la necesidad del módulo de analíticas, pero como Gemelo no puedo comprometer ese alcance en esta sesión; tomo nota para notificárselo al responsable y que evalúe su viabilidad.',
    status: 'pending',
    createdAt: 'Hoy a las 13:28 UTC',
    targetCardId: 'card-3',
  },
];
