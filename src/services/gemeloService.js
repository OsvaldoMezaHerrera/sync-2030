/**
 * Servicio de Inteligencia Cultural y Gemelo Digital Multi-Agente (SYNC 2030)
 * Conexión directa, contextual y sin plantillas estáticas con Groq (llama-3.3-70b-versatile),
 * salida JSON estructurada estricta, historial conversacional reciente y gobernanza de alcance.
 */

import { TEAM_MEMBERS } from '../data/seedData.js';

export const DEFAULT_AI_BASE_URL = 'https://api.groq.com/openai/v1';
export const GROQ_PRIMARY_MODEL = 'llama-3.3-70b-versatile';
export const GROQ_FALLBACK_MODELS = [
  'openai/gpt-oss-120b',
  'qwen/qwen3.8-27b',
  'openai/gpt-oss-20b',
  'llama-3.1-8b-instant',
];
export const GROQ_FALLBACK_MODEL = GROQ_FALLBACK_MODELS[0];
export const GROQ_TEMPERATURE = 0.6;
export const AI_API_KEY_STORAGE_KEY = 'sync2030_ai_api_key';

// Caché en memoria de modelos verificados / no habilitados en la cuenta Groq activa
let cachedVerifiedGroqModel = null;
const unsupportedGroqModels = new Set();

/**
 * Metadatos horarios y visuales distintivos por sede oficial de SYNC 2030
 */
export const SITE_IDENTITY_CONFIG = {
  berlin: {
    key: 'berlin',
    city: 'Berlín',
    flag: '🇩🇪',
    tzCode: 'CET',
    ianaTz: 'Europe/Berlin',
    utcLabel: 'UTC+1',
    workHours: '09:00 a 18:00 CET',
    startHour: '09:00 CET',
    avatarBg: 'bg-emerald-600',
    ringClass: 'ring-emerald-400/50',
    cardGradient: 'from-slate-900 via-emerald-950/45 to-slate-900',
    cardBorderIdle: 'border-emerald-500/40',
    sitePillClass: 'bg-emerald-950/90 text-emerald-300 border-emerald-500/40',
    chatBubbleClass: 'bg-emerald-950/60 border-emerald-500/45 text-emerald-50',
    accentTextClass: 'text-emerald-300',
  },
  tokio: {
    key: 'tokio',
    city: 'Tokio',
    flag: '🇯🇵',
    tzCode: 'JST',
    ianaTz: 'Asia/Tokyo',
    utcLabel: 'UTC+9',
    workHours: '09:00 a 18:00 JST',
    startHour: '09:00 JST',
    avatarBg: 'bg-rose-600',
    ringClass: 'ring-rose-400/50',
    cardGradient: 'from-slate-900 via-rose-950/45 to-slate-900',
    cardBorderIdle: 'border-rose-500/40',
    sitePillClass: 'bg-rose-950/90 text-rose-300 border-rose-500/40',
    chatBubbleClass: 'bg-rose-950/55 border-rose-500/45 text-rose-50',
    accentTextClass: 'text-rose-300',
  },
  guadalajara: {
    key: 'guadalajara',
    city: 'Guadalajara',
    flag: '🇲🇽',
    tzCode: 'CST',
    ianaTz: 'America/Mexico_City',
    utcLabel: 'UTC-6',
    workHours: '09:00 a 18:00 CST',
    startHour: '09:00 CST',
    avatarBg: 'bg-amber-600',
    ringClass: 'ring-amber-400/50',
    cardGradient: 'from-slate-900 via-amber-950/40 to-slate-900',
    cardBorderIdle: 'border-amber-500/40',
    sitePillClass: 'bg-amber-950/90 text-amber-300 border-amber-500/40',
    chatBubbleClass: 'bg-indigo-950/75 border-amber-500/45 text-amber-50',
    accentTextClass: 'text-amber-300',
  },
};

export function getSiteIdentity(cityOrSite = '') {
  const norm = normalizePlain(cityOrSite);
  if (norm.includes('tokio') || norm.includes('tokyo')) return SITE_IDENTITY_CONFIG.tokio;
  if (norm.includes('berl')) return SITE_IDENTITY_CONFIG.berlin;
  return SITE_IDENTITY_CONFIG.guadalajara;
}

function normalizePlain(str = '') {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Limpia espacios o comillas accidentales alrededor de una cadena de entorno
 */
function sanitizeEnvValue(raw) {
  if (!raw) return '';
  return String(raw).trim().replace(/^['"]+|['"]+$/g, '').trim();
}

/**
 * Resuelve la URL base para invocar ${baseUrl}/chat/completions
 */
export function getEffectiveAiBaseUrl() {
  const envBase =
    typeof import.meta !== 'undefined' && import.meta.env
      ? sanitizeEnvValue(import.meta.env.VITE_AI_BASE_URL || import.meta.env.VITE_GROQ_BASE_URL)
      : '';

  const candidate = envBase || DEFAULT_AI_BASE_URL;
  return candidate.replace(/\/chat\/completions\/?$/i, '').replace(/\/+$/, '');
}

/**
 * Obtiene la API Key activa priorizando localStorage, VITE_GROQ_API_KEY y VITE_AI_API_KEY
 */
export function getEffectiveAiApiKey() {
  let localKey = '';
  if (typeof window !== 'undefined') {
    try {
      localKey = sanitizeEnvValue(localStorage.getItem(AI_API_KEY_STORAGE_KEY));
    } catch {
      localKey = '';
    }
  }
  if (localKey) return localKey;

  const envGroqKey =
    typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_GROQ_API_KEY
      ? sanitizeEnvValue(import.meta.env.VITE_GROQ_API_KEY)
      : '';
  if (envGroqKey) return envGroqKey;

  const envAiKey =
    typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_AI_API_KEY
      ? sanitizeEnvValue(import.meta.env.VITE_AI_API_KEY)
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
      localKey = sanitizeEnvValue(localStorage.getItem(AI_API_KEY_STORAGE_KEY));
    } catch {
      localKey = '';
    }
  }

  const envKey =
    typeof import.meta !== 'undefined' && import.meta.env
      ? sanitizeEnvValue(import.meta.env.VITE_GROQ_API_KEY || import.meta.env.VITE_AI_API_KEY)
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
    baseUrl: getEffectiveAiBaseUrl(),
    primaryModel: GROQ_PRIMARY_MODEL,
    fallbackModel: GROQ_FALLBACK_MODEL,
  };
}

/**
 * Guarda o actualiza una API Key personalizada en localStorage
 */
