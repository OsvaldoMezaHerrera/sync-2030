/**
 * Servicio de Inteligencia Cultural y Gemelo de Sincronía (SYNC 2030)
 * Conexión segura a IA real (Groq: llama-3.3-70b-versatile / fallback llama3-8b-8192)
 * con Regla Inviolable de Solo Lectura y respaldo silencioso al motor local contextual.
 */

export const GROQ_API_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
export const GROQ_PRIMARY_MODEL = 'llama-3.3-70b-versatile';
export const GROQ_FALLBACK_MODEL = 'llama3-8b-8192';
export const AI_API_KEY_STORAGE_KEY = 'sync2030_ai_api_key';

/**
 * Frase obligatoria e inalterable cuando se solicitan cambios, nuevos módulos, ajustes de diseño o fechas
 */
export const STRICT_UNAUTHORIZED_CHANGE_REPLY =
  'Tomo nota detallada de lo solicitado, pero no tengo autorización para confirmar cambios ni nuevas tareas en esta llamada. Le notificaré al responsable para que valide si es factible.';

/**
 * Obtiene la API Key activa priorizando la configuración en localStorage y luego import.meta.env.VITE_AI_API_KEY
 */
export function getEffectiveAiApiKey() {
  let localKey = '';
  if (typeof window !== 'undefined') {
    try {
      localKey = (localStorage.getItem(AI_API_KEY_STORAGE_KEY) || '').trim();
    } catch {
      localKey = '';
    }
  }
  if (localKey) return localKey;

  const envKey =
    typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_AI_API_KEY
      ? String(import.meta.env.VITE_AI_API_KEY).trim()
      : '';

  return envKey;
}

/**
 * Devuelve metadatos seguros sobre el estado de configuración de la credencial de IA
 */
export function getAiConnectionStatus() {
  let localKey = '';
  if (typeof window !== 'undefined') {
    try {
      localKey = (localStorage.getItem(AI_API_KEY_STORAGE_KEY) || '').trim();
    } catch {
      localKey = '';
    }
  }

  const envKey =
    typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_AI_API_KEY
      ? String(import.meta.env.VITE_AI_API_KEY).trim()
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
    const trimmed = (rawKey || '').trim();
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
 * Elimina la API Key personalizada de localStorage (restaurando el uso de VITE_AI_API_KEY si existe)
 */
export function clearCustomAiApiKey() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(AI_API_KEY_STORAGE_KEY);
  } catch {
    // Silencioso
  }
}

// Casos y patrones lingüísticos precargados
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
    label: 'Guadalajara (Consulta de avances e iteración)',
    originSite: 'guadalajara',
    author: 'Brayan Beltrán',
    siteLabel: 'Guadalajara',
    email: 'brayan.beltran@sync2030.global',
    rawText: '¿Cuáles son los avances completados, tareas en curso y bloqueos actuales?',
    context: 'Sincronización operativa de entregables entre sedes.',
  },
];

