import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import {
  TEAM_MEMBERS,
  SITES_CONFIG,
  ROTATING_SCHEDULE,
  IMMERSIVE_ROOMS,
  INITIAL_AGENDA_STATE,
  INITIAL_CARDS,
  PRACTICES_SEED,
  KPI_SCHEMA_VERSION,
  RETURN_KPIS,
  INITIAL_AUDIT_LOGS,
  INITIAL_MEETING_INVITATIONS
} from '../data/seedData';
import {
  MEMBER_DEFAULT_REPORTS,
  INITIAL_MEETINGS_HISTORY,
  INITIAL_SUGGESTED_REQUESTS,
  getAiConnectionStatus,
  saveCustomAiApiKey,
  clearCustomAiApiKey,
  buildCallSessionMinute
} from '../services/gemeloService';
import {
  calculateNeutralAmbassador,
  validateEntryRule,
  validateWipLimit
} from '../utils/boardRules';
import {
  normalizeSuggestedRequest,
  isUserResponsibleForRequest,
  resolveRequestResponsible,
  normalizeMeetingRecord,
  canUserAccessMeeting,
  canUserViewMinute,
  canUserViewManualSummary,
  findTeamMember
} from '../utils/accessControl';

const LOCAL_STORAGE_KEY = 'sync2030_state_v4';

/**
 * Detecta si un indicador guardado en localStorage pertenece a una versión anterior
 * (cifras previas como 15 h/semana, 48 / 100, 62% o 35%).
 */
function isLegacyKpiRecord(item) {
  if (!item || typeof item !== 'object') return true;
  if (item.schemaVersion !== KPI_SCHEMA_VERSION) return true;
  if (item.id === 'kpi-1' && (item.baselineValue === 15 || item.baseline === '15 h/semana' || item.targetValue === 6)) return true;
  if (item.id === 'kpi-2' && (item.baselineValue === 48 || item.baseline === '48 / 100')) return true;
  if (item.id === 'kpi-4' && item.targetValue === 3.6) return true;
  if (item.id === 'kpi-5' && (item.baselineValue === 62 || item.baseline === '62%')) return true;
  if (item.id === 'kpi-6' && (item.baselineValue === 35 || item.baseline === '35%' || item.targetValue === 24.5)) return true;
  return false;
}

/**
 * Migra automáticamente indicadores antiguos guardados en localStorage a las métricas oficiales vigentes,
 * conservando ediciones futuras una vez que los registros ya cuentan con KPI_SCHEMA_VERSION.
 */
function migrateReturnKpis(savedKpis) {
  if (!Array.isArray(savedKpis) || savedKpis.length === 0) {
    return RETURN_KPIS;
  }

  const hasAnyLegacyRecord =
    savedKpis.length !== RETURN_KPIS.length ||
    savedKpis.some((item) => isLegacyKpiRecord(item));

  if (hasAnyLegacyRecord) {
    return RETURN_KPIS;
  }

  return RETURN_KPIS.map((seedKpi) => {
    const existing = savedKpis.find((item) => item && item.id === seedKpi.id);
    if (!existing) return seedKpi;

    const currentVal =
      typeof existing.currentValue === 'number' && !Number.isNaN(existing.currentValue)
        ? existing.currentValue
        : seedKpi.currentValue;
    const isTargetReached =
      seedKpi.direction === 'decrease'
        ? currentVal <= seedKpi.targetValue
        : currentVal >= seedKpi.targetValue;

    return {
      ...seedKpi,
      currentValue: currentVal,
      status: isTargetReached ? 'meta-alcanzada' : 'en-camino',
      lastUpdated: existing.lastUpdated,
      history: Array.isArray(existing.history) ? existing.history : undefined,
    };
  });
}

const SyncContext = createContext(null);