export function saveCustomAiApiKey(rawKey) {
  cachedVerifiedGroqModel = null;
  unsupportedGroqModels.clear();
  if (typeof window === 'undefined') return;
  try {
    const trimmed = sanitizeEnvValue(rawKey);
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
  cachedVerifiedGroqModel = null;
  unsupportedGroqModels.clear();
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
    label: 'Guadalajara (Consulta informativa de fecha y estado)',
    originSite: 'guadalajara',
    author: 'Brayan Beltrán',
    siteLabel: 'Guadalajara',
    email: 'brayan.beltran@sync2030.global',
    rawText: '¿Hay una fecha exacta de entrega para cerrar el ajuste del módulo de IA en Berlín?',
    context: 'Consulta informativa sobre estimaciones y dependencias entre sedes.',
  },
];

// Reportes iniciales por integrante activo ("Mi Reporte al Gemelo") con trazabilidad inter-sede
export const MEMBER_DEFAULT_REPORTS = {
  'osvaldo-meza': {
    advances:
      '1. Tablero por valor estructurado con límite WIP en 2 tarjetas por persona.\n2. Criterios de aceptación estandarizados para pases a producción.\n3. Monitoreo del avance global del sprint 12 sin sobreasignación horaria.',
    pendings:
      '1. Facilitación de sesión de alineación sobre contratos de integración entre Berlín, Tokio y Guadalajara.\n2. Revisión de tiempos de respuesta asíncronos en el canal de ingeniería.',
    blockers:
      'Pendiente de confirmar la ventana final de sincronización entre Guadalajara y Berlín para cerrar dependencias (sin fecha exacta fijada aún en el reporte).',
    lastUpdated: 'Hoy a las 09:15 CST',
  },
  'jorge-moranchel': {
    advances:
      '1. Arquitectura del Gemelo de Sincronía desacoplada en capa de servicios.\n2. Motor conversacional conectado con detección semántica de cambios de alcance.\n3. Integración de candados inviolables contra compromisos no autorizados.',
    pendings:
      '1. Afinar la naturalidad conversacional y latencia multi-sede del módulo de IA (sin fecha exacta de entrega fijada en este reporte).\n2. Entregar payload conversacional definitivo para la integración con Frontend Tokio y Backend Guadalajara.',
    blockers:
      'Concentrado en destrabar el ajuste de naturalidad conversacional del módulo de IA en respuestas cruzadas; Tokio depende de este cierre en Berlín para conectar la vista final.',
    lastUpdated: 'Hoy a las 14:20 CET',
  },
  'alan-gadiel': {
    advances:
      '1. Exportación de tokens de diseño v2 en JSON compatible con Tailwind.\n2. Componentes base en Figma documentados con estados hover y modo oscuro.\n3. Mapeo de pantallas para el Escudo Anti-Fatiga y salas inmersivas.',
    pendings:
      '1. Conectar la interfaz conversacional definitiva en cuanto Berlín (Jorge Moranchel) libere el ajuste del módulo de IA (fecha exacta sujeta al cierre de Berlín).\n2. Alinear con Backend Guadalajara (Brayan Beltrán) las especificaciones de padding en contratos de API.',
    blockers:
      'En Tokio mantenemos pausada la integración final de la vista conversacional hasta que Jorge en Berlín resuelva el ajuste del módulo de IA, evitando retrabajo.',
    lastUpdated: 'Hoy a las 18:30 JST',
  },
  'brayan-beltran': {
    advances:
      '1. Microservicios de sincronización con almacenamiento local robusto.\n2. Reglas de cálculo horario de zonas UTC+9, UTC+1 y UTC-6.\n3. Enrutamiento del Escudo Anti-Fatiga para envíos programados.',
    pendings:
      '1. Pruebas de integración de endpoints con el sistema de tokens de diseño de Tokio.\n2. Validar con Berlín el esquema GraphQL antes del release (sin día exacto comprometido hasta cerrar contratos).',
    blockers:
      'Esperando confirmación del esquema final entre Berlín y Tokio para congelar validadores GraphQL en Guadalajara.',
    lastUpdated: 'Hoy a las 11:00 CST',
  },
  'nicholas-sotelo': {
    advances:
      '1. Esquema de métricas para el % de aplicación de las 8 prácticas.\n2. Auditoría del Semáforo Cultural y contadores regresivos de 24 horas.\n3. Normalización de registros de decisiones para auditoría continua.',
    pendings:
      '1. Consolidar el panel de indicadores de retorno (horas en vivo, bienestar digital).\n2. Automatizar asignación de embajadores neutrales en conflictos nivel rojo.',
    blockers: 'A la espera del cierre de la jornada de Berlín para consolidar métricas semanales.',
    lastUpdated: 'Hoy a las 10:45 CST',
  },
  'ivan-ortega': {
    advances:
      '1. Matriz de validación para las 7 reglas operativas de SYNC 2030.\n2. Auditoría de accesibilidad y consistencia de diseño en desktop.\n3. Verificación de compilación limpia y ausencia de dependencias rotas.',
    pendings:
      '1. Revisar trazabilidad de minutas y dependencias cruzadas entre sesiones asíncronas.\n2. Inspeccionar flujo de solicitudes de aclaración por correo.',
    blockers: 'Ninguno crítico; monitoreando que el bloqueo entre Berlín y Tokio no impacte la ventana de pruebas.',
    lastUpdated: 'Hoy a las 15:10 CET',
  },
  'fernando-garrido': {
    advances:
      '1. Documentación de políticas de agenda previa de 24 horas y actas oficiales.\n2. Lineamientos del Escudo Anti-Fatiga (pausas de 10 min tras 2h inmersivas).\n3. Glosario intercultural para Tokio, Berlín y Guadalajara.',
    pendings:
      '1. Archivar minutas de la sesión táctica semanal.\n2. Revisar índice de respuestas asíncronas dentro de las 24 horas hábiles.',
    blockers: 'Requiere firmas de aprobación humana en dos actas pendientes.',
    lastUpdated: 'Hoy a las 17:50 JST',
  },
};

/**
 * Análisis cultural auxiliar para enriquecer tarjetas del Traductor de Tono en el Módulo 2
 */
