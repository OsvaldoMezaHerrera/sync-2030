/**
 * Control de Acceso Basado en Responsable (RBAC) y Privacidad de Sesiones (SYNC 2030)
 * Reglas puras para restringir aprobaciones humanas al responsable auténtico y filtrar
 * convocatorias, videollamadas y minutas exclusivamente a sus participantes autorizados.
 */

import { TEAM_MEMBERS } from '../data/seedData.js';

/**
 * Normaliza cadenas para comparación tolerante a mayúsculas, acentos y espacios
 */
export function normalizeIdentity(value = '') {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Verifica si un identificador o nombre corresponde al usuario dado
 */
export function matchesUserIdentity(user, candidate) {
  if (!user || !candidate) return false;

  const userIdNorm = normalizeIdentity(user.id);
  const userNameNorm = normalizeIdentity(user.nombre || user.name);

  if (typeof candidate === 'string') {
    const candNorm = normalizeIdentity(candidate);
    if (!candNorm) return false;
    return candNorm === userIdNorm || candNorm === userNameNorm;
  }

  if (typeof candidate === 'object') {
    const candId = normalizeIdentity(candidate.id || candidate.memberId || candidate.userId);
    const candName = normalizeIdentity(candidate.nombre || candidate.name);
    if (candId && candId === userIdNorm) return true;
    if (candName && candName === userNameNorm) return true;
  }

  return false;
}

/**
 * Busca un integrante oficial del catálogo por ID o nombre completo
 */
export function findTeamMember(identifier, teamMembers = TEAM_MEMBERS) {
  if (!identifier) return null;
  const norm = normalizeIdentity(identifier);
  if (!norm) return null;

  return (
    teamMembers.find(
      (m) => normalizeIdentity(m.id) === norm || normalizeIdentity(m.name) === norm
    ) || null
  );
}

/**
 * Resuelve el responsable auténtico asignado a una solicitud de aprobación humana.
 * Soporta campos explícitos (destinatario, responsable, representedName) y migración limpia
 * de solicitudes previas almacenadas en localStorage.
 */
export function resolveRequestResponsible(request, teamMembers = TEAM_MEMBERS) {
  if (!request) {
    return { id: 'osvaldo-meza', name: 'Osvaldo Meza' };
  }

  const candidateIdentifiers = [
    request.responsableId,
    request.destinatarioId,
    request.representedId,
    request.responsable,
    request.destinatario,
    request.representedName,
  ].filter(Boolean);

  for (const candidate of candidateIdentifiers) {
    const matched = findTeamMember(candidate, teamMembers);
    if (matched) {
      return { id: matched.id, name: matched.name };
    }
  }

  // Respaldo determinista para solicitudes semilla previas sin campo responsable en localStorage
  if (request.id === 'req-seed-scope') {
    return { id: 'jorge-moranchel', name: 'Jorge Moranchel' };
  }
  if (request.id === 'req-seed-berlin') {
    return { id: 'brayan-beltran', name: 'Brayan Beltrán' };
  }
  if (request.id === 'req-seed-tokio') {
    return { id: 'osvaldo-meza', name: 'Osvaldo Meza' };
  }

  // Si trae un nombre libre en responsable o destinatario aunque no esté en catálogo
  const rawFallbackName =
    request.responsable || request.destinatario || request.representedName || 'Osvaldo Meza';
  const matchedFallback = findTeamMember(rawFallbackName, teamMembers);

  return {
    id: matchedFallback ? matchedFallback.id : normalizeIdentity(rawFallbackName).replace(/\s+/g, '-'),
    name: matchedFallback ? matchedFallback.name : String(rawFallbackName).trim(),
  };
}

/**
 * Normaliza un objeto de solicitud asegurando que siempre tenga responsable y destinatario explícitos
 */
export function normalizeSuggestedRequest(request, teamMembers = TEAM_MEMBERS) {
  if (!request) return request;
  const resolved = resolveRequestResponsible(request, teamMembers);

  return {
    ...request,
    responsableId: resolved.id,
    responsable: resolved.name,
    destinatarioId: resolved.id,
    destinatario: resolved.name,
    representedId: request.representedId || resolved.id,
    representedName: request.representedName || resolved.name,
  };
}

/**
 * Determina si el usuario activo en sesión es el responsable auténtico de resolver la solicitud
 */
export function isUserResponsibleForRequest(request, currentUser, teamMembers = TEAM_MEMBERS) {
  if (!request || !currentUser) return false;
  const responsible = resolveRequestResponsible(request, teamMembers);
  return (
    matchesUserIdentity(currentUser, responsible.id) ||
    matchesUserIdentity(currentUser, responsible.name)
  );
}

/**
 * Normaliza un objeto de reunión garantizando los campos `convocadoPor` y `participantes`
 * tanto para datos semilla y nuevas reuniones como para estados existentes en localStorage.
 */
export function normalizeMeetingRecord(meeting, teamMembers = TEAM_MEMBERS) {
  if (!meeting) return meeting;

  const organizerMember =
    findTeamMember(meeting.convocadoPor, teamMembers) ||
    findTeamMember(meeting.organizerId, teamMembers) ||
    findTeamMember(meeting.organizerName, teamMembers);

  const convocadoPor =
    meeting.convocadoPor ||
    organizerMember?.name ||
    meeting.organizerName ||
    'Osvaldo Meza';

  const organizerId =
    meeting.organizerId ||
    organizerMember?.id ||
    normalizeIdentity(convocadoPor).replace(/\s+/g, '-');

  // Construir lista explícita de convocados a partir de `participantes`, `participanteIds` o `attendees`
  const rawParticipants = Array.isArray(meeting.participantes)
    ? meeting.participantes
    : Array.isArray(meeting.participanteIds)
    ? meeting.participanteIds
    : meeting.attendees && typeof meeting.attendees === 'object'
    ? Object.keys(meeting.attendees)
    : [];

  const resolvedNames = [];
  const resolvedIds = [];
  const seenNorm = new Set();

  const registerParticipant = (entry) => {
    if (!entry) return;
    const member = findTeamMember(entry, teamMembers);
    const finalName = member ? member.name : String(entry).trim();
    const finalId = member ? member.id : normalizeIdentity(finalName).replace(/\s+/g, '-');
    const key = normalizeIdentity(finalId || finalName);
    if (!key || seenNorm.has(key)) return;
    seenNorm.add(key);
    resolvedNames.push(finalName);
    resolvedIds.push(finalId);
  };

  // El organizador siempre forma parte de la sesión que convoca
  registerParticipant(organizerId || convocadoPor);
  rawParticipants.forEach(registerParticipant);

  // Incluir también cualquier integrante cuyo Gemelo ya esté delegado en attendees
  if (meeting.attendees && typeof meeting.attendees === 'object') {
    Object.entries(meeting.attendees).forEach(([memberKey, status]) => {
      if (status === 'delegated_twin' || status === 'attending') {
        registerParticipant(memberKey);
      }
    });
  }

  // Asegurar que `attendees` contenga únicamente a los convocados autorizados
  const normalizedAttendees = {};
  resolvedIds.forEach((memberId) => {
    const existingStatus = meeting.attendees?.[memberId];
    normalizedAttendees[memberId] =
      existingStatus || (memberId === organizerId ? 'attending' : 'pending');
  });

  return {
    ...meeting,
    organizerId,
    organizerName: convocadoPor,
    convocadoPor,
    participantes: resolvedNames,
    participanteIds: resolvedIds,
    attendees: normalizedAttendees,
  };
}

/**
 * Privacidad estricta de reuniones, convocatorias y acceso a videollamada:
 * Solo retorna true si el usuario activo es el organizador (`convocadoPor`),
 * fue invitado explícitamente (`participantes`), o su Gemelo fue delegado.
 */
export function canUserAccessMeeting(meeting, currentUser, teamMembers = TEAM_MEMBERS) {
  if (!meeting || !currentUser) return false;

  // 1. Es el organizador de la convocatoria
  if (
    matchesUserIdentity(currentUser, meeting.convocadoPor) ||
    matchesUserIdentity(currentUser, meeting.organizerName) ||
    matchesUserIdentity(currentUser, meeting.organizerId)
  ) {
    return true;
  }

  // 2. Su Gemelo Digital fue delegado explícitamente
  if (
    meeting.attendees &&
    (meeting.attendees[currentUser.id] === 'delegated_twin' ||
      meeting.attendees[currentUser.nombre || currentUser.name] === 'delegated_twin')
  ) {
    return true;
  }

  // 3. Fue invitado explícitamente en la lista `participantes` / `participanteIds`
  if (Array.isArray(meeting.participantes) && meeting.participantes.length > 0) {
    const inParticipantes = meeting.participantes.some((p) =>
      matchesUserIdentity(currentUser, p)
    );
    if (inParticipantes) return true;
  }

  if (Array.isArray(meeting.participanteIds) && meeting.participanteIds.length > 0) {
    const inIds = meeting.participanteIds.some((id) =>
      matchesUserIdentity(currentUser, id)
    );
    if (inIds) return true;
  }

  // Respaldo solo si el objeto aún no había sido normalizado con `participantes`
  if (!Array.isArray(meeting.participantes) && meeting.attendees) {
    const normMeeting = normalizeMeetingRecord(meeting, teamMembers);
    return normMeeting.participantes.some((p) => matchesUserIdentity(currentUser, p));
  }

  return false;
}

/**
 * Privacidad estricta de minutas y resúmenes de llamada:
 * Visible exclusivamente para quienes estuvieron presentes en la sesión (`participants`)
 * o cuyos Gemelos asistieron en su representación (`coveredAbsentees`).
 */
export function canUserViewMinute(minute, currentUser) {
  if (!minute || !currentUser) return false;

  const presentList = Array.isArray(minute.participants) ? minute.participants : [];
  const coveredList = Array.isArray(minute.coveredAbsentees) ? minute.coveredAbsentees : [];

  const wasPresent = presentList.some((participant) =>
    matchesUserIdentity(currentUser, participant)
  );
  if (wasPresent) return true;

  const wasCoveredByTwin = coveredList.some((absentee) =>
    matchesUserIdentity(currentUser, absentee)
  );
  if (wasCoveredByTwin) return true;

  return false;
}

/**
 * Privacidad para resúmenes manuales registrados en modo respaldo
 */
export function canUserViewManualSummary(summary, currentUser) {
  if (!summary || !currentUser) return false;

  if (
    matchesUserIdentity(currentUser, summary.authorId) ||
    matchesUserIdentity(currentUser, summary.authorName)
  ) {
    return true;
  }

  if (Array.isArray(summary.participants) && summary.participants.length > 0) {
    return summary.participants.some((p) => matchesUserIdentity(currentUser, p));
  }

  return false;
}