export function SyncProvider({ children }) {
  // 1. Integrante Activo
  const [activeUserId, setActiveUserId] = useState(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.activeUserId) return parsed.activeUserId;
      } catch (e) {}
    }
    return 'osvaldo-meza';
  });

  // Usuario activo resuelto (con alias `nombre` para RBAC)
  const activeUser = useMemo(
    () => TEAM_MEMBERS.find((m) => m.id === activeUserId) || TEAM_MEMBERS[0],
    [activeUserId]
  );

  const currentUser = useMemo(
    () => ({
      ...activeUser,
      nombre: activeUser.name,
    }),
    [activeUser]
  );

  // 2. Vista de navegación actual
  const [currentView, setCurrentView] = useState('panel-global');

  // 2.1 Menú lateral colapsable
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (typeof parsed.isSidebarCollapsed === 'boolean') return parsed.isSidebarCollapsed;
      } catch (e) {}
    }
    return false;
  });

  const toggleSidebar = () => {
    setIsSidebarCollapsed(prev => !prev);
  };

  // 3. Horario Rotativo y Agenda 24h
  const [scheduleWeek, setScheduleWeek] = useState(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.scheduleWeek) return parsed.scheduleWeek;
      } catch (e) {}
    }
    return 'A';
  });

  const [agendaState, setAgendaState] = useState(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.agendaState) return parsed.agendaState;
      } catch (e) {}
    }
    return INITIAL_AGENDA_STATE;
  });

  // 4. Escudo Anti-Fatiga y Perspectiva Horaria
  const [simulationScenario, setSimulationScenario] = useState('real');
  
  const [antiFatigueMessages, setAntiFatigueMessages] = useState(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.antiFatigueMessages) return parsed.antiFatigueMessages;
      } catch (e) {}
    }
    return [
      {
        id: 'msg-seed-1',
        senderId: 'alan-gadiel',
        targetSite: 'guadalajara',
        recipient: 'Brayan Beltrán',
        text: 'He actualizado las especificaciones de padding en el sistema de diseño.',
        isUrgent: false,
        isDelayed: true,
        scheduledDelivery: 'Próxima mañana local (09:00 CST)',
        timestamp: new Date().toISOString(),
      }
    ];
  });

  // 5. Tarjetas del Tablero por Valor
  const [cards, setCards] = useState(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.cards) return parsed.cards;
      } catch (e) {}
    }
    return INITIAL_CARDS;
  });

  // 6. ESTADO DEL GEMELO DE SINCRONÍA (MÓDULO 2)
  // 6.1 Reportes personales por integrante
  const [userReports, setUserReports] = useState(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.userReports) return parsed.userReports;
      } catch (e) {}
    }
    return MEMBER_DEFAULT_REPORTS;
  });

  // 6.2 Historial de reuniones recientes
  const [recentMeetings, setRecentMeetings] = useState(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.recentMeetings)) return parsed.recentMeetings;
      } catch (e) {}
    }
    return INITIAL_MEETINGS_HISTORY;
  });

  // 6.3 Solicitudes y Cambios Sugeridos (Aprobación Humana con RBAC por responsable)
  const [suggestedRequests, setSuggestedRequests] = useState(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.suggestedRequests)) {
          return parsed.suggestedRequests.map((req) =>
            normalizeSuggestedRequest(req, TEAM_MEMBERS)
          );
        }
      } catch (e) {}
    }
    return INITIAL_SUGGESTED_REQUESTS.map((req) =>
      normalizeSuggestedRequest(req, TEAM_MEMBERS)
    );
  });

  // 6.4 Motor de IA vs Respaldo Manual
  const [twinAiEnabled, setTwinAiEnabled] = useState(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (typeof parsed.twinAiEnabled === 'boolean') return parsed.twinAiEnabled;
      } catch (e) {}
    }
    return true;
  });

  // 6.5 Minutas de respaldo manual
  const [manualSummaries, setManualSummaries] = useState(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.manualSummaries)) return parsed.manualSummaries;
      } catch (e) {}
    }
    return [];
  });

  // 6.6 Estado de configuración de IA (Groq + respaldo local)
  const [isAiSettingsOpen, setIsAiSettingsOpen] = useState(false);
  const [aiConfigVersion, setAiConfigVersion] = useState(0);

  const aiStatus = useMemo(() => getAiConnectionStatus(), [aiConfigVersion]);

  const updateAiApiKey = (newKey) => {
    saveCustomAiApiKey(newKey);
    setAiConfigVersion((v) => v + 1);
  };

  const removeCustomAiApiKey = () => {
    clearCustomAiApiKey();
    setAiConfigVersion((v) => v + 1);
  };

  // Anexar minuta generada por el Gemelo al historial de reuniones recientes
  const appendTwinMeetingMinute = ({ speakerId, speakerName, speakerSite, summaryText }) => {
    if (!summaryText || !summaryText.trim()) return;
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

    const speakerMember = findTeamMember(speakerId || speakerName, TEAM_MEMBERS);

    const newEntry = {
      id: `meet-twin-${Date.now()}`,
      title: `Sincronía Asíncrona con ${speakerName} (${speakerSite})`,
      date: formattedDate,
      time: `${formattedTime} (Sesión asistida)`,
      participants: [
        {
          id: speakerMember?.id || speakerId || null,
          name: speakerMember?.name || speakerName,
          site: speakerSite,
          role: speakerMember?.role || 'Participante en sesión',
        },
      ],
      coveredAbsentees: [
        {
          id: activeUser.id,
          name: activeUser.name,
          site: activeUser.baseCity,
          reason: 'Representación informativa por Gemelo de Sincronía',
        },
      ],
      keyPoints: [summaryText.trim()],
      agreements: [
        summaryText.trim(),
        'Cumplimiento de política de Solo Lectura: ningún cambio se confirma sin validación del responsable.',
      ],
      verifiedByHuman: `${activeUser.name} (Pendiente de ratificación)`,
    };

    setRecentMeetings((prev) => [newEntry, ...prev]);
  };

  // 7. Bandeja de Convocatorias a Reuniones (normalizada con convocadoPor y participantes)
  const [meetings, setMeetings] = useState(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.meetings)) {
          return parsed.meetings.map((m) => normalizeMeetingRecord(m, TEAM_MEMBERS));
        }
      } catch (e) {}
    }
    return INITIAL_MEETING_INVITATIONS.map((m) => normalizeMeetingRecord(m, TEAM_MEMBERS));
  });

  const [isMeetingsDrawerOpen, setIsMeetingsDrawerOpen] = useState(false);

  // 7.1 Sala de Videollamada Interactiva y Última Minuta Generada al Colgar
  const [activeCallMeeting, setActiveCallMeeting] = useState(null);
  const [latestCallMinute, setLatestCallMinute] = useState(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.latestCallMinute) return parsed.latestCallMinute;
      } catch (e) {}
    }
    return null;
  });

  // Privacidad estricta: solo puede abrir sala quien es organizador, participante invitado o delegó Gemelo
  const openCallRoom = (meetingPayload) => {
    if (!meetingPayload) return false;
    const normalizedPayload = normalizeMeetingRecord(meetingPayload, TEAM_MEMBERS);
    if (!canUserAccessMeeting(normalizedPayload, currentUser, TEAM_MEMBERS)) {
      return false;
    }
    setIsMeetingsDrawerOpen(false);
    setActiveCallMeeting(normalizedPayload);
    return true;
  };

  const closeCallRoom = () => {
    setActiveCallMeeting(null);
  };

  const dismissLatestCallMinute = () => {
    setLatestCallMinute(null);
  };

  // Si se cambia de usuario activo mientras hay una sala abierta sin autorización, cerrar acceso de inmediato
  useEffect(() => {
    if (activeCallMeeting && !canUserAccessMeeting(activeCallMeeting, currentUser, TEAM_MEMBERS)) {
      setActiveCallMeeting(null);
    }
  }, [activeCallMeeting, currentUser]);

  // Selectores filtrados por privacidad estricta para el usuario activo en sesión
  const visibleMeetings = useMemo(
    () => meetings.filter((m) => canUserAccessMeeting(m, currentUser, TEAM_MEMBERS)),
    [meetings, currentUser]
  );

  const visibleRecentMeetings = useMemo(
    () => recentMeetings.filter((minute) => canUserViewMinute(minute, currentUser)),
    [recentMeetings, currentUser]
  );

  const visibleLatestCallMinute = useMemo(
    () => (canUserViewMinute(latestCallMinute, currentUser) ? latestCallMinute : null),
    [latestCallMinute, currentUser]
  );

  const visibleManualSummaries = useMemo(
    () => manualSummaries.filter((summary) => canUserViewManualSummary(summary, currentUser)),
    [manualSummaries, currentUser]
  );

  // 8. MÓDULO 4: MEDICIÓN DE APLICACIÓN E IMPACTO
  // 8.1 Las 8 prácticas ponderadas
  const [practices, setPractices] = useState(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.practices) && parsed.practices.length > 0) return parsed.practices;
      } catch (e) {}
    }
    return PRACTICES_SEED;
  });

  // 8.2 Los 7 indicadores de impacto/retorno (con migración automática desde cifras previas en localStorage)
  const [kpis, setKpis] = useState(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.kpis) && parsed.kpis.length > 0) {
          return migrateReturnKpis(parsed.kpis);
        }
      } catch (e) {}
    }
    return RETURN_KPIS;
  });

  // 8.3 Bitácora de verificaciones semanales de auditoría (QA / Iván Ortega)
  const [auditLogs, setAuditLogs] = useState(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.auditLogs) && parsed.auditLogs.length > 0) return parsed.auditLogs;
      } catch (e) {}
    }
    return INITIAL_AUDIT_LOGS;
  });

  // Cálculo en tiempo real de la Fórmula Oficial de % de Aplicación
  // % Aplicación = Σ (peso_i × cumplimiento_i) ÷ 100
  const adoptionScore = useMemo(() => {
    if (!practices || practices.length === 0) return 0;
    const totalWeighted = practices.reduce((acc, curr) => {
      const weight = Number(curr.weight) || 0;
      const percent = Number(curr.currentPercent) || 0;
      return acc + (weight * percent);
    }, 0);
    return Math.round((totalWeighted / 100) * 10) / 10; // 1 decimal de precisión
  }, [practices]);

  // Semáforo oficial de adopción:
  // - Consolidado (Verde): 85% o más
  // - En adopción (Amarillo): 70% a 84.9%
  // - En riesgo (Rojo): menos de 70%
  const adoptionStatus = useMemo(() => {
    if (adoptionScore >= 85) {
      return {
        level: 'consolidado',
        color: 'verde',
        label: 'Consolidado',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        textClass: 'text-emerald-700',
        accentBg: 'bg-emerald-500',
        lightBg: 'bg-emerald-50',
        borderClass: 'border-emerald-300',
        description: 'La adopción de prácticas supera el umbral objetivo de la Semana 12 (≥ 85%). Operación asíncrona estabilizada.'
      };
    }
    if (adoptionScore >= 70) {
      return {
        level: 'en-adopcion',
        color: 'amarillo',
        label: 'En adopción',
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
        textClass: 'text-amber-700',
        accentBg: 'bg-amber-500',
        lightBg: 'bg-amber-50',
        borderClass: 'border-amber-300',
        description: 'El equipo se encuentra dentro de la franja esperada entre Semanas 4 y 12 (70% - 84.9%). Se requiere mantener la cadencia.'
      };
    }
    return {
      level: 'en-riesgo',
      color: 'rojo',
      label: 'En riesgo',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      textClass: 'text-rose-700',
      accentBg: 'bg-rose-500',
      lightBg: 'bg-rose-50',
      borderClass: 'border-rose-300',
      description: 'El índice se encuentra por debajo del 70%. Se recomienda auditoría de procesos y alineación con los embajadores de sede.'
    };
  }, [adoptionScore]);

  // Actualizar cumplimiento de una práctica ponderada
  const updatePracticePercent = (practiceId, newPercent) => {
    const clamped = Math.max(0, Math.min(100, Math.round(Number(newPercent) || 0)));
    setPractices(prev =>
      prev.map(p => (p.id === practiceId ? { ...p, currentPercent: clamped } : p))
    );
  };

  // Actualizar un indicador de impacto / retorno
  const updateKpiValue = (kpiId, newValue, note = '') => {
    const numVal = Number(newValue);
    if (isNaN(numVal)) return { success: false, message: 'Valor no numérico' };

    setKpis(prev =>
      prev.map(kpi => {
        if (kpi.id === kpiId) {
          // Evaluar si alcanza la meta proyectada
          let isTargetReached = false;
          if (kpi.direction === 'decrease') {
            isTargetReached = numVal <= kpi.targetValue;
          } else {
            isTargetReached = numVal >= kpi.targetValue;
          }

          const newStatus = isTargetReached ? 'meta-alcanzada' : 'en-camino';
          const updateRecord = {
            previousValue: kpi.currentValue,
            newValue: numVal,
            updatedAt: new Date().toISOString(),
            updatedBy: `${activeUser.name} (${activeUser.baseCity})`,
            note: note || 'Ajuste de medición operativa de sprint',
          };

          return {
            ...kpi,
            currentValue: numVal,
            status: newStatus,
            lastUpdated: updateRecord,
            history: [...(kpi.history || []), updateRecord],
          };
        }
        return kpi;
      })
    );
    return { success: true };
  };

  // Registrar nueva auditoría semanal por muestreo (Iván Ortega / QA)
  const addAuditLog = ({ practiceId, auditedPercent, observations, week = 'Semana 12' }) => {
    const practice = practices.find(p => p.id === practiceId);
    if (!practice) return { success: false, message: 'Práctica no encontrada' };

    const reported = practice.currentPercent;
    const audited = Math.max(0, Math.min(100, Math.round(Number(auditedPercent) || 0)));
    const discrepancy = Math.abs(reported - audited);
    const hasAlert = discrepancy > 10;

    const newLog = {
      id: `audit-${Date.now()}`,
      week,
      practiceId,
      practiceName: practice.name,
      reportedPercent: reported,
      auditedPercent: audited,
      discrepancy,
      status: hasAlert ? 'alerta' : 'conformidad',
      auditor: `${activeUser.name} (${activeUser.role} / ${activeUser.baseCity})`,
      date: new Date().toISOString().split('T')[0],
      observations: observations || (hasAlert ? 'Discrepancia superior al 10% detectada en el muestreo. Se activa seguimiento preventivo.' : 'Muestreo conforme dentro del margen de tolerancia.'),
    };

    setAuditLogs(prev => [newLog, ...prev]);
    return { success: true, log: newLog, hasAlert };
  };

  // Persistencia en localStorage
  useEffect(() => {
    const stateToSave = {
      activeUserId,
      isSidebarCollapsed,
      scheduleWeek,
      agendaState,
      antiFatigueMessages,
      cards,
      userReports,
      recentMeetings,
      suggestedRequests,
      twinAiEnabled,
      manualSummaries,
      meetings,
      latestCallMinute,
      practices,
      kpis,
      auditLogs,
    };
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(stateToSave));
    } catch (e) {
      console.error('Error al guardar estado de SYNC 2030 en localStorage', e);
    }
  }, [
    activeUserId,
    isSidebarCollapsed,
    scheduleWeek,
    agendaState,
    antiFatigueMessages,
    cards,
    userReports,
    recentMeetings,
    suggestedRequests,
    twinAiEnabled,
    manualSummaries,
    meetings,
    latestCallMinute,
    practices,
    kpis,
    auditLogs,
  ]);

  // Métodos de gestión de datos
  const resetSystemData = () => {
    localStorage.removeItem(LOCAL_STORAGE_KEY);
    setActiveUserId('osvaldo-meza');
    setScheduleWeek('A');
    setAgendaState(INITIAL_AGENDA_STATE);
    setSimulationScenario('real');
    setAntiFatigueMessages([
      {
        id: 'msg-seed-1',
        senderId: 'alan-gadiel',
        targetSite: 'guadalajara',
        recipient: 'Brayan Beltrán',
        text: 'He actualizado las especificaciones de padding en el sistema de diseño.',
        isUrgent: false,
        isDelayed: true,
        scheduledDelivery: 'Próxima mañana local (09:00 CST)',
        timestamp: new Date().toISOString(),
      }
    ]);
    setCards(INITIAL_CARDS);
    setUserReports(MEMBER_DEFAULT_REPORTS);
    setRecentMeetings(INITIAL_MEETINGS_HISTORY);
    setSuggestedRequests(
      INITIAL_SUGGESTED_REQUESTS.map((req) => normalizeSuggestedRequest(req, TEAM_MEMBERS))
    );
    setTwinAiEnabled(true);
    setManualSummaries([]);
    setMeetings(
      INITIAL_MEETING_INVITATIONS.map((m) => normalizeMeetingRecord(m, TEAM_MEMBERS))
    );
    setActiveCallMeeting(null);
    setLatestCallMinute(null);
    setPractices(PRACTICES_SEED);
    setKpis(RETURN_KPIS);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    setCurrentView('panel-global');
  };

  // Envío en Escudo Anti-Fatiga
  const sendAntiFatigueMessage = ({ targetSite, recipient, text, isUrgent, isDelayed, scheduledDelivery }) => {
    const newMessage = {
      id: `msg-${Date.now()}`,
      senderId: activeUserId,
      targetSite,
      recipient,
      text,
      isUrgent,
      isDelayed,
      scheduledDelivery,
      timestamp: new Date().toISOString(),
    };
    setAntiFatigueMessages(prev => [newMessage, ...prev]);
  };

  // Alternar publicación de agenda de 24 horas antes
  const toggleAgenda24h = () => {
    setAgendaState(prev => ({
      ...prev,
      published24hBefore: !prev.published24hBefore,
      publishedAt: !prev.published24hBefore ? new Date().toISOString() : null,
    }));
  };

  // Actualizar reporte individual de un integrante para el Gemelo
  const saveUserReport = (userId, reportData) => {
    setUserReports(prev => ({
      ...prev,
      [userId]: {
        ...reportData,
        lastUpdated: `Hoy a las ${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`,
      },
    }));
  };

  // Limpiar y restaurar historial de reuniones (afecta únicamente las minutas visibles del usuario en sesión)
  const clearRecentMeetings = () => {
    setRecentMeetings((prev) => prev.filter((minute) => !canUserViewMinute(minute, currentUser)));
  };

  const restoreRecentMeetings = () => {
    setRecentMeetings((prev) => {
      const existingIds = new Set(prev.map((m) => m.id));
      const missingSeeds = INITIAL_MEETINGS_HISTORY.filter((m) => !existingIds.has(m.id));
      return [...prev, ...missingSeeds];
    });
  };

  // Agregar nueva solicitud sugerida a la bandeja (normalizada con responsable auténtico)
  const addSuggestedRequest = (req) => {
    const normalized = normalizeSuggestedRequest(req, TEAM_MEMBERS);
    setSuggestedRequests((prev) => [normalized, ...prev]);
  };

  // Candado de Aprobación Humana (RBAC estricto): Solo el responsable auténtico puede Confirmar / Aprobar
  const approveSuggestedRequest = (requestId, customNote = null) => {
    const targetReq = suggestedRequests.find((r) => r.id === requestId);
    if (!targetReq) return { success: false, reason: 'NOT_FOUND' };
    if (!isUserResponsibleForRequest(targetReq, currentUser, TEAM_MEMBERS)) {
      return { success: false, reason: 'UNAUTHORIZED' };
    }

    setSuggestedRequests((prev) =>
      prev.map((r) => {
        if (r.id === requestId) {
          return {
            ...r,
            status: 'approved',
            approvedBy: `${activeUser.name} (${activeUser.baseCity})`,
            approvedAt: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
            humanNote: customNote,
          };
        }
        return r;
      })
    );

    // Sincronizar en el Tablero por Valor si hay tarjeta vinculada
    if (targetReq.targetCardId) {
      setCards((prevCards) =>
        prevCards.map((c) => {
          if (c.id === targetReq.targetCardId) {
            const isRed = targetReq.riskLevel === 'rojo';
            const neutralAmb = isRed ? calculateNeutralAmbassador(c.sites) : c.neutralAmbassador;
            return {
              ...c,
              culturalTrafficLight: targetReq.riskLevel || c.culturalTrafficLight,
              acceptanceCriteria: c.acceptanceCriteria || `Aprobado en sesión: ${targetReq.intendedMeaning}`,
              lastHumanSync: `${activeUser.name} a las ${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`,
              redCountdownExpiresAt: isRed ? (c.redCountdownExpiresAt || new Date(Date.now() + 24 * 3600 * 1000).toISOString()) : c.redCountdownExpiresAt,
              neutralAmbassador: neutralAmb,
              redAlertTriggeredAt: isRed ? (c.redAlertTriggeredAt || new Date().toISOString()) : c.redAlertTriggeredAt,
            };
          }
          return c;
        })
      );
    }

    return { success: true };
  };

  // MÓDULO 3: GOBERNANZA Y GESTIÓN DEL TABLERO POR VALOR
  // 1. Mover tarjeta entre columnas con validación estricta de gobernanza
  const moveCard = (cardId, targetColumn) => {
    const card = cards.find(c => c.id === cardId);
    if (!card) return { success: false, reason: 'NOT_FOUND', message: 'Tarjeta no encontrada.' };

    if (card.column === targetColumn) {
      return { success: true };
    }

    // Regla estricta de entrada a "En curso"
    if (targetColumn === 'en-curso') {
      const entryValidation = validateEntryRule(card);
      if (!entryValidation.isValid) {
        return {
          success: false,
          reason: 'ENTRY_RULE',
          missing: entryValidation.missing,
          message: entryValidation.message,
          card,
        };
      }

      // Límite WIP: Máximo 2 tarjetas en curso por integrante
      const wipValidation = validateWipLimit(cards, card.ownerId, card.id);
      if (!wipValidation.allowed) {
        return {
          success: false,
          reason: 'WIP_LIMIT',
          ownerId: card.ownerId,
          message: wipValidation.message,
          card,
        };
      }
    }

    setCards(prev =>
      prev.map(c => (c.id === cardId ? { ...c, column: targetColumn } : c))
    );

    return { success: true };
  };

  // 2. Actualizar tarjeta con validaciones y cálculo del semáforo
  const updateCard = (cardId, updatedFields) => {
    const card = cards.find(c => c.id === cardId);
    if (!card) return { success: false, reason: 'NOT_FOUND', message: 'Tarjeta no encontrada.' };

    const candidate = { ...card, ...updatedFields };

    // Si la tarjeta está o pasa a "En curso", validar reglas de gobernanza
    if (candidate.column === 'en-curso') {
      const entryValidation = validateEntryRule(candidate);
      if (!entryValidation.isValid) {
        return {
          success: false,
          reason: 'ENTRY_RULE',
          missing: entryValidation.missing,
          message: entryValidation.message,
          card: candidate,
        };
      }

      const wipValidation = validateWipLimit(cards, candidate.ownerId, cardId);
      if (!wipValidation.allowed) {
        return {
          success: false,
          reason: 'WIP_LIMIT',
          ownerId: candidate.ownerId,
          message: wipValidation.message,
          card: candidate,
        };
      }
    }

    // Si cambia a "rojo" y no tenía cuenta regresiva activa
    if (candidate.culturalTrafficLight === 'rojo') {
      candidate.neutralAmbassador = calculateNeutralAmbassador(candidate.sites || card.sites);
      if (!candidate.redCountdownExpiresAt) {
        candidate.redCountdownExpiresAt = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
        candidate.redAlertTriggeredAt = new Date().toISOString();
      }
    } else if (card.culturalTrafficLight === 'rojo' && candidate.culturalTrafficLight !== 'rojo') {
      // Si baja de rojo a amarillo o verde
      candidate.redCountdownExpiresAt = null;
    }

    setCards(prev => prev.map(c => (c.id === cardId ? candidate : c)));
    return { success: true, card: candidate };
  };

  // 3. Crear nueva tarjeta con validaciones iniciales
  const createCard = (cardData) => {
    const newId = `card-${Date.now()}`;
    const sites = Array.isArray(cardData.sites) && cardData.sites.length > 0 ? cardData.sites : ['Guadalajara'];
    const trafficLight = cardData.culturalTrafficLight || 'verde';

    const candidate = {
      id: newId,
      title: cardData.title || 'Iniciativa sin título',
      column: cardData.column || 'por-hacer',
      ownerId: cardData.ownerId || '',
      acceptanceCriteria: cardData.acceptanceCriteria || '',
      okr: cardData.okr || 'Impacto operativo verificado',
      sites,
      culturalTrafficLight: trafficLight,
      createdAt: new Date().toISOString(),
      redCountdownExpiresAt: null,
      neutralAmbassador: null,
      frictionReason: cardData.frictionReason || '',
    };

    // Si se crea directamente en rojo
    if (candidate.culturalTrafficLight === 'rojo') {
      candidate.neutralAmbassador = calculateNeutralAmbassador(candidate.sites);
      candidate.redCountdownExpiresAt = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
      candidate.redAlertTriggeredAt = new Date().toISOString();
    }

    // Si se crea directamente en "En curso"
    if (candidate.column === 'en-curso') {
      const entryValidation = validateEntryRule(candidate);
      if (!entryValidation.isValid) {
        return {
          success: false,
          reason: 'ENTRY_RULE',
          missing: entryValidation.missing,
          message: entryValidation.message,
          card: candidate,
        };
      }

      const wipValidation = validateWipLimit(cards, candidate.ownerId, null);
      if (!wipValidation.allowed) {
        return {
          success: false,
          reason: 'WIP_LIMIT',
          ownerId: candidate.ownerId,
          message: wipValidation.message,
          card: candidate,
        };
      }
    }

    setCards(prev => [candidate, ...prev]);
    return { success: true, card: candidate };
  };

  // 4. Registrar intervención del embajador neutral para resolver una alerta roja
  const resolveRedCard = (cardId, newTrafficLight = 'amarillo', resolutionNote = '') => {
    const card = cards.find(c => c.id === cardId);
    if (!card) return { success: false, message: 'Tarjeta no encontrada.' };

    const resolutionEntry = {
      resolvedAt: new Date().toISOString(),
      resolvedTime: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
      resolvedBy: card.neutralAmbassador || `${activeUser.name} (${activeUser.baseCity})`,
      previousLight: 'rojo',
      newLight: newTrafficLight,
      note: resolutionNote || 'Intervención de mediación cultural completada satisfactoriamente.',
    };

    setCards(prev =>
      prev.map(c => {
        if (c.id === cardId) {
          return {
            ...c,
            culturalTrafficLight: newTrafficLight,
            redCountdownExpiresAt: null,
            lastResolution: resolutionEntry,
            resolutionHistory: [...(c.resolutionHistory || []), resolutionEntry],
          };
        }
        return c;
      })
    );

    return { success: true };
  };

  // Candado de Aprobación Humana (RBAC estricto): Solo el responsable auténtico puede Rechazar
  const rejectSuggestedRequest = (requestId, reason = '') => {
    const targetReq = suggestedRequests.find((r) => r.id === requestId);
    if (!targetReq) return { success: false, reason: 'NOT_FOUND' };
    if (!isUserResponsibleForRequest(targetReq, currentUser, TEAM_MEMBERS)) {
      return { success: false, reason: 'UNAUTHORIZED' };
    }

    setSuggestedRequests((prev) =>
      prev.map((r) => {
        if (r.id === requestId) {
          return {
            ...r,
            status: 'rejected',
            rejectedBy: `${activeUser.name} (${activeUser.baseCity})`,
            rejectedAt: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
            rejectionReason: reason || 'Desestimado por directrices de alcance del sprint.',
          };
        }
        return r;
      })
    );
    return { success: true };
  };

  // Candado de Aprobación Humana (RBAC estricto): Solo el responsable auténtico puede Posponer
  const postponeSuggestedRequest = (requestId) => {
    const targetReq = suggestedRequests.find((r) => r.id === requestId);
    if (!targetReq) return { success: false, reason: 'NOT_FOUND' };
    if (!isUserResponsibleForRequest(targetReq, currentUser, TEAM_MEMBERS)) {
      return { success: false, reason: 'UNAUTHORIZED' };
    }

    setSuggestedRequests((prev) =>
      prev.map((r) => {
        if (r.id === requestId) {
          return {
            ...r,
            status: 'postponed',
            postponedBy: `${activeUser.name} (${activeUser.baseCity})`,
            postponedAt: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
          };
        }
        return r;
      })
    );
    return { success: true };
  };

  // Alternar motor de IA del Gemelo
  const toggleTwinAi = () => {
    setTwinAiEnabled(prev => !prev);
  };

  // Registrar resumen manual rotativo
  const addManualSummary = ({ keyPoints, decisions, nextActions }) => {
    const newSummary = {
      id: `manual-${Date.now()}`,
      authorId: activeUser.id,
      authorName: activeUser.name,
      authorCity: activeUser.baseCity,
      participants: [{ id: activeUser.id, name: activeUser.name, site: activeUser.baseCity }],
      timestamp: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
      date: new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }),
      keyPoints,
      decisions,
      nextActions,
      verifiedByHuman: true,
    };
    setManualSummaries(prev => [newSummary, ...prev]);
  };

  // 7. Gestión de Reuniones e Invitaciones (Bandeja / Drawer con privacidad estricta)
  const updateMeetingAttendance = (meetingId, memberId, newStatus) => {
    if (memberId !== activeUserId) return;
    setMeetings((prev) =>
      prev.map((m) => {
        if (m.id === meetingId && canUserAccessMeeting(m, currentUser, TEAM_MEMBERS)) {
          return {
            ...m,
            attendees: {
              ...m.attendees,
              [memberId]: newStatus,
            },
          };
        }
        return m;
      })
    );
  };

  const createMeeting = ({
    title,
    site = activeUser.baseCity,
    utcTime = '13:00 UTC',
    localTimes = null,
    hasAgenda24h = true,
    agendaTopics = [],
    participantIds = [],
  }) => {
    // Generar horas aproximadas por sede si no se proporcionan
    const defaultLocalTimes = localTimes || {
      guadalajara: '07:00 CST',
      berlin: '14:00 CET',
      tokio: '22:00 JST',
    };

    const explicitIds = Array.from(
      new Set([activeUserId, ...(Array.isArray(participantIds) ? participantIds : [])])
    );

    const invitedMembers = TEAM_MEMBERS.filter((member) => explicitIds.includes(member.id));
    const initialAttendees = {};
    invitedMembers.forEach((member) => {
      initialAttendees[member.id] = member.id === activeUserId ? 'attending' : 'pending';
    });

    const newMeeting = normalizeMeetingRecord(
      {
        id: `meet-inv-${Date.now()}`,
        title: title || 'Alineación Asíncrona Extraordinaria',
        organizerId: activeUserId,
        organizerName: activeUser.name,
        convocadoPor: activeUser.name,
        site,
        utcTime,
        localTimes: defaultLocalTimes,
        hasAgenda24h,
        agendaTopics:
          agendaTopics.length > 0
            ? agendaTopics
            : ['Puntos de sincronía operativa sin sobreasignación'],
        participantes: invitedMembers.map((m) => m.name),
        participanteIds: invitedMembers.map((m) => m.id),
        attendees: initialAttendees,
        createdAt: 'Hace un momento',
      },
      TEAM_MEMBERS
    );

    setMeetings((prev) => [newMeeting, ...prev]);
    return newMeeting;
  };

  // Finalizar videollamada interactiva: guarda minuta automática con dependencias cruzadas y peticiones en semáforo rojo
  const finalizeLiveCallSession = ({
    meetingTitle,
    twinMembers = [],
    interactions = [],
    capturedRequests = [],
    durationSeconds = 0,
  }) => {
    const generatedMinute = buildCallSessionMinute({
      meetingTitle,
      hostUser: activeUser,
      twinMembers,
      interactions,
      capturedRequests,
      userReports,
      durationSeconds,
    });

    setRecentMeetings((prev) => [generatedMinute, ...prev]);
    setLatestCallMinute(generatedMinute);

    if (Array.isArray(capturedRequests) && capturedRequests.length > 0) {
      setSuggestedRequests((prev) => {
        const existingIds = new Set(prev.map((r) => r.id));
        const newOnes = capturedRequests
          .filter((r) => !existingIds.has(r.id))
          .map((r) => normalizeSuggestedRequest(r, TEAM_MEMBERS));
        return [...newOnes, ...prev];
      });
    }

    setActiveCallMeeting(null);
    return generatedMinute;
  };

  return (
    <SyncContext.Provider
      value={{
        activeUser,
        currentUser,
        activeUserId,
        setActiveUserId,
        isSidebarCollapsed,
        setIsSidebarCollapsed,
        toggleSidebar,
        currentView,
        setCurrentView,
        scheduleWeek,
        setScheduleWeek,
        agendaState,
        setAgendaState,
        toggleAgenda24h,
        simulationScenario,
        setSimulationScenario,
        antiFatigueMessages,
        sendAntiFatigueMessage,
        cards,
        setCards,
        moveCard,
        updateCard,
        createCard,
        resolveRedCard,
        resetSystemData,

        // Módulo 2: Gemelo de Sincronía
        userReports,
        saveUserReport,
        recentMeetings,
        visibleRecentMeetings,
        clearRecentMeetings,
        restoreRecentMeetings,
        suggestedRequests,
        addSuggestedRequest,
        approveSuggestedRequest,
        rejectSuggestedRequest,
        postponeSuggestedRequest,
        isUserResponsibleForRequest,
        resolveRequestResponsible,
        twinAiEnabled,
        toggleTwinAi,
        manualSummaries,
        visibleManualSummaries,
        addManualSummary,
        aiStatus,
        isAiSettingsOpen,
        setIsAiSettingsOpen,
        updateAiApiKey,
        removeCustomAiApiKey,
        appendTwinMeetingMinute,

        // Bandeja de Convocatorias a Reuniones y Sala de Videollamada
        meetings,
        visibleMeetings,
        setMeetings,
        canUserAccessMeeting,
        canUserViewMinute,
        isMeetingsDrawerOpen,
        setIsMeetingsDrawerOpen,
        updateMeetingAttendance,
        createMeeting,
        activeCallMeeting,
        openCallRoom,
        closeCallRoom,
        latestCallMinute,
        visibleLatestCallMinute,
        dismissLatestCallMinute,
        finalizeLiveCallSession,

        // Módulo 4: Medición de Aplicación e Impacto
        practices,
        updatePracticePercent,
        adoptionScore,
        adoptionStatus,
        kpis,
        updateKpiValue,
        auditLogs,
        addAuditLog,

        // Catálogos globales
        teamMembers: TEAM_MEMBERS,
        sitesConfig: SITES_CONFIG,
        rotatingSchedule: ROTATING_SCHEDULE,
        immersiveRooms: IMMERSIVE_ROOMS,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
}

export function useSync() {
  const context = useContext(SyncContext);
  if (!context) {
    throw new Error('useSync debe utilizarse dentro de un SyncProvider');
  }
  return context;
}