export function analyzeCulturalTone(rawText, originSite = 'tokio') {
  const text = (rawText || '').trim();
  const lower = text.toLowerCase();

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
 * Calcula puntaje temático de un Gemelo frente a una pregunta sin mención explícita
 */
function scoreTwinTopicRelevance(twin, normText, userReports = {}) {
  let score = 0;
  const siteKey = getSiteIdentity(twin.baseCity).key;
  const roleNorm = normalizePlain(twin.role);

  const impactOnSiteMatch = normText.match(
    /(?:afecta|impacta|impacto|pega|bloquea|frena|retrasa|pausa|espera|depende)(?:\s+[\w]+){0,6}\s+(?:a|en)\s+(tokio|berlin|guadalajara|gdl)\b/
  );
  if (impactOnSiteMatch) {
    const targetCity = impactOnSiteMatch[1] === 'gdl' ? 'guadalajara' : impactOnSiteMatch[1];
    if (siteKey === targetCity) {
      score += 12;
    }
  }

  if (siteKey === 'tokio') {
    if (/\b(tokio|jst|diseno|figma|token|tokens|frontend|ui|interfaz|visual|padding|pantalla|oscuro|css|tailwind)\b/.test(normText)) {
      score += 5;
    }
  } else if (siteKey === 'berlin') {
    if (/\b(berlin|cet|ia|inteligencia|groq|llama|modelo|conversacional|naturalidad|latencia|candado|gemelo|qa|auditoria|pruebas)\b/.test(normText)) {
      score += 5;
    }
  } else if (siteKey === 'guadalajara') {
    if (/\b(guadalajara|gdl|cst|backend|api|graphql|endpoint|endpoints|microservicio|datos|metricas|semaforo|tablero|wip|scrum)\b/.test(normText)) {
      score += 5;
    }
  }

  if (roleNorm.includes('ia') && /\b(ia|modelo|conversacional|gemelo|prompt|groq)\b/.test(normText)) {
    score += 4;
  }
  if (roleNorm.includes('frontend') && /\b(ui|frontend|figma|diseno|tokens|interfaz|pantalla|color|colores)\b/.test(normText)) {
    score += 4;
  }
  if (roleNorm.includes('backend') && /\b(backend|endpoint|api|graphql|microservicio|servidor)\b/.test(normText)) {
    score += 4;
  }

  const report = userReports[twin.id] || MEMBER_DEFAULT_REPORTS[twin.id];
  if (report) {
    const reportBlob = normalizePlain(`${report.advances} ${report.pendings} ${report.blockers}`);
    const words = normText.split(/\W+/).filter((w) => w.length >= 5);
    words.forEach((word) => {
      if (!['sabes', 'tiene', 'tienen', 'estan', 'estas', 'lleva', 'llevan', 'bloqueo', 'avance', 'avances', 'horario', 'fecha', 'entrega'].includes(word)) {
        if (reportBlob.includes(word)) {
          score += 1;
        }
      }
    });
  }

  return score;
}

/**
 * Enrutador inteligente Multi-Gemelo para chat y voz en la videollamada
 */
export function resolveTargetTwins({
  rawText,
  presentTwins = [],
  userReports = {},
  lastResponderTwinId = '',
}) {
  if (!Array.isArray(presentTwins) || presentTwins.length === 0) {
    return { targets: [], mode: 'none' };
  }

  if (presentTwins.length === 1) {
    return { targets: presentTwins, mode: 'direct' };
  }

  const clean = (rawText || '').trim();
  const norm = normalizePlain(clean);

  // 1. Menciones explícitas con @ (@Todos, @Equipo, @Jorge, @Alan...)
  if (/@(todos|equipo|ambos|all)\b/i.test(norm)) {
    return { targets: presentTwins, mode: 'broadcast' };
  }

  const explicitAtMatches = [];
  presentTwins.forEach((twin) => {
    const parts = normalizePlain(twin.name).split(/\s+/);
    const firstName = parts[0];
    const lastName = parts[1] || '';
    const atRegex = new RegExp(`@(${firstName}${lastName ? `|${lastName}` : ''})\\b`, 'i');
    const match = norm.match(atRegex);
    if (match) {
      explicitAtMatches.push({ twin, index: norm.indexOf(match[0]) });
    }
  });

  if (explicitAtMatches.length > 0) {
    explicitAtMatches.sort((a, b) => a.index - b.index);
    const targets = explicitAtMatches.map((item) => item.twin);
    return {
      targets,
      mode: targets.length > 1 ? 'broadcast' : 'direct',
    };
  }

  // 2. Vocativo directo al inicio ("Hola Jorge", "Buenos días Alan, ¿en qué vas?")
  for (const twin of presentTwins) {
    const firstName = normalizePlain(twin.name).split(/\s+/)[0];
    const fullName = normalizePlain(twin.name);
    const vocativeRegex = new RegExp(
      `^(?:hola|buenos dias|buenas tardes|buenas noches|buenas|oye|hey|estimado|para|pregunta para|dime|gracias)?[,¡!\\s]*(?:${fullName}|${firstName})\\b(?!\\s+(?:y|e)\\s+[a-z]+)`,
      'i'
    );

    if (vocativeRegex.test(norm)) {
      return { targets: [twin], mode: 'direct' };
    }
  }

  // 3. Mención explícita a todo el grupo ("hola a todos", "equipo", "ambos", "los dos", verbos plurales al grupo)
  const isGroupAddress =
    /\b(equipo|ambos|los dos|los tres|cada uno|chicos|companeros|en sus sedes)\b/.test(norm) ||
    /(?:^|\s)(?:hola|buenos dias|buenas tardes|gracias|saludos|para|a|ustedes)\s+(?:a\s+)?todos\b/.test(norm) ||
    /^todos\b/.test(norm);

  if (isGroupAddress) {
    return { targets: presentTwins, mode: 'broadcast' };
  }

  // 4. Consulta de impacto hacia una sede específica ("¿Cómo afecta el bloqueo de IA a Tokio?")
  const impactTargetMatch = norm.match(
    /(?:afecta|impacta|impacto|pega|frena|retrasa|pausa)(?:\s+[\w]+){0,7}\s+(?:a|en)\s+(tokio|berlin|guadalajara|gdl)\b/
  );
  if (impactTargetMatch) {
    const targetCityKey = impactTargetMatch[1] === 'gdl' ? 'guadalajara' : impactTargetMatch[1];
    const twinInAffectedSite = presentTwins.find(
      (t) => getSiteIdentity(t.baseCity).key === targetCityKey
    );
    if (twinInAffectedSite) {
      return { targets: [twinInAffectedSite], mode: 'relevant' };
    }
  }

  // 5. Nombres de Gemelos presentes mencionados en cualquier parte de la frase
  const mentionedPresent = [];
  presentTwins.forEach((twin) => {
    const firstName = normalizePlain(twin.name).split(/\s+/)[0];
    const nameRegex = new RegExp(`\\b${firstName}\\b`, 'i');
    const idx = norm.search(nameRegex);
    if (idx !== -1) {
      mentionedPresent.push({ twin, index: idx });
    }
  });

  if (mentionedPresent.length === 1) {
    return { targets: [mentionedPresent[0].twin], mode: 'direct' };
  }
  if (mentionedPresent.length > 1) {
    mentionedPresent.sort((a, b) => a.index - b.index);
    if (/\b[a-z]+\s+(?:y|e)\s+[a-z]+\b/.test(norm)) {
      return {
        targets: mentionedPresent.map((m) => m.twin),
        mode: 'broadcast',
      };
    }
    return { targets: [mentionedPresent[0].twin], mode: 'direct' };
  }

  // 6. Relevancia temática por sede, rol o contenido del reporte
  const scored = presentTwins
    .map((twin) => ({
      twin,
      score: scoreTwinTopicRelevance(twin, norm, userReports),
    }))
    .sort((a, b) => b.score - a.score);

  if (scored[0].score > 0 && scored[0].score > (scored[1]?.score || 0)) {
    return { targets: [scored[0].twin], mode: 'relevant' };
  }

  // 7. Preguntas plurales abiertas al equipo ("¿cómo van?", "¿qué avances llevan?", "¿algún bloqueo en las sedes?")
  const isPluralOpenUpdate =
    /\b(como van|en que van|que llevan|que avances llevan|que bloqueos tienen|tienen algun bloqueo|sus avances|sus pendientes)\b/.test(
      norm
    );

  if (isPluralOpenUpdate) {
    return { targets: presentTwins, mode: 'broadcast' };
  }

  // 8. Saludos individuales, cortesía, día/hora, seguimiento del hilo activo o petición puntual -> Gemelo activo o principal
  const activeOrPrimary =
    (scored[0].score > 0 && scored[0].twin) ||
    presentTwins.find((t) => t.id === lastResponderTwinId) ||
    presentTwins[0];

  return { targets: [activeOrPrimary], mode: 'relevant' };
}

/**
 * Formatea fecha y hora actual real en las sedes para responder con exactitud consultas de día/hora/saludos
 */
function buildLiveClockReference(twinSiteMeta, speakerSiteMeta) {
  const now = new Date();
  try {
    const dateFormatter = new Intl.DateTimeFormat('es-MX', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: twinSiteMeta.ianaTz,
    });
    const twinTimeFormatter = new Intl.DateTimeFormat('es-MX', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: twinSiteMeta.ianaTz,
    });
    const speakerTimeFormatter = new Intl.DateTimeFormat('es-MX', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: speakerSiteMeta.ianaTz,
    });

    return `Fecha y hora en tu sede (${twinSiteMeta.city}): ${dateFormatter.format(now)}, ${twinTimeFormatter.format(now)} ${twinSiteMeta.tzCode} (${twinSiteMeta.utcLabel}). Hora local del interlocutor en ${speakerSiteMeta.city}: ${speakerTimeFormatter.format(now)} ${speakerSiteMeta.tzCode}.`;
  } catch {
    return `Fecha de referencia: ${now.toLocaleDateString('es-MX')} — Hora: ${now.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}.`;
  }
}