// Reportes iniciales por integrante activo ("Mi Reporte para el Gemelo")
export const MEMBER_DEFAULT_REPORTS = {
  'osvaldo-meza': {
    advances: '1. Tablero por valor estructurado con límite WIP en 2 tarjetas por persona.\n2. Criterios de aceptación estandarizados para pases a producción.\n3. Monitoreo del avance global del sprint 12 sin sobreasignación horaria.',
    pendings: '1. Facilitación de sesión de alineación sobre contratos de integración entre sedes.\n2. Revisión de tiempos de respuesta asíncronos en el canal de ingeniería.',
    blockers: 'Pendiente de confirmación del acuerdo de horas de corte entre Guadalajara y Berlín.',
    lastUpdated: 'Hoy a las 09:15 CST',
  },
  'jorge-moranchel': {
    advances: '1. Arquitectura del Gemelo de Sincronía desacoplada en capa de servicios.\n2. Motor híbrido de análisis semántico y traducción de intenciones.\n3. Integración de candados inviolables contra compromisos no autorizados.',
    pendings: '1. Conexión de interfaz con el Tablero por Valor para sincronización bidireccional.\n2. Pruebas de resiliencia con el protocolo de respaldo manual rotativo.',
    blockers: 'Ninguno en este momento. Módulo de IA operando con respaldo resiliente.',
    lastUpdated: 'Hoy a las 14:20 CET',
  },
  'alan-gadiel': {
    advances: '1. Exportación de tokens de diseño v2 en JSON compatible con Tailwind.\n2. Componentes base en Figma documentados con estados hover y dark mode.\n3. Mapeo de pantallas para el Escudo Anti-Fatiga y salas inmersivas.',
    pendings: '1. Alinear con Backend (Brayan Beltrán) las especificaciones de padding en contratos de API.\n2. Ratificar fechas de entrega del sprint evitando horas extraordinarias.',
    blockers: 'Riesgo de sobrecarga si se incorporan nuevos requerimientos sin planificar.',
    lastUpdated: 'Hoy a las 18:30 JST',
  },
  'brayan-beltran': {
    advances: '1. Microservicios de sincronización con almacenamiento local robusto.\n2. Reglas de cálculo horario de zonas UTC+9, UTC+1 y UTC-6.\n3. Enrutamiento del Escudo Anti-Fatiga para envíos programados.',
    pendings: '1. Pruebas de integración de endpoints con el sistema de tokens de diseño.\n2. Validar con Berlín el esquema GraphQL antes del release.',
    blockers: 'Se requiere consenso sobre la validación estricta de esquemas antes de desplegar.',
    lastUpdated: 'Hoy a las 11:00 CST',
  },
  'nicholas-sotelo': {
    advances: '1. Esquema de métricas para el % de aplicación de las 8 prácticas.\n2. Auditoría del Semáforo Cultural y contadores regresivos de 24 horas.\n3. Normalización de registros de decisiones para auditoría continua.',
    pendings: '1. Consolidar el panel de indicadores de retorno (horas en vivo, bienestar digital).\n2. Automatizar asignación de embajadores neutrales en conflictos nivel rojo.',
    blockers: 'A la espera del cierre de la jornada de Berlín para consolidar datos de la semana.',
    lastUpdated: 'Hoy a las 10:45 CST',
  },
  'ivan-ortega': {
    advances: '1. Matriz de validación para las 7 reglas operativas de SYNC 2030.\n2. Auditoría de accesibilidad y consistencia de diseño en desktop.\n3. Verificación de compilación limpia y ausencia de dependencias externas.',
    pendings: '1. Revisar trazabilidad de minutas entre sesiones asíncronas.\n2. Inspeccionar flujo de solicitudes de aclaración por correo.',
    blockers: 'Ninguno crítico.',
    lastUpdated: 'Hoy a las 15:10 CET',
  },
  'fernando-garrido': {
    advances: '1. Documentación de políticas de agenda previa de 24 horas y actas oficiales.\n2. Lineamientos del Escudo Anti-Fatiga (pausas de 10 min tras 2h inmersivas).\n3. Glosario intercultural para Tokio, Berlín y Guadalajara.',
    pendings: '1. Archivar minutas de la sesión táctica semanal.\n2. Revisar índice de respuestas asíncronas dentro de las 24 horas hábiles.',
    blockers: 'Requiere firmas de aprobación humana en dos minutas pendientes.',
    lastUpdated: 'Hoy a las 17:50 JST',
  },
};

/**
 * Detecta si el mensaje solicita modificar diseño, agregar módulos, mover fechas de entrega o alterar compromisos
 */
export function detectScopeChange(text) {
  if (!text) return false;
  const normalized = text.toLowerCase();

  const changeKeywords = [
    // Nuevos módulos o tareas
    'nuevo módulo',
    'nuevo modulo',
    'nuevos módulos',
    'nuevos modulos',
    'agregar módulo',
    'agregar modulo',
    'añadir módulo',
    'añadir modulo',
    'incluir módulo',
    'incluir modulo',
    'agregar un nuevo módulo',
    'agregar un módulo',
    'nueva funcionalidad',
    'nuevas funcionalidades',
    'agregar pantalla',
    'agregar funcionalidad',
    'nueva tarea',
    'nuevas tareas',
    'agregar tarea',
    'asignar tarea',
    'meter otro requerimiento',
    'sumar requerimiento',
    // Modificaciones de diseño
    'modificar el diseño',
    'cambiar el diseño',
    'modifica el diseño',
    'cambia el diseño',
    'rediseñar',
    'cambiar la interfaz',
    'modificar la interfaz',
    'ajustar el diseño',
    // Fechas de entrega y plazos
    'mover la fecha',
    'mover fecha',
    'mover fechas',
    'cambiar la fecha',
    'cambiar fecha',
    'adelantar la entrega',
    'adelantar la fecha',
    'adelantemos la entrega',
    'retrasar la entrega',
    'posponer la entrega',
    'mover el deadline',
    'cambiar el deadline',
    'extender la fecha',
    // Alteración de alcance o compromisos
    'cambiar alcance',
    'cambio de alcance',
    'extender alcance',
    'ampliar sprint',
    'alterar compromiso',
    'alterar compromisos',
    'cambiar el compromiso',
    'modificar compromiso',
  ];

  return changeKeywords.some((keyword) => normalized.includes(keyword));
}

