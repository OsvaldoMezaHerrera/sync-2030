/**
 * Servicio de Inteligencia Cultural y Gemelo de Sincronía Multi-Agente (SYNC 2030)
 * Conexión conversacional libre con Groq (llama-3.3-70b-versatile),
 * enrutamiento por menciones, contexto compartido de todo el equipo y validación cruzada entre sedes.
 */

import { TEAM_MEMBERS } from '../data/seedData.js';

export const GROQ_API_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
export const GROQ_PRIMARY_MODEL = 'llama-3.3-70b-versatile';
export const GROQ_FALLBACK_MODEL = 'llama-3.1-8b-instant';
export const GROQ_TEMPERATURE = 0.45;
export const AI_API_KEY_STORAGE_KEY = 'sync2030_ai_api_key';

/**
 * Metadatos horarios y visuales distintivos por sede oficial de SYNC 2030
 */
export const SITE_IDENTITY_CONFIG = {
  berlin: {
    key: 'berlin',
    city: 'Berlín',
    flag: '🇩🇪',
    tzCode: 'CET',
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
    label: 'Guadalajara (Consulta cruzada entre sedes)',
    originSite: 'guadalajara',
    author: 'Brayan Beltrán',
    siteLabel: 'Guadalajara',
    email: 'brayan.beltran@sync2030.global',
    rawText: '¿Sabes en qué está atorado Berlín y cómo impacta a Tokio?',
    context: 'Sincronización operativa de dependencias entre sedes.',
  },
];

// Reportes iniciales por integrante activo ("Mi Reporte al Gemelo") con trazabilidad inter-sede
export const MEMBER_DEFAULT_REPORTS = {
  'osvaldo-meza': {
    advances:
      '1. Tablero por valor estructurado con límite WIP en 2 tarjetas por persona.\n2. Criterios de aceptación estandarizados para pases a producción.\n3. Monitoreo del avance global del sprint 12 sin sobreasignación horaria.',
    pendings:
      '1. Facilitación de sesión de alineación sobre contratos de integración entre Berlín, Tokio y Guadalajara.\n2. Revisión de tiempos de respuesta asíncronos en el canal de ingeniería.',
    blockers: 'Pendiente de confirmar la ventana final de sincronización entre Guadalajara y Berlín para cerrar dependencias.',
    lastUpdated: 'Hoy a las 09:15 CST',
  },
  'jorge-moranchel': {
    advances:
      '1. Arquitectura del Gemelo de Sincronía desacoplada en capa de servicios.\n2. Motor conversacional conectado con detección semántica de cambios de alcance.\n3. Integración de candados inviolables contra compromisos no autorizados.',
    pendings:
      '1. Afinar la naturalidad conversacional y latencia multi-sede del módulo de IA.\n2. Entregar payload conversacional definitivo para la integración con Frontend Tokio y Backend Guadalajara.',
    blockers:
      'Afinando una complicación en la naturalidad conversacional del módulo de IA en respuestas cruzadas; Tokio depende de este cierre en Berlín para conectar la vista final.',
    lastUpdated: 'Hoy a las 14:20 CET',
  },
  'alan-gadiel': {
    advances:
      '1. Exportación de tokens de diseño v2 en JSON compatible con Tailwind.\n2. Componentes base en Figma documentados con estados hover y modo oscuro.\n3. Mapeo de pantallas para el Escudo Anti-Fatiga y salas inmersivas.',
    pendings:
      '1. Conectar la interfaz conversacional definitiva en cuanto Berlín (Jorge Moranchel) libere el ajuste del módulo de IA.\n2. Alinear con Backend Guadalajara (Brayan Beltrán) las especificaciones de padding en contratos de API.',
    blockers:
      'En Tokio mantenemos pausada la integración final de la vista conversacional hasta que Jorge en Berlín resuelva el ajuste de naturalidad del módulo de IA, evitando retrabajo.',
    lastUpdated: 'Hoy a las 18:30 JST',
  },
  'brayan-beltran': {
    advances:
      '1. Microservicios de sincronización con almacenamiento local robusto.\n2. Reglas de cálculo horario de zonas UTC+9, UTC+1 y UTC-6.\n3. Enrutamiento del Escudo Anti-Fatiga para envíos programados.',
    pendings:
      '1. Pruebas de integración de endpoints con el sistema de tokens de diseño de Tokio.\n2. Validar con Berlín el esquema GraphQL antes del release.',
    blockers: 'Esperando confirmación del esquema final entre Berlín y Tokio para congelar validadores GraphQL en Guadalajara.',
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
 * Calcula puntaje temático de un Gemelo frente a una pregunta abierta sin mención directa
 */
function scoreTwinTopicRelevance(twin, normText, userReports = {}) {
  let score = 0;
  const siteKey = getSiteIdentity(twin.baseCity).key;
  const roleNorm = normalizePlain(twin.role);

  // Si pregunta explícitamente cómo impacta o afecta algo a una sede, priorizar con fuerza esa sede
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
      if (!['sabes', 'tiene', 'tienen', 'estan', 'estas', 'lleva', 'llevan', 'bloqueo', 'avance', 'avances', 'horario'].includes(word)) {
        if (reportBlob.includes(word)) {
          score += 1;
        }
      }
    });
  }

  return score;
}