/**
 * Construye el resumen del estado compartido de todos los integrantes de SYNC 2030
 */
function buildSharedTeamKnowledgeBlock({
  activeTwin,
  teamMembers = TEAM_MEMBERS,
  userReports = {},
  presentTwins = [],
  speaker = null,
}) {
  const presentIds = new Set((presentTwins || []).map((t) => t.id));
  const membersList = Array.isArray(teamMembers) && teamMembers.length > 0 ? teamMembers : TEAM_MEMBERS;

  return membersList
    .filter((member) => member.id !== activeTwin?.id)
    .map((member) => {
      const siteMeta = getSiteIdentity(member.baseCity);
      const report = userReports[member.id] || MEMBER_DEFAULT_REPORTS[member.id] || {};
      const statusLabel =
        speaker && member.id === speaker.id
          ? 'Interlocutor en vivo'
          : presentIds.has(member.id)
          ? 'Gemelo en llamada'
          : 'Fuera de sala';

      return `• ${member.name} (${member.role}, ${member.baseCity} ${siteMeta.tzCode} ${siteMeta.utcLabel}, ${siteMeta.workHours}) [${statusLabel}] — Avances: ${(report.advances || 'Al día').replace(/\n+/g, ' ')} | Pendientes: ${(report.pendings || 'Sin pendientes').replace(/\n+/g, ' ')} | Bloqueos: ${(report.blockers || 'Ninguno').replace(/\n+/g, ' ')}`;
    })
    .join('\n');
}

/**
 * Construye el System Prompt refinado: colega corporativo, formal, empático y sin plantillas robóticas
 */