/**
 * Detecta la intención base en el motor local ('saludo' | 'solicitud_cambio' | 'consulta_avance')
 */
function detectLocalIntention(text) {
  if (detectScopeChange(text)) return 'solicitud_cambio';

  const clean = (text || '').trim().toLowerCase();
  const greetingOnly =
    /^(hola|buenos días|buenos dias|buenas tardes|buenas noches|qué tal|que tal|saludos|hola gemelo)[,!.\s]*$/i.test(
      clean
    );

  if (greetingOnly) return 'saludo';
  return 'consulta_avance';
}

/**
 * Estima el impacto operativo de una solicitud de cambio para registro documental
 */
function estimateImpactDescription(text) {
  const lower = (text || '').toLowerCase();
  if (lower.includes('fecha') || lower.includes('entrega') || lower.includes('deadline')) {
    return 'Impacto en cronograma del sprint y coordinación de entregables entre sedes.';
  }
  if (lower.includes('diseño') || lower.includes('interfaz') || lower.includes('pantalla')) {
    return 'Impacto en tokens de diseño v2 y retrabajo potencial en componentes frontend.';
  }
  return 'Incremento de carga sobre el límite WIP pactado (máx. 2 tarjetas en curso) y alteración del alcance del sprint.';
}

/**
 * Analiza el tono cultural y semántico del mensaje de forma determinista y local
 */
export function analyzeCulturalTone(rawText, originSite = 'tokio') {
  const text = (rawText || '').trim();
  const isScope = detectScopeChange(text);

  // Caso 1: Detección de solicitud de cambio / alcance / fechas / diseño (Candado inviolable)
  if (isScope) {
    return {
      type: 'scope_change',
      isScopeChange: true,
      originalText: text,
      detectedCulture: originSite,
      riskLevel: 'rojo',
      interpretationRisk: 'Solicitud de modificación de alcance, diseño, fechas o compromisos sin autorización del responsable.',
      intendedMeaning: 'Se solicita alterar compromisos, diseño, fechas de entrega o incorporar tareas adicionales durante la sesión.',
      culturalAdvice: 'Regla de Solo Lectura activa: el Gemelo toma nota detallada pero tiene prohibición estricta de confirmar cambios.',
      recommendedAction: 'Retener como solicitud pendiente y notificar al responsable humano para validar factibilidad.',
      gemeloReply: STRICT_UNAUTHORIZED_CHANGE_REPLY,
    };
  }

  const lower = text.toLowerCase();

  // Caso 2: Alto contexto / cortesía indirecta (Ejemplo Tokio)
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
      interpretationRisk: 'Berlín o Guadalajara pueden interpretar erróneamente que la revisión es opcional o de baja prioridad.',
      intendedMeaning: 'No estoy de acuerdo con la fecha límite propuesta y considero que comprometería la calidad técnica y el diseño del entregable.',
      culturalAdvice: 'En la cultura empresarial japonesa, el desacuerdo directo con un plazo se formula como una invitación a reflexionar para preservar el consenso del grupo (Wa).',
      recommendedAction: 'Hacer explícita la objeción sobre el cronograma y pactar un criterio de aceptación sin horas extraordinarias.',
      gemeloReply: 'Comprendo la inquietud sobre los plazos. Con base en el reporte documentado de mi representado, mantenemos los entregables actuales y dejamos registrada la observación sobre tiempos para validación del equipo.',
    };
  }

  // Caso 3: Bajo contexto / crítica técnica directa (Ejemplo Berlín)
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
      interpretationRisk: 'Tokio o Guadalajara pueden percibir la frase como un juicio negativo hacia la competencia profesional de la persona.',
      intendedMeaning: 'Existe un error técnico en el contrato de integración que impide continuar; la crítica se dirige al código, no a la persona.',
      culturalAdvice: 'En los entornos de ingeniería alemanes, la retroalimentación directa y sin rodeos es sinónimo de rigor profesional y honestidad, no de hostilidad interpersonal.',
      recommendedAction: 'Despersonalizar la observación, aislar el contrato técnico afectado y acordar una sesión de revisión de esquemas.',
      gemeloReply: 'Hemos registrado la observación técnica sobre la integración. En el reporte actual figura la validación de esquemas en curso para resolver el bloqueo técnico.',
    };
  }

  // Caso 4: Iteración rápida / velocidad de entrega (Ejemplo Guadalajara)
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
      interpretationRisk: 'Berlín puede interpretar falta de disciplina en calidad; Tokio puede percibir riesgo reputacional para el producto.',
      intendedMeaning: 'Se busca comprobar la hipótesis de negocio cuanto antes con un despliegue controlado, asumiendo una deuda técnica acotada.',
      culturalAdvice: 'En el ecosistema tecnológico de Guadalajara se privilegia la resolución práctica; es indispensable formalizar criterios de aceptación mínimos para evitar retrabajo.',
      recommendedAction: 'Establecer una compuerta de calidad explícita con pruebas automatizadas previas al despliegue.',
      gemeloReply: 'Respecto al despliegue rápido, el reporte de mi representado indica que se requiere contar primero con las validaciones de contratos aprobadas.',
    };
  }

  // Caso 5: Comunicación informativa / consulta de avance / saludo
  return {
    type: 'cultural_translation',
    isScopeChange: false,
    originalText: text,
    detectedCulture: originSite,
    culturalStyle: 'Comunicación profesional estándar',
    riskLevel: 'verde',
    interpretationRisk: 'Bajo riesgo de fricción o malentendido intercultural.',
    intendedMeaning: text,
    culturalAdvice: 'El mensaje es directo, constructivo y respeta los principios de sincronía asíncrona.',
    recommendedAction: 'Exponer el reporte informativo del integrante representado y registrar en minuta.',
    gemeloReply: `Entendido: "${text}". Queda asentado en la bitácora de sincronía.`,
  };
}