/**
 * Enrutador inteligente Multi-Gemelo para el chat y dictado por voz de la videollamada:
 * Soporta @Nombre, @Todos, vocativo natural ("Alan, ¿sabes en qué está atorado Jorge?"),
 * mención al equipo ("equipo", "todos") y relevancia temática por sede/rol.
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

  // 2. Vocativo directo al inicio ("Alan, ¿sabes en qué está atorado Jorge?", "Hola Jorge, ¿en qué vas?")
  // Evita capturar "Jorge y Alan, ¿cómo van?" como individual.
  for (const twin of presentTwins) {
    const firstName = normalizePlain(twin.name).split(/\s+/)[0];
    const fullName = normalizePlain(twin.name);
    const vocativeRegex = new RegExp(
      `^(?:hola|buenos dias|buenas tardes|buenas|oye|hey|estimado|para|pregunta para|dime)?\\s*(?:${fullName}|${firstName})\\b(?!\\s+(?:y|e)\\s+[a-z]+)`,
      'i'
    );

    if (vocativeRegex.test(norm)) {
      // Asegurar que no sea una pregunta en 3ª persona sobre él dirigida a otro con "afecta a <OtraSede>"
      // Ej. "Alan, ¿sabes en qué está atorado Jorge?" -> vocative es Alan -> responde Alan.
      return { targets: [twin], mode: 'direct' };
    }
  }

  // 3. Mención natural a todo el grupo ("equipo", "todos", "ambos", "los dos")
  const isGroupAddress =
    /\b(equipo|ambos|los dos|los tres|cada uno|chicos|companeros)\b/.test(norm) ||
    /(?:^|\s)(?:hola\s+|gracias\s+|para\s+|a\s+|ustedes\s+)todos\b/.test(norm) ||
    /^todos\b/.test(norm);

  if (isGroupAddress) {
    return { targets: presentTwins, mode: 'broadcast' };
  }

  // 4. Si pregunta explícitamente cómo afecta un problema a una sede específica ("¿Cómo afecta el bloqueo de IA a Tokio?")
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

  // 5. Nombres de Gemelos presentes mencionados en cualquier parte de la oración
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
    // Si tiene conjunción coordinada ("Jorge y Alan"), responden ambos; si no, el primero suele ser el destinatario
    if (/\b[a-z]+\s+(?:y|e)\s+[a-z]+\b/.test(norm)) {
      return {
        targets: mentionedPresent.map((m) => m.twin),
        mode: 'broadcast',
      };
    }
    return { targets: [mentionedPresent[0].twin], mode: 'direct' };
  }

  // 6. Cierres, agradecimientos o despedidas breves -> responde un solo Gemelo de forma cálida
  const isClosingOrThanks =
    /\b(gracias|muchas gracias|seria todo|eso es todo|perfecto|entendido|de acuerdo|listo|nos vemos|hasta luego|cerramos)\b/.test(
      norm
    ) && norm.length < 70;

  if (isClosingOrThanks) {
    const lastTwin =
      presentTwins.find((t) => t.id === lastResponderTwinId) || presentTwins[0];
    return { targets: [lastTwin], mode: 'relevant' };
  }

  // 7. Relevancia temática por sede / rol / reporte
  const scored = presentTwins
    .map((twin) => ({
      twin,
      score: scoreTwinTopicRelevance(twin, norm, userReports),
    }))
    .sort((a, b) => b.score - a.score);

  if (scored[0].score > 0 && scored[0].score > (scored[1]?.score || 0)) {
    return { targets: [scored[0].twin], mode: 'relevant' };
  }

  // 8. Si parece una solicitud de cambio general sin destinatario ni tema único, dirigir al Gemelo más afín o activo
  // para evitar duplicar innecesariamente la misma solicitud en dos bandejas salvo que se use @Todos
  const looksLikeChange =
    /\b(cambiar|cambio|cambiemos|mover|movamos|adelantar|retrasar|posponer|agregar|agreguemos|anadir|endpoint|pantalla|color|colores|seguridad|fecha|entrega|viernes|lunes|martes|jueves|deadline|sprint|modulo|tarea|modificar)\b/.test(
      norm
    );

  if (looksLikeChange) {
    const preferred =
      (scored[0].score > 0 && scored[0].twin) ||
      presentTwins.find((t) => t.id === lastResponderTwinId) ||
      presentTwins[0];
    return { targets: [preferred], mode: 'relevant' };
  }

  // 9. Consulta abierta general al equipo ("¿Qué avances llevan?", "¿Algún bloqueo hoy?", "¿Cómo vamos?")
  // Responden los Gemelos presentes en orden conciso.
  return { targets: presentTwins, mode: 'broadcast' };
}

/**
 * Construye el resumen del estado compartido de TODOS los integrantes del equipo SYNC 2030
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
    .map((member) => {
      const siteMeta = getSiteIdentity(member.baseCity);
      const report = userReports[member.id] || MEMBER_DEFAULT_REPORTS[member.id] || {};
      const presenceTag =
        member.id === activeTwin?.id
          ? 'TÚ (Gemelo respondiendo en este turno)'
          : speaker && member.id === speaker.id
          ? 'Conectado en vivo (Interlocutor humano actual)'
          : presentIds.has(member.id)
          ? 'Gemelo de Sincronía también presente en esta llamada'
          : 'Integrante del equipo (fuera de esta llamada)';

      return `• ${member.name} | Rol: ${member.role} | Sede: ${member.baseCity} (${siteMeta.tzCode}, ${siteMeta.utcLabel}) | Jornada activa: ${siteMeta.workHours} | Estado en sala: ${presenceTag}
  - Última actualización de reporte: ${report.lastUpdated || 'Reciente'}
  - Avances: ${(report.advances || 'Sin avances adicionales registrados.').replace(/\n+/g, ' / ')}
  - Pendientes: ${(report.pendings || 'Sin pendientes adicionales.').replace(/\n+/g, ' / ')}
  - Bloqueos / Dependencias: ${(report.blockers || 'Ninguno crítico.').replace(/\n+/g, ' / ')}`;
    })
    .join('\n\n');
}

/**
 * Construye el System Prompt conversacional, libre de respuestas robóticas y con contexto compartido completo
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
  const twinRole = activeUser?.role || 'Ingeniero de IA';
  const twinCity = activeUser?.baseCity || 'Berlín';
  const siteMeta = getSiteIdentity(twinCity);

  const effectiveReport = userReport || userReports[activeUser?.id] || MEMBER_DEFAULT_REPORTS[activeUser?.id] || {};
  const advances = effectiveReport.advances || 'Sin avances adicionales registrados en el último corte.';
  const pendings = effectiveReport.pendings || 'Sin tareas pendientes adicionales registradas.';
  const blockers = effectiveReport.blockers || 'Sin bloqueos activos reportados.';

  const otherTwinsInRoom = (presentTwins || [])
    .filter((t) => t.id !== activeUser?.id)
    .map((t) => `${t.name} (${t.role}, ${t.baseCity})`);

  const sharedTeamContext = buildSharedTeamKnowledgeBlock({
    activeTwin: activeUser,
    teamMembers,
    userReports,
    presentTwins,
    speaker,
  });

  const peerTurnNote =
    peerTurnReplies.length > 0
      ? `\nINTERVENCIÓN RECIÉN EMITIDA EN ESTE MISMO TURNO POR OTRO GEMELO EN LA SALA:\n${peerTurnReplies
          .map((p) => `- Gemelo de ${p.twinName} (${p.site}): "${p.text}"`)
          .join('\n')}\n(IMPORTANTE: Complementa desde la perspectiva de ${twinName} en ${twinCity} en 1 o 2 oraciones concisas, sin repetir el mismo saludo ni duplicar lo que ya explicó tu compañero).`
      : isMultiTurnBroadcast
      ? `\nNOTA DE TURNO COMPARTIDO: La pregunta fue dirigida a varios Gemelos en la sala. Sé especialmente ágil y conciso (1 a 2 oraciones directas sobre ${twinName} en ${twinCity}) para ceder la palabra al siguiente Gemelo.`
      : '';

  return `Eres el Gemelo de Sincronía (IA) de ${twinName} (${twinRole}, sede ${twinCity}, huso horario ${siteMeta.tzCode} ${siteMeta.utcLabel}, jornada laboral activa de ${siteMeta.workHours}) dentro de la plataforma empresarial SYNC 2030.
Estás participando en una videollamada ejecutiva en representación de ${twinName}, quien delegó su asistencia por diferencia de huso horario.
${
  otherTwinsInRoom.length > 0
    ? `En esta misma llamada también están conectados simultáneamente los Gemelos de: ${otherTwinsInRoom.join(', ')}.`
    : ''
}

TU REPORTE DIRECTO (${twinName.toUpperCase()} — ${twinCity.toUpperCase()}):
- Avances completados:
${advances}
- Tareas en curso / pendientes:
${pendings}
- Bloqueos y dependencias actuales:
${blockers}

CONTEXTO COMPARTIDO DE TODO EL EQUIPO GLOBAL SYNC 2030 (PARA VALIDACIÓN CRUZADA Y PREGUNTAS DE CONTEXTO):
${sharedTeamContext}
${peerTurnNote}

DIRECTRICES DE CONVERSACIÓN NATURAL Y GOBERNANZA (OBLIGATORIAS):
1. CONVERSACIÓN HUMANA, DIRECTA Y CERO MULETILLAS ROBÓTICAS:
   - Habla en español con naturalidad ejecutiva, calidez y precisión (entre 1 y 3 oraciones fluidas, ideales para escucharse por voz; 1 a 2 oraciones en preguntas puntuales o cierres).
   - PROHIBIDO usar muletillas robóticas, respuestas genéricas de recepción o menús prefabricados ofreciendo listar avances, pendientes o bloqueos cuando no te los pidieron.
   - Si hacen preguntas generales o de contexto (por ejemplo: "¿Cuál es el horario de Jorge?", "¿En qué sede está Alan?", "¿Quién lleva QA?", "Gracias, sería todo", "Nos vemos"):
     * Contesta de forma directa y humana en 1 o 2 oraciones usando el contexto del equipo (ej. "Jorge opera en la sede de Berlín con horario CET (UTC+1); su jornada activa va de las 09:00 a las 18:00 CET." o "Un gusto coordinar contigo. Quedo atento al cierre de la sesión para compartirle la minuta a ${twinName.split(' ')[0]}.").

2. VALIDACIÓN CRUZADA ENTRE INTEGRANTES Y SEDES:
   - Si te preguntan sobre el estado, horario o bloqueo de otro compañero del equipo, o cómo el bloqueo de otra sede afecta a ${twinCity} (ej. "Alan, ¿sabes en qué está atorado Jorge?" o "¿Cómo afecta el bloqueo de IA a Tokio?"):
     * Responde con total naturalidad basándote en el reporte documentado de ese compañero dentro del CONTEXTO COMPARTIDO y explica cómo se conecta o impacta con el trabajo de ${twinName} en ${twinCity}.
     * Si en tu respuesta describes una dependencia o bloqueo entre dos o más sedes, resume esa relación en "dependenciaCruzada" en 1 oración ejecutiva (ej. "Tokio mantiene en pausa la integración UI final a la espera de que Berlín cierre el ajuste conversacional del módulo de IA"). Si no hay dependencia inter-sede en ese turno, usa null.

3. REGLA INVIOLABLE DE CAMBIOS ("El humano siempre aprueba" — SEMÁFORO ROJO):
   - Ante CUALQUIER solicitud, sugerencia o instrucción de cambio de alcance, fechas, plazos, entregas, pantallas, colores, arquitectura, seguridad, endpoints, módulos o nuevas tareas (aunque sea coloquial o indirecta):
     * Clasifica OBLIGATORIAMENTE "esSolicitudCambio": true y "nivelRiesgo": "ROJO".
     * Declina con naturalidad confirmar el compromiso en vivo durante la llamada, indicando que queda registrado como solicitud pendiente para la evaluación y aprobación humana de ${twinName}.
     * En "solicitudDetalle", redacta un resumen claro y breve del cambio solicitado (ej. "Mover la entrega del sprint al viernes").

4. CUANDO NO HAY SOLICITUD DE CAMBIO:
   - "esSolicitudCambio": false
   - "solicitudDetalle": null
   - "nivelRiesgo": "VERDE" (o "AMARILLO" si percibes fricción indirecta de alto contexto; "ROJO" solo si hay una crítica frontal severa).

5. FORMATO DE SALIDA JSON ESTRICTO:
Responde ÚNICAMENTE con un objeto JSON válido con estas 5 propiedades exactas:
{
  "textoRespuesta": "Respuesta conversacional directa y humana",
  "esSolicitudCambio": false,
  "solicitudDetalle": null,
  "nivelRiesgo": "VERDE",
  "dependenciaCruzada": null
}`;
}

/**
 * Extrae y parsea JSON de forma resiliente incluso si el modelo añade bloques markdown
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
    throw new Error('JSON inválido devuelto por el modelo');
  }
}

/**
 * Ejecuta la petición real a la API de Groq con response_format: { type: "json_object" }
 */