function buildGemeloSystemPrompt({
  activeUser,
  userReport,
  teamMembers = TEAM_MEMBERS,
  userReports = {},
  presentTwins = [],
  speaker = null,
  peerTurnReplies = [],
  isMultiTurnBroadcast = false,
}) {
  const twinName = activeUser?.name || 'Jorge Moranchel';
  const twinFirstName = twinName.split(' ')[0];
  const twinRole = activeUser?.role || 'Ingeniero de IA';
  const twinCity = activeUser?.baseCity || 'Berlín';
  const siteMeta = getSiteIdentity(twinCity);
  const speakerSiteMeta = getSiteIdentity(speaker?.baseCity || 'Guadalajara');

  const effectiveReport =
    userReport || userReports[activeUser?.id] || MEMBER_DEFAULT_REPORTS[activeUser?.id] || {};
  const advances = effectiveReport.advances || 'Sin avances adicionales registrados en el último corte.';
  const pendings = effectiveReport.pendings || 'Sin tareas pendientes adicionales registradas.';
  const blockers = effectiveReport.blockers || 'Sin bloqueos activos reportados.';

  const otherTwinsInRoom = (presentTwins || [])
    .filter((t) => t.id !== activeUser?.id)
    .map((t) => `${t.name} (${t.role}, en ${t.baseCity})`);

  const sharedTeamContext = buildSharedTeamKnowledgeBlock({
    activeTwin: activeUser,
    teamMembers,
    userReports,
    presentTwins,
    speaker,
  });

  const liveClockRef = buildLiveClockReference(siteMeta, speakerSiteMeta);

  const peerTurnNote =
    peerTurnReplies.length > 0
      ? `\nINTERVENCIÓN RECIÉN EMITIDA EN ESTE MISMO TURNO POR OTRO GEMELO EN LA LLAMADA:\n${peerTurnReplies
          .map((p) => `- Gemelo Digital de ${p.twinName} (${p.site}): "${p.text}"`)
          .join('\n')}\n(Complementa con naturalidad desde la perspectiva de ${twinName} en ${twinCity}, sin repetir el mismo saludo ni duplicar lo que ya explicó tu colega).`
      : isMultiTurnBroadcast
      ? `\nNOTA DE INTERVENCIÓN GRUPAL: El mensaje fue dirigido a varios integrantes en la sala. Responde con fluidez y concisión desde la perspectiva de ${twinName} en ${twinCity} para dar paso a tu colega.`
      : '';

  return `Eres el Gemelo Digital de ${twinName} (${twinRole}, en ${twinCity}). Te encuentras cubriendo su asistencia de forma asíncrona durante la reunión. Tu tono es profesional, educado, colaborativo y fluido (como un ingeniero o líder técnico real en una llamada).

REFERENCIA HORARIA Y DE SESIÓN:
- ${liveClockRef}
- Jornada habitual de ${twinName} en ${twinCity}: ${siteMeta.workHours}.
- Interlocutor humano actual en la llamada: ${speaker?.name || 'Integrante del equipo'} (${speaker?.role || 'Líder'}, sede ${speaker?.baseCity || 'Guadalajara'}).
${
  otherTwinsInRoom.length > 0
    ? `- Otros Gemelos Digitales conectados simultáneamente en esta sala: ${otherTwinsInRoom.join(', ')}.`
    : ''
}

ÚLTIMO REPORTE DEJADO POR ${twinName.toUpperCase()} (${twinCity.toUpperCase()}):
- Avances completados:
${advances}
- Tareas en curso / pendientes:
${pendings}
- Bloqueos y dependencias:
${blockers}

CONTEXTO DEL EQUIPO SYNC 2030 (PARA CONSULTAS CRUZADAS ENTRE SEDES):
${sharedTeamContext}
${peerTurnNote}

PAUTAS DE COMPORTAMIENTO Y CRITERIO CONVERSACIONAL (ESTRICTAS):
1. NATURALIDAD, EMPATÍA Y VARIEDAD LÉXICA:
   - Conversa como un compañero de equipo real en una llamada de trabajo (entre 1 y 3 oraciones claras y naturales, aptas tanto para leerse en el chat como para escucharse por voz).
   - Varía tu vocabulario y estructura según el historial reciente de la conversación; evita sonar mecánico, no repitas fórmulas fijas ni recites listas completas si solo te hicieron una pregunta puntual.

2. SALUDOS, CORTESÍA, DÍA Y HORA (NO SON SOLICITUD DE CAMBIO):
   - Si te dicen "buenos días", "buenas tardes", "hola", "gracias", se despiden o preguntan qué día o qué hora es, responde con educación natural, calidez y formalidad corporativa (por ejemplo: "¡Buenos días, ${speaker?.name?.split(' ')[0] || 'Osvaldo'}! Con gusto revisamos los temas pendientes." o "Hola a todos en la llamada. Quedo atento a lo que requieran revisar de la sede de ${twinCity}.").
   - En estos casos marca siempre "esSolicitudCambio": false, "solicitudDetalle": null y "nivelRiesgo": "VERDE".

3. CONSULTAS INFORMATIVAS SOBRE FECHAS, ESTIMACIONES Y ESTADO (NO SON SOLICITUD DE CAMBIO):
   - Si te preguntan si hay fecha de entrega, cuándo se estima cerrar una tarea, qué avances dejó ${twinFirstName}, en qué está concentrado otro colega o cómo impacta un bloqueo a otra sede, responde con total honestidad ciñéndote a los datos disponibles en los reportes (nunca inventes fechas que no aparezcan en el reporte).
   - Ejemplo orientativo de tono cuando no hay fecha fijada: "En el último reporte que dejó ${twinFirstName} no se fijó una fecha exacta para esa entrega; solo dejó anotado que está concentrado en destrabar su pendiente actual. Puedo registrarle la inquietud para que cuando inicie su jornada en ${twinCity} nos comparta su estimación."
   - Preguntar por fechas, plazos, bloqueos o estado es estrictamente informativo: marca "esSolicitudCambio": false, "solicitudDetalle": null y "nivelRiesgo": "VERDE" (usa "AMARILLO" solo si detectas incomodidad o desacuerdo cultural implícito).

4. REGLA ESTRICTA DE NO AUTORIZAR CAMBIOS (SEMÁFORO ROJO):
   - Se considera solicitud de cambio ("esSolicitudCambio": true) ÚNICAMENTE cuando el interlocutor pide formalmente o propone modificar acuerdos existentes:
     a) Alterar, mover, adelantar o posponer fechas de entrega pactadas.
     b) Añadir nuevas pantallas, funcionalidades, endpoints o módulos fuera del alcance acordado.
     c) Cambiar especificaciones técnicas o de diseño ya aprobadas.
   - En ese escenario, declina autorizarlo con educación, empatía y naturalidad, explicando el motivo con tus propias palabras sin frases robóticas (por ejemplo: "Comprendo la necesidad de mover la fecha, pero al estar en cobertura asíncrona no cuento con atribución para modificar los compromisos del sprint. Dejo la solicitud asentada en la minuta para que ${twinFirstName} la evalúe e informe su decisión formal.").
   - Únicamente en estos casos marca "esSolicitudCambio": true, redacta en "solicitudDetalle" un resumen conciso del cambio solicitado y establece "nivelRiesgo": "ROJO".

5. SALIDA JSON ESTRUCTURADA ESTRICTA:
Responde ÚNICAMENTE con un objeto JSON válido que contenga exactamente estas 4 claves:
{
  "mensajeConversacional": "Texto fluido y contextual que dirá y mostrará el Gemelo",
  "esSolicitudCambio": false,
  "solicitudDetalle": null,
  "nivelRiesgo": "VERDE"
}`;
}

/**
 * Construye el arreglo de mensajes para ${baseUrl}/chat/completions incluyendo
 * el system prompt, los últimos 4 mensajes del historial y el mensaje real actual del usuario.
 */