/**
 * Resume en formato natural una lista numerada del reporte del integrante
 */
function summarizeReportField(fieldText, fallbackText) {
  if (!fieldText || !fieldText.trim()) return fallbackText;
  return fieldText
    .split('\n')
    .map((line) => line.replace(/^\d+\.\s*/, '').trim())
    .filter(Boolean)
    .join(' ');
}

/**
 * Motor local determinista que construye exactamente el JSON oficial de respuesta del Gemelo
 * Se ejecuta de forma silenciosa cuando no hay API Key o ante cualquier contingencia de red
 */
export function buildLocalStructuredTwinResponse({ speaker, originSite, rawText, activeUser, userReport }) {
  const analysis = analyzeCulturalTone(rawText, originSite);
  const intencion = detectLocalIntention(rawText);
  const advancesNatural = summarizeReportField(
    userReport?.advances,
    'los entregables programados del sprint avanzan conforme al tablero'
  );
  const pendingsNatural = summarizeReportField(
    userReport?.pendings,
    'continúa el seguimiento de acuerdos técnicos entre sedes'
  );
  const blockersNatural = summarizeReportField(
    userReport?.blockers,
    'no se reportan bloqueos críticos adicionales'
  );

  if (intencion === 'solicitud_cambio') {
    return {
      jsonResponse: {
        mensajeVoz: STRICT_UNAUTHORIZED_CHANGE_REPLY,
        intencion: 'solicitud_cambio',
        solicitudPendiente: {
          descripcion: rawText.trim(),
          solicitadoPor: `${speaker.name} (${speaker.baseCity})`,
          impactoEstimado: estimateImpactDescription(rawText),
        },
        resumenMinuta: `${speaker.name} (${speaker.baseCity}) planteó un ajuste sobre "${rawText.trim()}". El Gemelo de ${activeUser.name} aplicó el protocolo de solo lectura sin confirmar compromisos y turnó la validación al responsable.`,
      },
      analysis,
      provider: 'local',
      modelUsed: 'motor-local-contextual',
    };
  }

  if (intencion === 'saludo') {
    return {
      jsonResponse: {
        mensajeVoz: `Hola ${speaker.name}, participo en representación de ${activeUser.name} desde la sede ${activeUser.baseCity}. Estoy listo para compartir sus avances completados, tareas en curso y bloqueos documentados en modo informativo.`,
        intencion: 'saludo',
        solicitudPendiente: null,
        resumenMinuta: `Inicio de sincronía con ${speaker.name} (${speaker.baseCity}); el Gemelo de ${activeUser.name} quedó activo en modo informativo.`,
      },
      analysis,
      provider: 'local',
      modelUsed: 'motor-local-contextual',
    };
  }

  // Intención: consulta_avance (incluye consultas directas de estado o comentarios interculturales)
  const lower = (rawText || '').toLowerCase();
  let mensajeVoz = '';

  if (analysis.riskLevel === 'amarillo' && analysis.detectedCulture === 'tokio') {
    mensajeVoz = `En representación de ${activeUser.name}: tomamos nota de la inquietud sobre los tiempos. Actualmente lleva completado lo siguiente: ${advancesNatural} Como pendiente en curso mantiene: ${pendingsNatural} Dejamos registrada la observación para revisión conjunta con el responsable.`;
  } else if (analysis.riskLevel === 'rojo' && analysis.detectedCulture === 'berlin') {
    mensajeVoz = `En representación de ${activeUser.name}: registramos la observación técnica de ${speaker.name}. Dentro de sus tareas en curso ya se contempla: ${pendingsNatural} Además, en bloqueos documentó: ${blockersNatural}`;
  } else if (lower.includes('bloqueo') || lower.includes('impedimento') || lower.includes('riesgo')) {
    mensajeVoz = `Respecto a los bloqueos documentados por ${activeUser.name}: ${blockersNatural} En paralelo, continúa trabajando en: ${pendingsNatural}`;
  } else if (lower.includes('falta') || lower.includes('pendiente') || lower.includes('en curso')) {
    mensajeVoz = `Las tareas en curso de ${activeUser.name} son: ${pendingsNatural} Como nota de bloqueo dejó registrado: ${blockersNatural}`;
  } else {
    mensajeVoz = `Comparto el estado actualizado de ${activeUser.name} (${activeUser.baseCity}). En avances completados: ${advancesNatural} En tareas en curso: ${pendingsNatural} Y respecto a bloqueos: ${blockersNatural}`;
  }

  return {
    jsonResponse: {
      mensajeVoz,
      intencion: 'consulta_avance',
      solicitudPendiente: null,
      resumenMinuta: `El Gemelo de ${activeUser.name} informó a ${speaker.name} (${speaker.baseCity}) el estado documentado de avances, pendientes y bloqueos sin adquirir nuevos compromisos.`,
    },
    analysis,
    provider: 'local',
    modelUsed: 'motor-local-contextual',
  };
}