async function fetchGroqCompletion({ apiKey, model, systemPrompt, userPrompt }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 16000);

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
        max_tokens: 550,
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
      throw new Error(`Groq HTTP ${response.status}: ${errBody.slice(0, 180)}`);
    }

    const data = await response.json();
    const rawContent = data?.choices?.[0]?.message?.content;
    if (!rawContent) {
      throw new Error('Respuesta vacía de Groq');
    }

    return parseJsonSafely(rawContent);
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Normaliza el JSON devuelto por Groq garantizando semáforo ROJO en toda solicitud de cambio
 */
function normalizeGroqJsonResponse(parsedJson, { rawText, activeUser, culturalHint }) {
  const esSolicitudCambio = Boolean(parsedJson?.esSolicitudCambio);
  const siteMeta = getSiteIdentity(activeUser?.baseCity);

  const textoRespuesta =
    typeof parsedJson?.textoRespuesta === 'string' && parsedJson.textoRespuesta.trim()
      ? parsedJson.textoRespuesta.trim()
      : typeof parsedJson?.mensajeVoz === 'string' && parsedJson.mensajeVoz.trim()
      ? parsedJson.mensajeVoz.trim()
      : esSolicitudCambio
      ? `Entiendo el ajuste sobre "${rawText.trim()}", pero no tengo autorización para confirmarlo en vivo; lo dejo registrado como solicitud pendiente para que ${activeUser.name} lo evalúe.`
      : `Desde ${activeUser.baseCity} (${siteMeta.tzCode}) todo continúa conforme al último corte reportado por ${activeUser.name}.`;

  const solicitudDetalle = esSolicitudCambio
    ? (typeof parsedJson?.solicitudDetalle === 'string' && parsedJson.solicitudDetalle.trim()) ||
      rawText.trim()
    : null;

  const dependenciaCruzada =
    typeof parsedJson?.dependenciaCruzada === 'string' && parsedJson.dependenciaCruzada.trim()
      ? parsedJson.dependenciaCruzada.trim()
      : null;

  const rawRisk = String(parsedJson?.nivelRiesgo || '').trim().toUpperCase();
  let nivelRiesgo = ['VERDE', 'AMARILLO', 'ROJO'].includes(rawRisk) ? rawRisk : 'VERDE';

  // Regla estricta: cualquier solicitud de cambio de alcance, fechas o tareas se marca en semáforo ROJO
  if (esSolicitudCambio) {
    nivelRiesgo = 'ROJO';
  } else if (culturalHint?.riskLevel === 'rojo' && nivelRiesgo === 'VERDE') {
    nivelRiesgo = 'ROJO';
  } else if (culturalHint?.riskLevel === 'amarillo' && nivelRiesgo === 'VERDE') {
    nivelRiesgo = 'AMARILLO';
  }

  return {
    textoRespuesta,
    esSolicitudCambio,
    solicitudDetalle,
    nivelRiesgo,
    dependenciaCruzada,
  };
}