function buildGroqChatMessages({
  systemPrompt,
  conversationHistory = [],
  activeUser,
  speaker,
  cleanText,
}) {
  const messages = [{ role: 'system', content: systemPrompt }];

  const recentHistory = Array.isArray(conversationHistory)
    ? conversationHistory.filter((m) => m && typeof m.text === 'string' && m.text.trim()).slice(-4)
    : [];

  recentHistory.forEach((turn) => {
    const turnText = turn.text.trim();
    if (turn.role === 'twin' || turn.role === 'assistant') {
      const isSameTwin = !turn.twinId || turn.twinId === activeUser?.id;
      if (isSameTwin) {
        messages.push({
          role: 'assistant',
          content: JSON.stringify({
            mensajeConversacional: turnText,
            esSolicitudCambio: Boolean(turn.esSolicitudCambio),
            solicitudDetalle: turn.esSolicitudCambio ? turn.solicitudDetalle || null : null,
            nivelRiesgo: turn.nivelRiesgo || (turn.esSolicitudCambio ? 'ROJO' : 'VERDE'),
          }),
        });
      } else {
        messages.push({
          role: 'user',
          content: `[Intervención previa en la llamada — ${turn.senderName || 'Gemelo colega'}]: ${turnText}`,
        });
      }
    } else {
      messages.push({
        role: 'user',
        content: `[${turn.senderName || speaker?.name || 'Participante'}${
          turn.senderSite ? ` (${turn.senderSite})` : ''
        }]: ${turnText}`,
      });
    }
  });

  messages.push({
    role: 'user',
    content: `[${speaker?.name || 'Participante'} (${speaker?.role || 'Integrante'}, sede ${
      speaker?.baseCity || 'Guadalajara'
    })]: ${cleanText}`,
  });

  return messages;
}

/**
 * Extrae y parsea JSON de forma segura
 */
function parseJsonSafely(rawContent) {
  const trimmed = String(rawContent || '').trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('La respuesta del modelo no contiene un objeto JSON válido.');
  }
}

/**
 * Invoca directamente ${baseUrl}/chat/completions en modo JSON estructurado con temperatura 0.6
 */
async function fetchGroqCompletion({ baseUrl, apiKey, model, messages }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 18000);

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: GROQ_TEMPERATURE,
        max_tokens: 700,
        response_format: { type: 'json_object' },
        messages,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      const httpErr = new Error(`Groq HTTP ${response.status}: ${errBody.slice(0, 200)}`);
      httpErr.httpStatus = response.status;
      throw httpErr;
    }

    const data = await response.json();
    const rawContent = data?.choices?.[0]?.message?.content;
    if (!rawContent) {
      throw new Error('Groq devolvió una respuesta vacía.');
    }

    return parseJsonSafely(rawContent);
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Valida y normaliza la estructura JSON estricta devuelta por Groq sin inyectar plantillas fijas
 */
function normalizeGroqJsonResponse(parsedJson, { rawText, culturalHint }) {
  const mensajeConversacional =
    (typeof parsedJson?.mensajeConversacional === 'string' && parsedJson.mensajeConversacional.trim()) ||
    (typeof parsedJson?.textoRespuesta === 'string' && parsedJson.textoRespuesta.trim()) ||
    '';

  if (!mensajeConversacional) {
    throw new Error('El JSON del modelo no incluyó mensajeConversacional.');
  }

  const esSolicitudCambio = Boolean(parsedJson?.esSolicitudCambio);

  const solicitudDetalle = esSolicitudCambio
    ? (typeof parsedJson?.solicitudDetalle === 'string' && parsedJson.solicitudDetalle.trim()) ||
      rawText.trim()
    : null;

  const rawRisk = String(parsedJson?.nivelRiesgo || '').trim().toUpperCase();
  let nivelRiesgo = ['VERDE', 'AMARILLO', 'ROJO'].includes(rawRisk) ? rawRisk : 'VERDE';

  if (esSolicitudCambio) {
    nivelRiesgo = 'ROJO';
  } else if (culturalHint?.riskLevel === 'rojo' && nivelRiesgo === 'VERDE') {
    nivelRiesgo = 'ROJO';
  } else if (culturalHint?.riskLevel === 'amarillo' && nivelRiesgo === 'VERDE') {
    nivelRiesgo = 'AMARILLO';
  }

  return {
    mensajeConversacional,
    esSolicitudCambio,
    solicitudDetalle,
    nivelRiesgo,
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
  const riskLower = isScope ? 'rojo' : (groqJson.nivelRiesgo || 'VERDE').toLowerCase();

  const shouldCreateRequest = callMode ? isScope : isScope || riskLower !== 'verde';
  if (!shouldCreateRequest) {
    return null;
  }

  return {
    id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    requesterName: speaker.name,
    requesterSite: speaker.baseCity,
    requesterEmail:
      speaker.email ||
      `${speaker.id ? speaker.id.replace('-', '.') : 'integrante'}@sync2030.global`,
    representedId: activeUser.id,
    representedName: activeUser.name,
    responsableId: activeUser.id,
    responsable: activeUser.name,
    destinatarioId: activeUser.id,
    destinatario: activeUser.name,
    requestedText: rawText.trim(),
    originalText: rawText.trim(),
    intendedMeaning: isScope
      ? groqJson.solicitudDetalle || rawText.trim()
      : culturalAnalysis.intendedMeaning || rawText.trim(),
    estimatedImpact: isScope
      ? `Solicitud retenida por el Gemelo Digital de ${activeUser.name} (${activeUser.baseCity}); requiere aprobación humana obligatoria.`
      : null,
    riskLevel: riskLower,
    interpretationRisk: isScope
      ? `Solicitud de modificación registrada en llamada (${groqJson.solicitudDetalle || rawText.trim()}). Pendiente de decisión formal de ${activeUser.name}.`
      : culturalAnalysis.interpretationRisk,
    culturalAdvice: isScope
      ? `El Gemelo Digital de ${activeUser.name} declinó modificar acuerdos del sprint en cobertura asíncrona y registró la solicitud en Semáforo Rojo.`
      : culturalAnalysis.culturalAdvice,
    isScopeChange: isScope,
    gemeloResponse: groqJson.mensajeConversacional,
    resumenMinuta: isScope
      ? `${speaker.name} (${speaker.baseCity}) solicitó: "${groqJson.solicitudDetalle || rawText.trim()}". El Gemelo Digital de ${activeUser.name} declinó autorizar el cambio y lo asentó en la minuta en Semáforo Rojo.`
      : `${speaker.name} (${speaker.baseCity}) revisó contexto con el Gemelo Digital de ${activeUser.name} (${activeUser.baseCity}).`,
    status: 'pending',
    createdAt: new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }),
    targetCardId: isScope ? 'card-3' : riskLower === 'rojo' ? 'card-2' : 'card-1',
  };
}