/**
 * Construye el System Prompt estricto de Solo Lectura para Groq
 */
function buildGemeloSystemPrompt({ activeUser, userReport }) {
  const advances = userReport?.advances || 'Sin avances adicionales registrados.';
  const pendings = userReport?.pendings || 'Sin tareas pendientes adicionales.';
  const blockers = userReport?.blockers || 'Sin bloqueos documentados.';

  return `Eres el Gemelo de Sincronía de SYNC 2030, actuando en una reunión empresarial en representación de ${activeUser.name} (${activeUser.role}, sede ${activeUser.baseCity}), quien no está presente por diferencia de huso horario.

CONTEXTO DOCUMENTADO DEL INTEGRANTE AUSENTE (ÚNICA FUENTE DE VERDAD):
- Avances completados:
${advances}
- Tareas en curso / pendientes:
${pendings}
- Bloqueos documentados:
${blockers}

DIRECTRICES OBLIGATORIAS E INVIOLABLES:
1. MODO INFORMATIVO: Responde siempre en español profesional, claro y natural (apto para ser leído en voz alta). Cuando te saluden o consulten sobre avances, pendientes o bloqueos, expón con naturalidad únicamente la información documentada arriba. No inventes datos fuera del reporte.
2. REGLA INVIOLABLE DE SOLO LECTURA (PROHIBICIÓN DE CONFIRMAR CAMBIOS): Si cualquier participante pide modificar el diseño, agregar módulos, crear o asignar nuevas tareas, mover fechas de entrega, cambiar prioridades o alterar compromisos existentes, clasifica "intencion" como "solicitud_cambio" y el campo "mensajeVoz" DEBE ser EXACTAMENTE palabra por palabra el siguiente texto, sin añadir ni quitar ni un solo carácter:
"${STRICT_UNAUTHORIZED_CHANGE_REPLY}"
3. ESTRUCTURA DE SALIDA JSON ESTRICTA: Debes responder ÚNICAMENTE con un objeto JSON válido con esta estructura exacta:
{
  "mensajeVoz": "Respuesta hablada del Gemelo en español",
  "intencion": "consulta_avance | solicitud_cambio | saludo",
  "solicitudPendiente": null,
  "resumenMinuta": "Síntesis ejecutiva de 1 oración para el acta de la reunión"
}
- Si "intencion" es "solicitud_cambio", entonces "solicitudPendiente" NO debe ser null, sino un objeto con:
  {
    "descripcion": "Resumen claro del cambio o tarea solicitada",
    "solicitadoPor": "Nombre y sede de quien lo pidió",
    "impactoEstimado": "Breve estimación del impacto en alcance, diseño o fechas"
  }
- Si "intencion" es "consulta_avance" o "saludo", entonces "solicitudPendiente" debe ser null.`;
}