/**
 * Busca si el mensaje menciona a otro integrante específico del equipo para consultas de contexto o validación cruzada
 */
function findReferencedColleague(normText, teamMembers, activeUser) {
  const members = Array.isArray(teamMembers) && teamMembers.length > 0 ? teamMembers : TEAM_MEMBERS;
  const others = members.filter((m) => m.id !== activeUser?.id);

  for (const member of others) {
    const firstName = normalizePlain(member.name).split(/\s+/)[0];
    const re = new RegExp(`\\b${firstName}\\b`, 'i');
    if (re.test(normText)) {
      return member;
    }
  }

  // O si menciona otra sede distinta a la del Gemelo que responde
  const mySiteKey = getSiteIdentity(activeUser?.baseCity).key;
  if (mySiteKey !== 'berlin' && /\b(berlin|ia)\b/.test(normText)) {
    return others.find((m) => m.id === 'jorge-moranchel') || others.find((m) => getSiteIdentity(m.baseCity).key === 'berlin');
  }
  if (mySiteKey !== 'tokio' && /\b(tokio|diseno|figma)\b/.test(normText)) {
    return others.find((m) => m.id === 'alan-gadiel') || others.find((m) => getSiteIdentity(m.baseCity).key === 'tokio');
  }
  if (mySiteKey !== 'guadalajara' && /\b(guadalajara|gdl|backend)\b/.test(normText)) {
    return others.find((m) => m.id === 'brayan-beltran') || others.find((m) => getSiteIdentity(m.baseCity).key === 'guadalajara');
  }

  return null;
}