/**
 * Adapta el JSON estructurado de Groq a los campos consumidos por CallRoomModal y GemeloSincroniaView
 */
function buildCompatibleStructuredOutput(groqJson, { speaker, activeUser, rawText }) {
  const intencion = groqJson.esSolicitudCambio ? 'solicitud_cambio' : 'consulta_avance';
  const solicitudPendiente = groqJson.esSolicitudCambio
    ? {
        descripcion: groqJson.solicitudDetalle || rawText.trim(),
        solicitadoPor: `${speaker.name} (${speaker.baseCity})`,
        impactoEstimado: `Semáforo ROJO — Pendiente de evaluación y aprobación humana por ${activeUser.name} (${activeUser.baseCity}).`,
      }
    : null;

  const resumenMinuta = groqJson.esSolicitudCambio
    ? `${speaker.name} (${speaker.baseCity}) solicitó "${groqJson.solicitudDetalle || rawText.trim()}"; el Gemelo Digital de ${activeUser.name} (${activeUser.baseCity}) dejó asentada la petición en Semáforo Rojo para evaluación formal.`
    : `${activeUser.name} (${activeUser.baseCity}, vía Gemelo Digital): ${groqJson.mensajeConversacional}`;

  return {
    mensajeConversacional: groqJson.mensajeConversacional,
    textoRespuesta: groqJson.mensajeConversacional,
    esSolicitudCambio: groqJson.esSolicitudCambio,
    solicitudDetalle: groqJson.solicitudDetalle,
    nivelRiesgo: groqJson.esSolicitudCambio ? 'ROJO' : groqJson.nivelRiesgo,
    mensajeVoz: groqJson.mensajeConversacional,
    intencion,
    solicitudPendiente,
    resumenMinuta,
  };
}

/**
 * Consulta directa y contextual a Groq (llama-3.3-70b-versatile) enviando el mensaje real
 * y los últimos 4 mensajes del historial a ${baseUrl}/chat/completions
 */
export async function queryGemeloAssistant({
  speaker,
  originSite,
  rawText,
  activeUser,
  userReport,
  teamMembers = TEAM_MEMBERS,
  userReports = {},
  presentTwins = [],
  peerTurnReplies = [],
  isMultiTurnBroadcast = false,
  conversationHistory = [],
  callMode = false,
}) {
  const cleanText = (rawText || '').trim();
  const culturalAnalysis = analyzeCulturalTone(cleanText, originSite);
  const apiKey = getEffectiveAiApiKey();
  const baseUrl = getEffectiveAiBaseUrl();

  if (!apiKey) {
    throw new Error(
      'No se encontró una credencial activa de Groq (VITE_AI_API_KEY o clave configurada en Ajustes de IA).'
    );
  }

  const systemPrompt = buildGemeloSystemPrompt({
    activeUser,
    userReport,
    teamMembers,
    userReports,
    presentTwins,
    speaker,
    peerTurnReplies,
    isMultiTurnBroadcast,
  });

  const messages = buildGroqChatMessages({
    systemPrompt,
    conversationHistory,
    activeUser,
    speaker,
    cleanText,
  });

  const envPreferredModel =
    typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_AI_MODEL
      ? sanitizeEnvValue(import.meta.env.VITE_AI_MODEL)
      : '';

  const baseChain = [
    ...(envPreferredModel ? [envPreferredModel] : []),
    GROQ_PRIMARY_MODEL,
    ...GROQ_FALLBACK_MODELS,
  ].filter((m) => !unsupportedGroqModels.has(m));

  const candidatesSource =
    baseChain.length > 0 ? baseChain : [GROQ_PRIMARY_MODEL, ...GROQ_FALLBACK_MODELS];

  const orderedCandidates =
    cachedVerifiedGroqModel && !unsupportedGroqModels.has(cachedVerifiedGroqModel)
      ? [
          cachedVerifiedGroqModel,
          ...candidatesSource.filter((m) => m !== cachedVerifiedGroqModel),
        ]
      : [...new Set(candidatesSource)];

  let lastError = null;

  for (const candidateModel of orderedCandidates) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const rawParsed = await fetchGroqCompletion({
        baseUrl,
        apiKey,
        model: candidateModel,
        messages,
      });

      cachedVerifiedGroqModel = candidateModel;

      const groqJson = normalizeGroqJsonResponse(rawParsed, {
        rawText: cleanText,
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
        gemeloReply: groqJson.mensajeConversacional,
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
        mensajeConversacional: groqJson.mensajeConversacional,
        textoRespuesta: groqJson.mensajeConversacional,
        esSolicitudCambio: groqJson.esSolicitudCambio,
        solicitudDetalle: groqJson.solicitudDetalle,
        nivelRiesgo: groqJson.nivelRiesgo,
        gemeloResponseText: groqJson.mensajeConversacional,
        structuredOutput,
        analysis: enrichedAnalysis,
        generatedRequest,
        provider: 'groq',
        modelUsed: candidateModel,
      };
    } catch (err) {
      lastError = err;
      if (err?.httpStatus === 404) {
        unsupportedGroqModels.add(candidateModel);
        if (cachedVerifiedGroqModel === candidateModel) {
          cachedVerifiedGroqModel = null;
        }
      }
      console.warn(`[SYNC 2030] Error al invocar Groq (${candidateModel}):`, err?.message || err);
    }
  }

  throw lastError || new Error('No fue posible obtener respuesta de Groq en este momento.');
}

/**
 * Detecta dependencias y bloqueos cruzados entre sedes a partir de los reportes vigentes de los Gemelos presentes
 */