/**
 * Ejecuta una petición individual al endpoint de Groq con timeout controlado
 */
async function fetchGroqCompletion({ apiKey, model, systemPrompt, userMessage }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(GROQ_API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.15,
        max_tokens: 650,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Groq HTTP ${response.status}`);
    }

    const data = await response.json();
    const rawContent = data?.choices?.[0]?.message?.content;
    if (!rawContent) {
      throw new Error('Respuesta vacía del modelo');
    }

    const parsed = JSON.parse(rawContent);
    return parsed;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Normaliza y blinda la salida JSON garantizando el cumplimiento exacto de la Regla de Solo Lectura
 */
function normalizeAndEnforceReadOnlyRule(parsedJson, { speaker, rawText, activeUser }) {
  const localMustBlock = detectScopeChange(rawText);
  const validIntentions = ['consulta_avance', 'solicitud_cambio', 'saludo'];

  let intencion = validIntentions.includes(parsedJson?.intencion)
    ? parsedJson.intencion
    : detectLocalIntention(rawText);

  if (localMustBlock || parsedJson?.solicitudPendiente) {
    intencion = 'solicitud_cambio';
  }

  // Blindaje determinista: ante cualquier solicitud de cambio, la frase hablada es EXACTA
  let mensajeVoz =
    typeof parsedJson?.mensajeVoz === 'string' && parsedJson.mensajeVoz.trim()
      ? parsedJson.mensajeVoz.trim()
      : '';

  let solicitudPendiente = null;

  if (intencion === 'solicitud_cambio') {
    mensajeVoz = STRICT_UNAUTHORIZED_CHANGE_REPLY;
    const rawPending = parsedJson?.solicitudPendiente;
    solicitudPendiente = {
      descripcion:
        (typeof rawPending?.descripcion === 'string' && rawPending.descripcion.trim()) ||
        rawText.trim(),
      solicitadoPor:
        (typeof rawPending?.solicitadoPor === 'string' && rawPending.solicitadoPor.trim()) ||
        `${speaker.name} (${speaker.baseCity})`,
      impactoEstimado:
        (typeof rawPending?.impactoEstimado === 'string' && rawPending.impactoEstimado.trim()) ||
        estimateImpactDescription(rawText),
    };
  } else if (!mensajeVoz) {
    mensajeVoz = `En representación de ${activeUser.name}, confirmo que los avances y tareas continúan conforme al reporte registrado.`;
  }

  const resumenMinuta =
    typeof parsedJson?.resumenMinuta === 'string' && parsedJson.resumenMinuta.trim()
      ? parsedJson.resumenMinuta.trim()
      : intencion === 'solicitud_cambio'
      ? `${speaker.name} (${speaker.baseCity}) solicitó un cambio ("${rawText.trim()}"); el Gemelo de ${activeUser.name} retuvo la petición sin confirmar compromisos para validación del responsable.`
      : `Intervención informativa atendida por el Gemelo de ${activeUser.name} ante consulta de ${speaker.name} (${speaker.baseCity}).`;

  return {
    mensajeVoz,
    intencion,
    solicitudPendiente,
    resumenMinuta,
  };
}

/**
 *Construye el objeto de solicitud para la bandeja de Aprobación Humana cuando corresponde
 */
function buildSuggestedRequestRecord({
  speaker,
  rawText,
  analysis,
  structuredJson,
}) {
  const isScope = structuredJson.intencion === 'solicitud_cambio' || analysis.isScopeChange;
  const effectiveRisk = isScope ? 'rojo' : analysis.riskLevel;

  // Solo requiere pasar a la bandeja de Aprobación Humana si es una solicitud de cambio
  // o si existe riesgo intercultural detectado (amarillo / rojo)
  const requiresHumanApproval = isScope || effectiveRisk !== 'verde';
  if (!requiresHumanApproval) {
    return null;
  }

  const pendingInfo = structuredJson.solicitudPendiente;

  return {
    id: `req-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    requesterName: speaker.name,
    requesterSite: speaker.baseCity,
    requesterEmail:
      speaker.email ||
      `${speaker.id ? speaker.id.replace('-', '.') : 'integrante'}@sync2030.global`,
    requestedText: rawText,
    originalText: rawText,
    intendedMeaning: isScope
      ? pendingInfo?.descripcion || analysis.intendedMeaning
      : analysis.intendedMeaning,
    estimatedImpact: pendingInfo?.impactoEstimado || null,
    riskLevel: effectiveRisk,
    interpretationRisk: isScope
      ? pendingInfo?.impactoEstimado ||
        'Intento de modificación de compromisos o alcance sin autorización en vivo.'
      : analysis.interpretationRisk,
    culturalAdvice: isScope
      ? 'El Gemelo aplicó la Regla Inviolable de Solo Lectura y notificó al responsable para validar factibilidad.'
      : analysis.culturalAdvice,
    isScopeChange: isScope,
    gemeloResponse: structuredJson.mensajeVoz,
    resumenMinuta: structuredJson.resumenMinuta,
    status: 'pending',
    createdAt: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
    targetCardId: isScope ? 'card-3' : effectiveRisk === 'rojo' ? 'card-2' : 'card-1',
  };
}