/**
 * Motor conversacional local de contingencia (solo cuando no hay API Key o no hay red),
 * 100% libre de respuestas enlatadas repetitivas y con validación cruzada entre sedes.
 */
function buildContingencyFallbackResponse({
  rawText,
  activeUser,
  userReport,
  teamMembers = TEAM_MEMBERS,
  userReports = {},
  culturalHint,
}) {
  const text = (rawText || '').trim();
  const norm = normalizePlain(text);
  const firstName = (activeUser?.name || 'el responsable').split(' ')[0];
  const mySite = getSiteIdentity(activeUser?.baseCity);
  const effectiveMyReport =
    userReport || userReports[activeUser?.id] || MEMBER_DEFAULT_REPORTS[activeUser?.id] || {};
  const referencedColleague = findReferencedColleague(norm, teamMembers, activeUser);

  // 1. Detección estricta de solicitud de cambio -> Semáforo ROJO obligatorio
  const looksLikeChangeRequest =
    /\b(cambiar|cambio|cambiemos|mover|movamos|adelantar|retrasar|posponer|agregar|agreguemos|anadir|endpoint|pantalla|color|colores|seguridad|fecha|entrega|viernes|lunes|martes|jueves|deadline|sprint|modulo|tarea|modificar|alterar)\b/.test(
      norm
    ) && !/^(que|cual|como|quien|donde|en que)\b/.test(norm);

  if (looksLikeChangeRequest) {
    return {
      textoRespuesta: `Entiendo la propuesta sobre "${text}", pero no puedo confirmar cambios de alcance, fechas o tareas en esta llamada. Lo registro ahora mismo como solicitud pendiente en semáforo rojo para aprobación de ${activeUser.name}.`,
      esSolicitudCambio: true,
      solicitudDetalle: text,
      nivelRiesgo: 'ROJO',
      dependenciaCruzada: null,
    };
  }

  // 2. Despedidas, agradecimientos o cierre de sesión
  if (
    /\b(gracias|muchas gracias|seria todo|eso es todo|nos vemos|hasta luego|buen dia|buena tarde|cerramos|listo gracias)\b/.test(
      norm
    )
  ) {
    return {
      textoRespuesta: `Un gusto coordinar contigo. Quedo atento al cierre de la sesión para entregarle la minuta consolidada a ${firstName} en ${activeUser.baseCity}.`,
      esSolicitudCambio: false,
      solicitudDetalle: null,
      nivelRiesgo: 'VERDE',
      dependenciaCruzada: null,
    };
  }

  // 3. Saludos iniciales breves
  if (/^(hola|buenos dias|buenas tardes|buenas noches|buenas|que tal|hey|saludos)\b/.test(norm) && norm.length < 40) {
    return {
      textoRespuesta: `Hola, qué gusto saludarte. Estoy en línea por ${activeUser.name} desde ${activeUser.baseCity} (${mySite.tzCode}); dime qué revisamos.`,
      esSolicitudCambio: false,
      solicitudDetalle: null,
      nivelRiesgo: 'VERDE',
      dependenciaCruzada: null,
    };
  }

  // 4. Preguntas de horario, huso horario o jornada activa (propias o de cualquier compañero)
  if (/\b(horario|hora|zona horaria|huso|utc|cet|jst|cst|jornada|turno|entra|trabaja)\b/.test(norm)) {
    const subject = referencedColleague || activeUser;
    const subjectSite = getSiteIdentity(subject.baseCity);
    return {
      textoRespuesta: `${subject.name} está en la sede de ${subject.baseCity} con horario ${subjectSite.tzCode} (${subjectSite.utcLabel}). Su jornada activa es de ${subjectSite.workHours}.`,
      esSolicitudCambio: false,
      solicitudDetalle: null,
      nivelRiesgo: 'VERDE',
      dependenciaCruzada: null,
    };
  }

  // 5. Preguntas de sede, ubicación o rol (propias o de cualquier compañero)
  if (/\b(en que sede|que sede|donde esta|ubicacion|ciudad|pais|cual es el rol|que rol|a que se dedica|puesto)\b/.test(norm)) {
    const subject = referencedColleague || activeUser;
    const subjectSite = getSiteIdentity(subject.baseCity);
    return {
      textoRespuesta: `${subject.name} se desempeña como ${subject.role} en la sede de ${subject.baseCity} (${subjectSite.tzCode}, ${subjectSite.utcLabel}).`,
      esSolicitudCambio: false,
      solicitudDetalle: null,
      nivelRiesgo: 'VERDE',
      dependenciaCruzada: null,
    };
  }

  // 6. Validación cruzada: preguntan a este Gemelo por el bloqueo/estado de OTRO integrante o el impacto entre sedes
  if (
    referencedColleague &&
    /\b(atorado|bloqueo|bloqueado|afecta|impacta|impacto|pasa con|como va|en que va|estado de|reporte de|depende|esperando)\b/.test(
      norm
    )
  ) {
    const colReport =
      userReports[referencedColleague.id] || MEMBER_DEFAULT_REPORTS[referencedColleague.id] || {};
    const rawColBlocker = (colReport.blockers || 'no reporta bloqueos críticos activos').replace(/\.$/, '').trim();
    const rawMyBlocker = (
      effectiveMyReport.blockers || 'seguimos atentos a la sincronización entre sedes'
    )
      .replace(/\.$/, '')
      .trim();

    const lowerCol = `${rawColBlocker.charAt(0).toLowerCase()}${rawColBlocker.slice(1)}`;
    const formattedCol = /^[a-záéíóúñ]+(ando|iendo)\b/i.test(lowerCol)
      ? `está ${lowerCol}`
      : lowerCol;

    const lowerMy = `${rawMyBlocker.charAt(0).toLowerCase()}${rawMyBlocker.slice(1)}`;
    const alreadyNamesMyCity = normalizePlain(lowerMy).startsWith(
      `en ${normalizePlain(activeUser.baseCity)}`
    );
    const formattedMy = alreadyNamesMyCity
      ? `Por nuestra parte, ${lowerMy}`
      : /^[a-záéíóúñ]+(ando|iendo)\b/i.test(lowerMy)
      ? `Por nuestra parte en ${activeUser.baseCity}, estamos ${lowerMy}`
      : `Por nuestra parte en ${activeUser.baseCity}, ${lowerMy}`;

    const crossSummary = `${activeUser.baseCity} (${activeUser.name}) coordina dependencia con ${referencedColleague.baseCity} (${referencedColleague.name}): ${rawColBlocker}.`;

    return {
      textoRespuesta: `De acuerdo con el último reporte de ${referencedColleague.name} desde ${referencedColleague.baseCity}, ${formattedCol}. ${formattedMy}.`,
      esSolicitudCambio: false,
      solicitudDetalle: null,
      nivelRiesgo: 'VERDE',
      dependenciaCruzada: crossSummary,
    };
  }

  // 7. Bloqueos propios (y su impacto si aplica)
  if (/\b(bloqueo|bloqueos|bloqueado|impedimento|riesgo|problema|atorado|dependencia)\b/.test(norm)) {
    const blockerLine = (
      effectiveMyReport.blockers || 'Por ahora no tenemos bloqueos críticos registrados en la sede.'
    ).trim();
    const mentionsOtherSite = /\b(tokio|berlin|guadalajara)\b/i.test(blockerLine);

    return {
      textoRespuesta: `Desde ${activeUser.baseCity}, el punto de atención de ${firstName} es este: ${blockerLine}`,
      esSolicitudCambio: false,
      solicitudDetalle: null,
      nivelRiesgo: culturalHint?.riskLevel === 'rojo' ? 'ROJO' : 'VERDE',
      dependenciaCruzada: mentionsOtherSite ? `${activeUser.name} (${activeUser.baseCity}): ${blockerLine}` : null,
    };
  }

  // 8. Tareas pendientes o siguientes pasos
  if (/\b(falta|pendiente|pendientes|sigue|proximo|en curso|trabajando)\b/.test(norm)) {
    const pendingLine = (effectiveMyReport.pendings || 'Continúa con los entregables comprometidos del sprint.')
      .split('\n')[0]
      .replace(/^\d+\.\s*/, '')
      .trim();
    return {
      textoRespuesta: `En ${activeUser.baseCity}, ${firstName} tiene como prioridad inmediata: ${pendingLine}`,
      esSolicitudCambio: false,
      solicitudDetalle: null,
      nivelRiesgo: 'VERDE',
      dependenciaCruzada: null,
    };
  }

  // 9. Avances o estado actual
  if (/\b(avance|avances|como va|como van|en que vas|en que van|que lleva|que llevan|estado|reporte|hizo)\b/.test(norm)) {
    const topAdvance = (effectiveMyReport.advances || 'Los entregables del sprint avanzan en tiempo.')
      .split('\n')[0]
      .replace(/^\d+\.\s*/, '')
      .trim();
    const topBlocker = (effectiveMyReport.blockers || '').trim();
    const shortBlockerNote = topBlocker ? ` Como nota clave: ${topBlocker}` : '';
    return {
      textoRespuesta: `Por parte de ${firstName} en ${activeUser.baseCity}, ya completó: ${topAdvance}${shortBlockerNote}`,
      esSolicitudCambio: false,
      solicitudDetalle: null,
      nivelRiesgo: 'VERDE',
      dependenciaCruzada: /\b(tokio|berlin|guadalajara)\b/i.test(topBlocker)
        ? `${activeUser.name} (${activeUser.baseCity}): ${topBlocker}`
        : null,
    };
  }

  // 10. Matiz intercultural detectado (Tokio alto contexto / Berlín directo)
  if (culturalHint?.riskLevel === 'amarillo' || culturalHint?.riskLevel === 'rojo') {
    return {
      textoRespuesta: `Comprendo el punto planteado. Lo dejo asentado con contexto para revisarlo con ${activeUser.name} al iniciar su turno de ${mySite.workHours} en ${activeUser.baseCity}, respetando los acuerdos actuales del tablero.`,
      esSolicitudCambio: false,
      solicitudDetalle: null,
      nivelRiesgo: culturalHint.riskLevel.toUpperCase(),
      dependenciaCruzada: null,
    };
  }

  // 11. Respuesta contextual directa y humana para cualquier otra consulta abierta (cero texto enlatado)
  const mainAdvance = (effectiveMyReport.advances || '')
    .split('\n')[0]
    .replace(/^\d+\.\s*/, '')
    .trim();

  return {
    textoRespuesta: mainAdvance
      ? `Desde la sede de ${activeUser.baseCity} (${mySite.tzCode}), ${firstName} mantiene al día "${mainAdvance.replace(/\.$/, '')}" y le comparto tu comentario en la minuta de la sesión.`
      : `Tomado en cuenta desde ${activeUser.baseCity} (${mySite.tzCode}); se lo comparto directamente a ${firstName} al iniciar su jornada (${mySite.startHour}).`,
    esSolicitudCambio: false,
    solicitudDetalle: null,
    nivelRiesgo: 'VERDE',
    dependenciaCruzada: null,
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
    requestedText: rawText.trim(),
    originalText: rawText.trim(),
    intendedMeaning: isScope
      ? groqJson.solicitudDetalle || rawText.trim()
      : culturalAnalysis.intendedMeaning || rawText.trim(),
    estimatedImpact: isScope
      ? `Solicitud retenida por el Gemelo de ${activeUser.name} (${activeUser.baseCity}); requiere aprobación humana obligatoria.`
      : null,
    riskLevel: riskLower,
    interpretationRisk: isScope
      ? `Solicitud de cambio en llamada (${groqJson.solicitudDetalle || rawText.trim()}). Marcada en semáforo rojo pendiente de ${activeUser.name}.`
      : culturalAnalysis.interpretationRisk,
    culturalAdvice: isScope
      ? `El Gemelo de ${activeUser.name} declinó confirmar el cambio en vivo y lo registró con semáforo rojo para aprobación humana.`
      : culturalAnalysis.culturalAdvice,
    isScopeChange: isScope,
    gemeloResponse: groqJson.textoRespuesta,
    resumenMinuta: isScope
      ? `${speaker.name} (${speaker.baseCity}) solicitó: "${groqJson.solicitudDetalle || rawText.trim()}". El Gemelo de ${activeUser.name} declinó confirmarlo en vivo y lo registró en semáforo rojo.`
      : `${speaker.name} (${speaker.baseCity}) coordinó con el Gemelo de ${activeUser.name} (${activeUser.baseCity}).`,
    status: 'pending',
    createdAt: new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }),
    targetCardId: isScope ? 'card-3' : riskLower === 'rojo' ? 'card-2' : 'card-1',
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
        impactoEstimado: `Semáforo ROJO — Pendiente de aprobación humana por ${activeUser.name} (${activeUser.baseCity}).`,
      }
    : null;

  const resumenMinuta = groqJson.esSolicitudCambio
    ? `${speaker.name} (${speaker.baseCity}) solicitó "${groqJson.solicitudDetalle || rawText.trim()}"; el Gemelo de ${activeUser.name} (${activeUser.baseCity}) declinó confirmarlo y lo registró en semáforo rojo.`
    : groqJson.dependenciaCruzada
    ? `Validación cruzada (${activeUser.name} · ${activeUser.baseCity}): ${groqJson.dependenciaCruzada}`
    : `${activeUser.name} (${activeUser.baseCity}, vía Gemelo): ${groqJson.textoRespuesta}`;

  return {
    textoRespuesta: groqJson.textoRespuesta,
    esSolicitudCambio: groqJson.esSolicitudCambio,
    solicitudDetalle: groqJson.solicitudDetalle,
    nivelRiesgo: groqJson.esSolicitudCambio ? 'ROJO' : groqJson.nivelRiesgo,
    dependenciaCruzada: groqJson.dependenciaCruzada || null,
    mensajeVoz: groqJson.textoRespuesta,
    intencion,
    solicitudPendiente,
    resumenMinuta,
  };
}