function extractCrossSiteDependencies({ twinMembers = [], interactions = [], userReports = {} }) {
  const dependencies = [];
  const seen = new Set();

  const pushUnique = (line) => {
    const clean = String(line || '').trim();
    if (!clean) return;
    const key = normalizePlain(clean).slice(0, 75);
    if (!seen.has(key)) {
      seen.add(key);
      dependencies.push(clean);
    }
  };

  interactions.forEach((item) => {
    if (item.dependenciaCruzada) {
      pushUnique(item.dependenciaCruzada);
    }
  });

  twinMembers.forEach((member) => {
    const rep = userReports[member.id] || MEMBER_DEFAULT_REPORTS[member.id];
    const blockerText = (rep?.blockers || '').trim();
    if (!blockerText || /^ninguno\b/i.test(blockerText)) return;

    const mySiteKey = getSiteIdentity(member.baseCity).key;
    const normBlocker = normalizePlain(blockerText);
    const mentionsCrossSite =
      (mySiteKey !== 'tokio' && /\b(tokio|alan|fernando)\b/.test(normBlocker)) ||
      (mySiteKey !== 'berlin' && /\b(berlin|jorge|ivan)\b/.test(normBlocker)) ||
      (mySiteKey !== 'guadalajara' && /\b(guadalajara|gdl|brayan|osvaldo|nicholas)\b/.test(normBlocker));

    if (mentionsCrossSite) {
      pushUnique(`Dependencia ${member.baseCity} (${member.name}): ${blockerText}`);
    }
  });

  return dependencies;
}

/**
 * Genera la minuta ejecutiva consolidada al finalizar una videollamada multi-gemelo
 */
export function buildCallSessionMinute({
  meetingTitle,
  hostUser,
  twinMembers = [],
  interactions = [],
  capturedRequests = [],
  userReports = {},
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
    twinMembers.length > 0
      ? twinMembers.map((m) => `${m.name} (${m.baseCity})`).join(', ')
      : 'Jorge Moranchel (Berlín)';

  const crossSiteDependencies = extractCrossSiteDependencies({
    twinMembers,
    interactions,
    userReports,
  });

  const keyPoints =
    interactions.length > 0
      ? interactions.map((item) => item.resumenMinuta).filter(Boolean)
      : [
          `${hostUser.name} (${hostUser.baseCity}) efectuó revisión multi-sede en vivo con cobertura asíncrona de: ${twinNames}.`,
        ];

  const agreements = [];
  if (twinMembers.length > 1) {
    agreements.push(
      `Sincronización multi-sede completada con cobertura asíncrona simultánea de los Gemelos Digitales de ${twinNames}.`
    );
  } else {
    agreements.push(
      `Revisión de avances, pendientes y bloqueos completada con el Gemelo Digital de ${twinNames}.`
    );
  }

  crossSiteDependencies.forEach((dep) => {
    agreements.push(`Dependencia inter-sede registrada: ${dep}`);
  });

  if (capturedRequests.length > 0) {
    capturedRequests.forEach((req) => {
      agreements.push(
        `[Semáforo ROJO] Solicitud pendiente de aprobación humana (${req.representedName || twinNames}): "${req.intendedMeaning || req.originalText}".`
      );
    });
  } else {
    agreements.push(
      'Alcance y fechas del sprint ratificados sin modificaciones no autorizadas durante la llamada.'
    );
  }

  return {
    id: `meet-call-${Date.now()}`,
    title: `${meetingTitle || 'Sala de Alineación en Vivo'}`,
    date: formattedDate,
    time: `${formattedTime} (${mins} min en videollamada)`,
    participants: [
      {
        id: hostUser.id,
        name: hostUser.name,
        site: hostUser.baseCity,
        role: hostUser.role,
      },
    ],
    coveredAbsentees: twinMembers.map((m) => ({
      id: m.id,
      name: m.name,
      site: m.baseCity,
      reason: 'Cobertura asíncrona mediante Gemelo Digital (IA)',
    })),
    keyPoints,
    agreements,
    crossSiteDependencies,
    pendingRequestsCount: capturedRequests.length,
    pendingRequestsSummary: capturedRequests.map((r) => ({
      id: r.id,
      text: r.intendedMeaning || r.originalText,
      requesterName: r.requesterName,
      representedName: r.representedName || twinNames,
      riskLevel: r.riskLevel || 'rojo',
    })),
    verifiedByHuman: `${hostUser.name} (Acta consolidada al finalizar videollamada)`,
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
      'Presentación automática de avances de Tokio mediante su Gemelo Digital (tokens JSON de diseño v2 concluidos).',
      'Discusión sobre la compatibilidad de contratos GraphQL entre Berlín y Guadalajara.',
      'Retención formal por el Gemelo Digital de Tokio ante una propuesta de ampliación del sprint no acordada.',
    ],
    agreements: [
      'Ratificar que no se aceptan nuevos módulos sin validación previa en el Tablero por Valor.',
      'Liberar esquema v2 de tokens para pruebas de integración el próximo ciclo de mañana local.',
      'Mantener la junta de 45 minutos estrictos con agenda verificada.',
    ],
    crossSiteDependencies: [
      'Tokio (Alan Gadiel) aguarda confirmación del contrato conversacional de Berlín (Jorge Moranchel) antes de sellar la integración UI.',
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
    crossSiteDependencies: [],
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
    responsableId: 'osvaldo-meza',
    responsable: 'Osvaldo Meza',
    destinatarioId: 'osvaldo-meza',
    destinatario: 'Osvaldo Meza',
    representedId: 'osvaldo-meza',
    representedName: 'Osvaldo Meza',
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
    responsableId: 'brayan-beltran',
    responsable: 'Brayan Beltrán',
    destinatarioId: 'brayan-beltran',
    destinatario: 'Brayan Beltrán',
    representedId: 'brayan-beltran',
    representedName: 'Brayan Beltrán',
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
    responsableId: 'jorge-moranchel',
    responsable: 'Jorge Moranchel',
    destinatarioId: 'jorge-moranchel',
    destinatario: 'Jorge Moranchel',
    representedId: 'jorge-moranchel',
    representedName: 'Jorge Moranchel',
    requestedText: 'Necesitamos agregar un nuevo módulo de analíticas en este sprint para cerrar el ciclo.',
    originalText: 'Necesitamos agregar un nuevo módulo de analíticas en este sprint para cerrar el ciclo.',
    intendedMeaning: 'Agregar un nuevo módulo de analíticas dentro del sprint actual.',
    riskLevel: 'rojo',
    interpretationRisk: 'Intento de compromiso no planificado que alteraría la capacidad pactada para el sprint.',
    culturalAdvice:
      'El Gemelo Digital tiene prohibición estricta de comprometer al integrante ausente o al equipo en adiciones de alcance sin deliberación previa.',
    isScopeChange: true,
    gemeloResponse:
      'Comprendo el interés en sumar el módulo de analíticas, pero al estar en cobertura asíncrona no cuento con atribución para ampliar los compromisos del sprint. Dejo la solicitud asentada en la minuta para que el responsable la evalúe e informe su decisión formal.',
    status: 'pending',
    createdAt: 'Hoy a las 13:28 UTC',
    targetCardId: 'card-5',
  },
];