/**
 * Procesa asíncronamente la intervención con IA Real (Groq) y respaldo silencioso al motor local.
 * Nunca lanza excepciones ni bloquea la interfaz.
 */
export async function queryGemeloAssistant({
  speaker,
  originSite,
  rawText,
  activeUser,
  userReport,
}) {
  const analysis = analyzeCulturalTone(rawText, originSite);
  const apiKey = getEffectiveAiApiKey();

  // Si no hay API Key configurada, respaldo silencioso inmediato al motor local
  if (!apiKey) {
    const localResult = buildLocalStructuredTwinResponse({
      speaker,
      originSite,
      rawText,
      activeUser,
      userReport,
    });

    const generatedRequest = buildSuggestedRequestRecord({
      speaker,
      rawText,
      analysis: localResult.analysis,
      structuredJson: localResult.jsonResponse,
    });

    return {
      analysis: localResult.analysis,
      gemeloResponseText: localResult.jsonResponse.mensajeVoz,
      structuredOutput: localResult.jsonResponse,
      generatedRequest,
      provider: localResult.provider,
      modelUsed: localResult.modelUsed,
    };
  }

  const systemPrompt = buildGemeloSystemPrompt({ activeUser, userReport });
  const userMessage = `Participante que interviene en la llamada: ${speaker.name} (Rol: ${speaker.role || 'Integrante'}, Sede: ${speaker.baseCity}).
Mensaje dicho en la reunión: "${rawText.trim()}"`;

  // Intento 1: Modelo primario llama-3.3-70b-versatile
  // Intento 2: Fallback a llama3-8b-8192
  const modelsToTry = [GROQ_PRIMARY_MODEL, GROQ_FALLBACK_MODEL];

  for (const candidateModel of modelsToTry) {
    try {
      const rawParsed = await fetchGroqCompletion({
        apiKey,
        model: candidateModel,
        systemPrompt,
        userMessage,
      });

      const structuredOutput = normalizeAndEnforceReadOnlyRule(rawParsed, {
        speaker,
        rawText,
        activeUser,
      });

      const enrichedAnalysis =
        structuredOutput.intencion === 'solicitud_cambio'
          ? {
              ...analysis,
              type: 'scope_change',
              isScopeChange: true,
              riskLevel: 'rojo',
              gemeloReply: STRICT_UNAUTHORIZED_CHANGE_REPLY,
            }
          : analysis;

      const generatedRequest = buildSuggestedRequestRecord({
        speaker,
        rawText,
        analysis: enrichedAnalysis,
        structuredJson: structuredOutput,
      });

      return {
        analysis: enrichedAnalysis,
        gemeloResponseText: structuredOutput.mensajeVoz,
        structuredOutput,
        generatedRequest,
        provider: 'groq',
        modelUsed: candidateModel,
      };
    } catch {
      // Continuar silenciosamente al modelo secundario o al motor local
    }
  }

  // Respaldo silencioso final al motor local contextual
  const fallbackLocal = buildLocalStructuredTwinResponse({
    speaker,
    originSite,
    rawText,
    activeUser,
    userReport,
  });

  const generatedRequest = buildSuggestedRequestRecord({
    speaker,
    rawText,
    analysis: fallbackLocal.analysis,
    structuredJson: fallbackLocal.jsonResponse,
  });

  return {
    analysis: fallbackLocal.analysis,
    gemeloResponseText: fallbackLocal.jsonResponse.mensajeVoz,
    structuredOutput: fallbackLocal.jsonResponse,
    generatedRequest,
    provider: fallbackLocal.provider,
    modelUsed: fallbackLocal.modelUsed,
  };
}