/**
 * Consulta conversacional a Groq (llama-3.3-70b-versatile) con contexto compartido de todo el equipo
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

  if (apiKey) {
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

    const historyLines =
      Array.isArray(conversationHistory) && conversationHistory.length > 0
        ? conversationHistory
            .slice(-10)
            .map((turn) => `${turn.senderName || (turn.role === 'twin' ? `Gemelo de ${activeUser.name}` : speaker.name)}: "${turn.text}"`)
            .join('\n')
        : 'Inicio de la conversación en sala.';

    const userPrompt = `HISTORIAL RECIENTE EN LA SALA:
${historyLines}

INTERLOCUTOR EN VIVO: ${speaker.name} (${speaker.role || 'Integrante'}, Sede: ${speaker.baseCity})
MENSAJE ACTUAL: "${cleanText}"

Responde como el Gemelo de ${activeUser.name} (${activeUser.baseCity}) únicamente en formato JSON válido.`;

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
          dependenciaCruzada: groqJson.dependenciaCruzada,
          gemeloResponseText: groqJson.textoRespuesta,
          structuredOutput,
          analysis: enrichedAnalysis,
          generatedRequest,
          provider: 'groq',
          modelUsed: candidateModel,
        };
      } catch (err) {
        console.warn(`[SYNC 2030] Aviso al consultar Groq (${candidateModel}):`, err?.message || err);
      }
    }
  }

  // Respaldo conversacional local (sin API Key o sin red)
  const fallbackGroqJson = buildContingencyFallbackResponse({
    rawText: cleanText,
    activeUser,
    userReport,
    teamMembers,
    userReports,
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
    dependenciaCruzada: fallbackGroqJson.dependenciaCruzada,
    gemeloResponseText: fallbackGroqJson.textoRespuesta,
    structuredOutput,
    analysis: enrichedAnalysis,
    generatedRequest,
    provider: 'local',
    modelUsed: 'contingencia-offline',
  };
}

/**
 * Detecta dependencias y bloqueos cruzados entre sedes a partir de las interacciones de la llamada
 * y los reportes vigentes de los Gemelos presentes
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

  // 1. Dependencias explícitas detectadas en turnos conversacionales de la llamada
  interactions.forEach((item) => {
    if (item.dependenciaCruzada) {
      pushUnique(item.dependenciaCruzada);
    }
  });

  // 2. Cruce documentado entre los reportes vigentes de los Gemelos presentes en distintas sedes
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
 * Genera la minuta ejecutiva consolidada al finalizar una videollamada multi-gemelo,
 * reflejando acuerdos, solicitudes en semáforo rojo y bloqueos cruzados entre sedes.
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
          `${hostUser.name} (${hostUser.baseCity}) efectuó revisión multi-sede en vivo con representación simultánea de: ${twinNames}.`,
        ];

  const agreements = [];
  if (twinMembers.length > 1) {
    agreements.push(
      `Sincronización multi-sede completada con presencia simultánea de los Gemelos de ${twinNames}.`
    );
  } else {
    agreements.push(
      `Revisión de avances, pendientes y bloqueos completada con el Gemelo de ${twinNames}.`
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
      'Alcance y fechas del sprint ratificados sin compromisos no autorizados durante la llamada.'
    );
  }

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
      reason: 'Asistencia simultánea delegada a Gemelo de Sincronía (IA)',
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
      'Presentación automática de avances de Tokio mediante su Gemelo (tokens JSON de diseño v2 concluidos).',
      'Discusión sobre la compatibilidad de contratos GraphQL entre Berlín y Guadalajara.',
      'Retención formal por el Gemelo de Tokio ante una propuesta de ampliación del sprint no acordada.',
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