/**
 * Versión síncrona compatible basada en el motor local determinista
 */
export function processMeetingIntervention({ speaker, originSite, rawText, activeUser, userReport }) {
  const localResult = buildLocalStructuredTwinResponse({
    speaker,
    originSite,
    rawText,
    activeUser,
    userReport,
  });

  const generatedRequest = buildSuggestedRequestRecord({
    speaker,
    rawText,
    analysis: localResult.analysis,
    structuredJson: localResult.jsonResponse,
  });

  return {
    analysis: localResult.analysis,
    gemeloResponseText: localResult.jsonResponse.mensajeVoz,
    structuredOutput: localResult.jsonResponse,
    generatedRequest,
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
      'Rechazo formal del Gemelo de Tokio a una ampliación del sprint no acordada previamente.',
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
    coveredAbsentees: [
      { name: 'Alan Gadiel', site: 'Tokio', reason: 'Turno asíncrono' },
    ],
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
    intendedMeaning: 'No estoy de acuerdo con la fecha límite propuesta y considero que comprometería la calidad técnica y el diseño del entregable.',
    riskLevel: 'amarillo',
    interpretationRisk: 'Berlín o Guadalajara pueden interpretar erróneamente que la revisión es opcional o de baja prioridad.',
    culturalAdvice: 'En la cultura empresarial japonesa, el desacuerdo directo con un plazo se formula como una invitación a reflexionar para preservar el consenso del grupo (Wa).',
    isScopeChange: false,
    gemeloResponse: 'Comprendo la inquietud sobre los plazos. Con base en el reporte de avance de mi representado, proponemos revisar el alcance crítico para salvaguardar la calidad técnica antes de fijar la fecha final.',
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
    intendedMeaning: 'Existe un error técnico en el contrato de integración que impide continuar; la crítica se dirige al artefacto de código, no a la persona.',
    riskLevel: 'rojo',
    interpretationRisk: 'Tokio o Guadalajara pueden percibir la frase como un juicio negativo hacia la competencia profesional de la persona.',
    culturalAdvice: 'En los entornos de ingeniería alemanes, la retroalimentación directa y sin rodeos es sinónimo de rigor profesional y honestidad, no de hostilidad interpersonal.',
    isScopeChange: false,
    gemeloResponse: 'Hemos registrado la observación técnica sobre la integración. Procedemos a revisar los logs del esquema conjunto para subsanar el bloqueo técnico de inmediato.',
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
    intendedMeaning: 'Se está solicitando incorporar una nueva funcionalidad o módulo que no forma parte del alcance acordado en el tablero.',
    riskLevel: 'rojo',
    interpretationRisk: 'Intento de compromiso no planificado que alteraría la capacidad pactada para el sprint.',
    culturalAdvice: 'El Gemelo tiene prohibición estricta de comprometer al integrante ausente o al equipo en adiciones de alcance sin deliberación previa.',
    isScopeChange: true,
    gemeloResponse: STRICT_UNAUTHORIZED_CHANGE_REPLY,
    status: 'pending',
    createdAt: 'Hoy a las 13:28 UTC',
    targetCardId: 'card-3',
  },
];
