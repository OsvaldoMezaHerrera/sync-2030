import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useSync } from '../../context/SyncContext';
import {
  queryGemeloAssistant,
  resolveTargetTwins,
  getSiteIdentity,
} from '../../services/gemeloService';
import {
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  startVoiceRecognition,
  speakGemeloMessage,
  stopSpeaking,
} from '../../utils/speechUtils';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  Bot,
  Send,
  MessageSquare,
  ShieldCheck,
  Radio,
  Volume2,
  VolumeX,
  AlertCircle,
  CheckCircle2,
  EyeOff,
  UserPlus,
  AtSign,
} from 'lucide-react';

export default function CallRoomModal() {
  const {
    activeCallMeeting,
    activeUser,
    teamMembers,
    userReports,
    visibleMeetings,
    twinAiEnabled,
    addSuggestedRequest,
    finalizeLiveCallSession,
  } = useSync();

  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isCamOff, setIsCamOff] = useState(false);
  const [hasPhysicalCamera, setHasPhysicalCamera] = useState(false);
  const [hasPhysicalMic, setHasPhysicalMic] = useState(false);
  const [micUnavailable, setMicUnavailable] = useState(false);
  const [mediaNotice, setMediaNotice] = useState('');
  const [userVoiceLevel, setUserVoiceLevel] = useState(0);

  // Estado individual por cada Gemelo presente: { [twinId]: 'idle' | 'listening' | 'thinking' | 'speaking' }
  const [twinStates, setTwinStates] = useState({});
  // Silenciamiento individual de voz por Gemelo: { [twinId]: boolean }
  const [mutedTwins, setMutedTwins] = useState({});
  // Gemelos adicionales invitados durante la llamada (sin reemplazar a los existentes)
  const [extraTwinIds, setExtraTwinIds] = useState([]);
  const [showInviteMenu, setShowInviteMenu] = useState(false);

  const [isProcessingTurn, setIsProcessingTurn] = useState(false);
  const [thinkingTwinName, setThinkingTwinName] = useState('');
  const [lastResponderTwinId, setLastResponderTwinId] = useState('');
  const [isSpeechDictating, setIsSpeechDictating] = useState(false);
  const [liveInterimTranscript, setLiveInterimTranscript] = useState('');

  // Chat integrado y registro de intervenciones
  const [chatInput, setChatInput] = useState('');
  const [callMessages, setCallMessages] = useState([]);
  const [sessionInteractions, setSessionInteractions] = useState([]);
  const [capturedRequests, setCapturedRequests] = useState([]);

  // Refs de hardware y Web Speech / Audio API
  const localVideoRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioContextRef = useRef(null);
  const animFrameRef = useRef(null);
  const recognitionRef = useRef(null);
  const latestTranscriptRef = useRef('');
  const isClosingRef = useRef(false);
  const callStartedAtRef = useRef(Date.now());
  const chatEndRef = useRef(null);
  const chatInputRef = useRef(null);
  const mutedTwinsRef = useRef({});
  const currentlySpeakingTwinIdRef = useRef(null);
  const activeSpeechFinishRef = useRef(null);

  // Resolver TODOS los Gemelos delegados presentes simultáneamente en la reunión (incondicional)
  const presentTwins = useMemo(() => {
    if (!activeCallMeeting) return [];

    const currentUserId = activeUser?.id || '';
    const safeMeetings = Array.isArray(visibleMeetings) ? visibleMeetings : [];
    const safeMembers = Array.isArray(teamMembers) ? teamMembers : [];
    const attendeesMap = activeCallMeeting.attendees || {};
    const invitedIds =
      Array.isArray(activeCallMeeting.participanteIds) && activeCallMeeting.participanteIds.length > 0
        ? activeCallMeeting.participanteIds
        : Object.keys(attendeesMap);
    const invitedSet = new Set(invitedIds);

    let delegatedIds = Object.keys(attendeesMap).filter(
      (memberId) => attendeesMap[memberId] === 'delegated_twin' && memberId !== currentUserId
    );

    if (delegatedIds.length === 0 && activeCallMeeting.isAlignmentRoom && invitedSet.size === 0) {
      const fromMeetings = new Set();
      safeMeetings.forEach((m) => {
        if (m.hasAgenda24h && m.attendees) {
          Object.entries(m.attendees).forEach(([id, status]) => {
            if (status === 'delegated_twin' && id !== currentUserId) {
              fromMeetings.add(id);
            }
          });
        }
      });
      delegatedIds = Array.from(fromMeetings);
    }

    // Si una convocatoria nueva no tenía delegados explícitos aún, usar únicamente invitados de esa reunión
    if (delegatedIds.length === 0) {
      const otherInvited = invitedIds.filter((id) => id !== currentUserId);
      if (otherInvited.length > 0) {
        const preferredOrder = [
          ...['jorge-moranchel', 'alan-gadiel', 'osvaldo-meza'].filter((id) =>
            otherInvited.includes(id)
          ),
          ...otherInvited.filter(
            (id) => !['jorge-moranchel', 'alan-gadiel', 'osvaldo-meza'].includes(id)
          ),
        ];
        delegatedIds = preferredOrder.slice(0, 2);
      }
    }

    const combinedSet = new Set([
      ...delegatedIds,
      ...extraTwinIds.filter((id) => id !== currentUserId),
    ]);

    return safeMembers.filter((m) => combinedSet.has(m.id));
  }, [activeCallMeeting, activeUser?.id, visibleMeetings, teamMembers, extraTwinIds]);

  // Integrantes adicionales que aún no están como Gemelo en la sala (incondicional)
  const availableExtraTwins = useMemo(() => {
    if (!activeCallMeeting) return [];
    const currentUserId = activeUser?.id || '';
    const safeMembers = Array.isArray(teamMembers) ? teamMembers : [];
    const presentSet = new Set(presentTwins.map((t) => t.id));
    return safeMembers.filter((m) => m.id !== currentUserId && !presentSet.has(m.id));
  }, [activeCallMeeting, teamMembers, activeUser?.id, presentTwins]);

  // Chips dinámicos de mención rápida arriba del input ([@Jorge], [@Alan], [@Todos])
  const mentionChips = useMemo(() => {
    if (!activeCallMeeting || presentTwins.length === 0) return [];

    const chips = presentTwins.map((twin) => {
      const firstName = twin.name.split(' ')[0];
      const siteMeta = getSiteIdentity(twin.baseCity);
      return {
        id: twin.id,
        tag: `@${firstName}`,
        label: `@${firstName}`,
        subLabel: siteMeta.city,
        flag: siteMeta.flag,
        siteKey: siteMeta.key,
      };
    });

    if (presentTwins.length > 1) {
      chips.push({
        id: 'all-twins',
        tag: '@Todos',
        label: '@Todos',
        subLabel: 'Equipo en sala',
        flag: '🌐',
        siteKey: 'all',
      });
    }

    return chips;
  }, [activeCallMeeting, presentTwins]);

  // Intervenciones sugeridas adaptadas a los Gemelos presentes en la llamada (incondicional)
  const suggestedInterventions = useMemo(() => {
    if (!activeCallMeeting) return [];

    const jorgePresent = presentTwins.find((t) => t.id === 'jorge-moranchel');
    const alanPresent = presentTwins.find((t) => t.id === 'alan-gadiel');

    if (jorgePresent && alanPresent) {
      return [
        '¡Buenos días a todos! ¿Cómo arrancamos la sesión?',
        'Jorge, ¿hay fecha exacta de entrega para cerrar el módulo de IA?',
        'Alan, ¿cómo impacta el pendiente de Berlín a Tokio?',
        'Necesitamos mover la entrega del sprint al viernes y sumar una pantalla nueva',
      ];
    }

    if (presentTwins.length >= 2) {
      const first = presentTwins[0].name.split(' ')[0];
      const second = presentTwins[1].name.split(' ')[0];
      return [
        `¡Buenos días, ${first} y ${second}!`,
        `${second}, ¿se fijó alguna fecha de entrega en tu último reporte?`,
        `${first}, ¿sabes en qué está concentrado ${second}?`,
        'Necesitamos mover la fecha de entrega pactada para el viernes',
      ];
    }

    const singleName = presentTwins[0]?.name.split(' ')[0] || 'Jorge';
    return [
      `¡Buenos días, ${singleName}! ¿Cómo va todo por allá?`,
      `${singleName}, ¿hay alguna fecha estimada para cerrar tu pendiente actual?`,
      '¿Qué avances dejaste registrados en el último corte?',
      'Necesitamos mover la entrega al viernes y agregar un módulo extra',
    ];
  }, [activeCallMeeting, presentTwins]);

  // Detectar si un chip de mención está activo al inicio del input (Hook #43 movido al inicio incondicional)
  const activeLeadingTag = useMemo(() => {
    const m = (chatInput || '').trimStart().match(/^(@[A-Za-záéíóúÁÉÍÓÚñÑ]+)/);
    return m ? m[1].toLowerCase() : '';
  }, [chatInput]);

  // Sincronizar ref de silenciamiento individual para lectura en tiempo real durante turnos secuenciales
  useEffect(() => {
    mutedTwinsRef.current = mutedTwins;
  }, [mutedTwins]);

  // Conectar cámara y micrófono reales al entrar a la llamada
  useEffect(() => {
    if (!activeCallMeeting) return undefined;

    isClosingRef.current = false;
    callStartedAtRef.current = Date.now();
    setIsMicMuted(false);
    setIsCamOff(false);
    setHasPhysicalCamera(false);
    setHasPhysicalMic(false);
    setMicUnavailable(false);
    setMediaNotice('');
    setUserVoiceLevel(0);
    setTwinStates({});
    setMutedTwins({});
    setExtraTwinIds([]);
    setShowInviteMenu(false);
    setIsProcessingTurn(false);
    setThinkingTwinName('');
    setLastResponderTwinId('');
    setIsSpeechDictating(false);
    setLiveInterimTranscript('');
    setSessionInteractions([]);
    setCapturedRequests([]);

    const nowTime = new Date().toLocaleTimeString('es-MX', {
      hour: '2-digit',
      minute: '2-digit',
    });

    if (presentTwins.length > 0 && twinAiEnabled) {
      const twinSummary = presentTwins
        .map((t) => `${t.name} (${t.baseCity})`)
        .join(' y ');

      setCallMessages([
        {
          id: `msg-welcome-${Date.now()}`,
          senderType: 'system',
          senderName: 'Sala Multi-Gemelo SYNC 2030',
          text:
            presentTwins.length > 1
              ? `Cobertura asíncrona activa en simultáneo: ${twinSummary}. Puedes saludar o conversar libremente, dirigirte a @${presentTwins[0].name.split(' ')[0]}, @${presentTwins[1].name.split(' ')[0]} o @Todos.`
              : `Gemelo Digital en cobertura asíncrona por ${twinSummary}. Conversación directa con contexto del equipo habilitada.`,
          timestamp: nowTime,
          isWelcome: true,
        },
      ]);
    } else {
      setCallMessages([
        {
          id: `msg-system-${Date.now()}`,
          senderType: 'system',
          senderName: 'Sala SYNC 2030',
          text: 'Canal cifrado de sincronía iniciado. Al finalizar la llamada se consolidará la minuta oficial automáticamente.',
          timestamp: nowTime,
        },
      ]);
    }

    let cancelled = false;

    const initMediaDevices = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setHasPhysicalCamera(false);
        setHasPhysicalMic(false);
        setMicUnavailable(true);
        setIsMicMuted(true);
        setIsCamOff(true);
        setMediaNotice(
          'Micrófono de entrada no disponible en este navegador. El chat escrito y las voces de los Gemelos por altavoces permanecen habilitados.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });

        if (cancelled || isClosingRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        mediaStreamRef.current = stream;
        const hasVideo = stream.getVideoTracks().length > 0;
        const hasAudio = stream.getAudioTracks().length > 0;
        setHasPhysicalCamera(hasVideo);
        setHasPhysicalMic(hasAudio);
        setMicUnavailable(!hasAudio);
        setIsCamOff(!hasVideo);
        setIsMicMuted(!hasAudio);

        if (localVideoRef.current && hasVideo) {
          localVideoRef.current.srcObject = stream;
        }
        if (hasAudio) {
          setupAudioLevelMeter(stream);
        } else {
          setMediaNotice(
            'Micrófono de entrada no disponible. Puedes conversar por chat escrito y escuchar a los Gemelos en tus altavoces.'
          );
        }
      } catch {
        try {
          const audioOnlyStream = await navigator.mediaDevices.getUserMedia({
            video: false,
            audio: true,
          });

          if (cancelled || isClosingRef.current) {
            audioOnlyStream.getTracks().forEach((t) => t.stop());
            return;
          }

          mediaStreamRef.current = audioOnlyStream;
          const hasAudio = audioOnlyStream.getAudioTracks().length > 0;
          setHasPhysicalCamera(false);
          setHasPhysicalMic(hasAudio);
          setMicUnavailable(!hasAudio);
          setIsCamOff(true);
          setIsMicMuted(!hasAudio);
          setMediaNotice('Cámara no detectada — Avatar activo con micrófono e indicador de voz.');
          if (hasAudio) {
            setupAudioLevelMeter(audioOnlyStream);
          }
        } catch {
          try {
            const videoOnlyStream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            });

            if (cancelled || isClosingRef.current) {
              videoOnlyStream.getTracks().forEach((t) => t.stop());
              return;
            }

            mediaStreamRef.current = videoOnlyStream;
            const hasVideo = videoOnlyStream.getVideoTracks().length > 0;
            setHasPhysicalCamera(hasVideo);
            setHasPhysicalMic(false);
            setMicUnavailable(true);
            setIsMicMuted(true);
            setIsCamOff(!hasVideo);
            if (localVideoRef.current && hasVideo) {
              localVideoRef.current.srcObject = videoOnlyStream;
            }
            setMediaNotice(
              'Micrófono no disponible. El chat escrito y la reproducción de voz de los Gemelos por altavoces están activos.'
            );
          } catch {
            if (!cancelled) {
              setHasPhysicalCamera(false);
              setHasPhysicalMic(false);
              setMicUnavailable(true);
              setIsMicMuted(true);
              setIsCamOff(true);
              setMediaNotice(
                'Micrófono no disponible en este dispositivo. El chat escrito y la voz de los Gemelos por altavoces permanecen activos.'
              );
            }
          }
        }
      }
    };

    initMediaDevices();

    return () => {
      cancelled = true;
      isClosingRef.current = true;
      stopAllMediaHardware();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCallMeeting]);

  useEffect(() => {
    if (!isCamOff && hasPhysicalCamera && localVideoRef.current && mediaStreamRef.current) {
      localVideoRef.current.srcObject = mediaStreamRef.current;
    }
  }, [isCamOff, hasPhysicalCamera]);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [callMessages, liveInterimTranscript, thinkingTwinName]);

  // Limpieza segura y total de tracks de cámara, micrófono, analizador de audio y voz
  function stopAllMediaHardware() {
    stopSpeaking();
    if (activeSpeechFinishRef.current) {
      activeSpeechFinishRef.current();
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Silencioso
      }
      recognitionRef.current = null;
    }

    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    if (audioContextRef.current) {
      try {
        audioContextRef.current.close();
      } catch {
        // Silencioso
      }
      audioContextRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Silencioso
        }
      });
      mediaStreamRef.current = null;
    }

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
  }

  // Inicializar Analizador de Onda de Voz del Micrófono Local
  function setupAudioLevelMeter(stream) {
    const audioTracks = stream.getAudioTracks();
    if (!audioTracks || audioTracks.length === 0) return;

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      const audioCtx = new AudioCtx();
      audioContextRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.75;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        if (isClosingRef.current || !mediaStreamRef.current) return;
        const currentAudioTrack = mediaStreamRef.current.getAudioTracks()[0];
        if (!currentAudioTrack || !currentAudioTrack.enabled) {
          setUserVoiceLevel(0);
        } else {
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i += 1) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          const normalized = Math.min(100, Math.round(avg * 2.4));
          setUserVoiceLevel(normalized);
        }
        animFrameRef.current = requestAnimationFrame(tick);
      };

      animFrameRef.current = requestAnimationFrame(tick);
    } catch {
      // Continuar sin bloquear la llamada si Web Audio está restringido
    }
  }

  // Retorno anticipado ESTRICTAMENTE después de haber declarado y ejecutado todos los 43 Hooks
  if (!activeCallMeeting) return null;

  const speechRecSupported = isSpeechRecognitionSupported();
  const speechSynthSupported = isSpeechSynthesisSupported();

  const setSingleTwinState = (twinId, nextState) => {
    setTwinStates((prev) => ({
      ...prev,
      [twinId]: nextState,
    }));
  };

  const setAllTwinsIdleOrListening = (targetState = 'idle') => {
    setTwinStates((prev) => {
      const next = { ...prev };
      presentTwins.forEach((t) => {
        next[t.id] = targetState;
      });
      return next;
    });
  };

  // Reproducción secuencial de voz por Gemelo como Promesa para no empalmar voces cuando responden 2+ Gemelos
  const speakTwinTurnAsync = (text, twinId) =>
    new Promise((resolve) => {
      if (
        isClosingRef.current ||
        !speechSynthSupported ||
        !text ||
        Boolean(mutedTwinsRef.current[twinId])
      ) {
        resolve();
        return;
      }

      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        if (currentlySpeakingTwinIdRef.current === twinId) {
          currentlySpeakingTwinIdRef.current = null;
        }
        if (activeSpeechFinishRef.current === finish) {
          activeSpeechFinishRef.current = null;
        }
        if (!isClosingRef.current) {
          setSingleTwinState(twinId, 'idle');
        }
        resolve();
      };

      currentlySpeakingTwinIdRef.current = twinId;
      activeSpeechFinishRef.current = finish;
      setSingleTwinState(twinId, 'speaking');

      speakGemeloMessage(text, {
        onStart: () => {
          if (!isClosingRef.current && !mutedTwinsRef.current[twinId]) {
            setSingleTwinState(twinId, 'speaking');
          }
        },
        onEnd: finish,
      });
    });

  // Alternar silenciamiento individual de voz de un Gemelo específico
  const handleToggleSingleTwinMute = (twin) => {
    setMutedTwins((prev) => {
      const nextMuted = !prev[twin.id];
      const updated = { ...prev, [twin.id]: nextMuted };
      mutedTwinsRef.current = updated;

      if (nextMuted && currentlySpeakingTwinIdRef.current === twin.id) {
        stopSpeaking();
        if (activeSpeechFinishRef.current) {
          activeSpeechFinishRef.current();
        }
      }
      return updated;
    });
  };

  // Insertar o alternar chip de mención rápida ([@Jorge], [@Alan], [@Todos]) en el input
  const handleSelectMentionChip = (tag) => {
    setChatInput((prev) => {
      const trimmedLead = prev.trimStart();
      const existingTagMatch = trimmedLead.match(/^@[A-Za-záéíóúÁÉÍÓÚñÑ]+\s*/);

      if (existingTagMatch) {
        const currentTag = existingTagMatch[0].trim().toLowerCase();
        const rest = trimmedLead.slice(existingTagMatch[0].length);
        if (currentTag === tag.toLowerCase()) {
          return rest;
        }
        return `${tag} ${rest}`;
      }

      return prev ? `${tag} ${prev}` : `${tag} `;
    });

    if (chatInputRef.current) {
      chatInputRef.current.focus();
    }
  };

  // Sumar otro Gemelo ausente a la cuadrícula en vivo sin reemplazar los actuales
  const handleAddExtraTwin = (member) => {
    setExtraTwinIds((prev) => (prev.includes(member.id) ? prev : [...prev, member.id]));
    setShowInviteMenu(false);
    setCallMessages((prev) => [
      ...prev,
      {
        id: `msg-join-${member.id}-${Date.now()}`,
        senderType: 'system',
        senderName: 'Sala SYNC 2030',
        text: `Se incorporó a la cuadrícula el Gemelo de ${member.name} (${member.role} · ${member.baseCity}).`,
        timestamp: new Date().toLocaleTimeString('es-MX', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
    ]);
  };

  // Controles de cámara y micrófono local
  const handleToggleMic = () => {
    if (!hasPhysicalMic || micUnavailable) {
      setMediaNotice(
        'No se detectó un micrófono de entrada. Usa el chat de la sala para conversar y escuchar a los Gemelos por tus altavoces.'
      );
      return;
    }

    const nextMuted = !isMicMuted;
    setIsMicMuted(nextMuted);

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getAudioTracks().forEach((track) => {
        // eslint-disable-next-line no-param-reassign
        track.enabled = !nextMuted;
      });
    }

    if (nextMuted && isSpeechDictating && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsSpeechDictating(false);
      setAllTwinsIdleOrListening('idle');
    }
  };

  const handleToggleCamera = async () => {
    if (!hasPhysicalCamera) {
      setMediaNotice(
        'No se detectó cámara física conectada; tu avatar institucional permanece activo.'
      );
      return;
    }

    const nextCamOff = !isCamOff;
    setIsCamOff(nextCamOff);

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getVideoTracks().forEach((track) => {
        // eslint-disable-next-line no-param-reassign
        track.enabled = !nextCamOff;
      });
    }
  };

  // Enviar intervención libre (escrita o por voz) con enrutamiento inteligente a 1 o múltiples Gemelos
  const sendInteractionToTwins = async (rawText, viaVoice = false) => {
    const trimmed = (rawText || '').trim();
    if (!trimmed || isProcessingTurn) return;

    const nowLabel = new Date().toLocaleTimeString('es-MX', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg = {
      id: `call-u-${Date.now()}`,
      senderType: 'user',
      senderName: activeUser.name,
      senderSite: activeUser.baseCity,
      text: trimmed,
      viaVoice,
      timestamp: nowLabel,
    };

    // Últimos 4 mensajes reales del historial conversacional para Groq
    const baseHistory = callMessages
      .filter((m) => (m.senderType === 'user' || m.senderType === 'twin') && !m.isWelcome)
      .map((m) => ({
        role: m.senderType === 'twin' ? 'twin' : 'user',
        twinId: m.twinId || null,
        senderName: m.senderName,
        senderSite: m.senderSite,
        text: m.mensajeConversacional || m.text,
        esSolicitudCambio: Boolean(m.esSolicitudCambio),
        solicitudDetalle: m.solicitudDetalle || null,
        nivelRiesgo: m.nivelRiesgo || 'VERDE',
      }))
      .slice(-4);

    setCallMessages((prev) => [...prev, userMsg]);
    setLiveInterimTranscript('');

    // Si el motor IA está en respaldo manual (Prueba Funcional #7), solo asentar en bitácora
    if (presentTwins.length === 0 || !twinAiEnabled) {
      setSessionInteractions((prev) => [
        ...prev,
        {
          speakerName: activeUser.name,
          rawText: trimmed,
          esSolicitudCambio: false,
          intencion: 'consulta_avance',
          resumenMinuta: `${activeUser.name} (${activeUser.baseCity}) registró en sala: "${trimmed}".`,
        },
      ]);
      return;
    }

    // Interrumpir cualquier locución previa antes del nuevo turno
    stopSpeaking();
    if (activeSpeechFinishRef.current) {
      activeSpeechFinishRef.current();
    }
    setAllTwinsIdleOrListening('idle');

    // Resolver destinatario(s): Gemelo específico (@Jorge, "Alan, ..."), más relevante o @Todos
    const routing = resolveTargetTwins({
      rawText: trimmed,
      presentTwins,
      userReports,
      lastResponderTwinId,
    });

    const targets = routing.targets.length > 0 ? routing.targets : [presentTwins[0]];
    const isMultiTurnBroadcast = targets.length > 1;

    setIsProcessingTurn(true);

    const originSiteKey = getSiteIdentity(activeUser.baseCity).key;
    const peerTurnReplies = [];
    const runningHistory = [...baseHistory];

    try {
      for (const targetTwin of targets) {
        if (isClosingRef.current) break;

        setSingleTwinState(targetTwin.id, 'thinking');
        setThinkingTwinName(targetTwin.name);

        let result;
        try {
          // eslint-disable-next-line no-await-in-loop
          result = await queryGemeloAssistant({
            speaker: activeUser,
            originSite: originSiteKey,
            rawText: trimmed,
            activeUser: targetTwin,
            userReport: userReports[targetTwin.id],
            teamMembers,
            userReports,
            presentTwins,
            peerTurnReplies,
            isMultiTurnBroadcast,
            conversationHistory: runningHistory.slice(-4),
            callMode: true,
          });
        } catch (err) {
          setSingleTwinState(targetTwin.id, 'idle');
          setThinkingTwinName('');
          setCallMessages((prev) => [
            ...prev,
            {
              id: `call-err-${targetTwin.id}-${Date.now()}`,
              senderType: 'system',
              senderName: 'Aviso de Conexión IA',
              text: `No se pudo completar la consulta con Groq para el Gemelo Digital de ${targetTwin.name}: ${
                err?.message || 'Verifica tu conexión o credencial VITE_AI_API_KEY.'
              }`,
              timestamp: new Date().toLocaleTimeString('es-MX', {
                hour: '2-digit',
                minute: '2-digit',
              }),
            },
          ]);
          // eslint-disable-next-line no-continue
          continue;
        }

        if (isClosingRef.current) break;

        setThinkingTwinName('');

        const mensajeConversacional =
          result.mensajeConversacional || result.textoRespuesta || result.gemeloResponseText;
        const esSolicitudCambio = Boolean(result.esSolicitudCambio);
        const solicitudDetalle = esSolicitudCambio ? result.solicitudDetalle || null : null;
        const nivelRiesgo = esSolicitudCambio ? 'ROJO' : result.nivelRiesgo || 'VERDE';
        const structured = result.structuredOutput;

        const twinMsg = {
          id: `call-t-${targetTwin.id}-${Date.now()}`,
          senderType: 'twin',
          twinId: targetTwin.id,
          senderName: `Gemelo de ${targetTwin.name}`,
          senderSite: targetTwin.baseCity,
          text: mensajeConversacional,
          mensajeConversacional,
          esSolicitudCambio,
          solicitudDetalle,
          nivelRiesgo,
          intencion: structured.intencion,
          provider: result.provider,
          modelUsed: result.modelUsed,
          timestamp: new Date().toLocaleTimeString('es-MX', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        };

        setCallMessages((prev) => [...prev, twinMsg]);
        setLastResponderTwinId(targetTwin.id);

        peerTurnReplies.push({
          twinId: targetTwin.id,
          twinName: targetTwin.name,
          site: targetTwin.baseCity,
          text: mensajeConversacional,
        });

        runningHistory.push({
          role: 'twin',
          twinId: targetTwin.id,
          senderName: `Gemelo de ${targetTwin.name} (${targetTwin.baseCity})`,
          senderSite: targetTwin.baseCity,
          text: mensajeConversacional,
          esSolicitudCambio,
          solicitudDetalle,
          nivelRiesgo,
        });

        setSessionInteractions((prev) => [
          ...prev,
          {
            speakerName: activeUser.name,
            representedId: targetTwin.id,
            representedName: targetTwin.name,
            representedSite: targetTwin.baseCity,
            rawText: trimmed,
            twinReply: mensajeConversacional,
            mensajeConversacional,
            esSolicitudCambio,
            solicitudDetalle,
            nivelRiesgo,
            intencion: structured.intencion,
            resumenMinuta: structured.resumenMinuta,
          },
        ]);

        // Registrar de inmediato en SyncContext con Semáforo Rojo únicamente cuando es solicitud formal de cambio
        if (esSolicitudCambio && result.generatedRequest) {
          const enrichedReq = {
            ...result.generatedRequest,
            representedId: targetTwin.id,
            representedName: targetTwin.name,
            riskLevel: 'rojo',
          };
          addSuggestedRequest(enrichedReq);
          setCapturedRequests((prev) => [enrichedReq, ...prev]);
        }

        // Reproducir voz de este Gemelo únicamente si no está silenciado individualmente
        if (!mutedTwinsRef.current[targetTwin.id] && speechSynthSupported && mensajeConversacional) {
          // eslint-disable-next-line no-await-in-loop
          await speakTwinTurnAsync(mensajeConversacional, targetTwin.id);
        } else {
          setSingleTwinState(targetTwin.id, 'idle');
        }
      }
    } finally {
      if (!isClosingRef.current) {
        setThinkingTwinName('');
        setIsProcessingTurn(false);
      }
    }
  };

  // Dictado por voz con Web Speech API (es-MX)
  const handleTalkToTwins = () => {
    if (presentTwins.length === 0 || !twinAiEnabled) return;

    if (micUnavailable || !hasPhysicalMic) {
      setMediaNotice(
        'Micrófono no disponible. Escribe tu mensaje o usa los chips de mención (@Nombre / @Todos); las voces de los Gemelos se escucharán por tus altavoces.'
      );
      return;
    }

    if (isSpeechDictating) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      setIsSpeechDictating(false);
      setAllTwinsIdleOrListening('idle');
      return;
    }

    if (isMicMuted) {
      handleToggleMic();
    }

    stopSpeaking();
    if (activeSpeechFinishRef.current) {
      activeSpeechFinishRef.current();
    }
    latestTranscriptRef.current = '';
    setLiveInterimTranscript('');

    const session = startVoiceRecognition({
      onStart: () => {
        setIsSpeechDictating(true);
        setAllTwinsIdleOrListening('listening');
      },
      onResult: (transcript, isFinal) => {
        latestTranscriptRef.current = transcript;
        setLiveInterimTranscript(transcript);
        if (isFinal && transcript.trim()) {
          const finalMsg = transcript.trim();
          latestTranscriptRef.current = '';
          setIsSpeechDictating(false);
          sendInteractionToTwins(finalMsg, true);
        }
      },
      onEnd: () => {
        setIsSpeechDictating(false);
        const leftover = latestTranscriptRef.current.trim();
        if (leftover) {
          latestTranscriptRef.current = '';
          sendInteractionToTwins(leftover, true);
        } else {
          setAllTwinsIdleOrListening('idle');
        }
      },
      onError: (errMsg) => {
        setIsSpeechDictating(false);
        setAllTwinsIdleOrListening('idle');
        setMediaNotice(errMsg);
      },
    });

    recognitionRef.current = session;
  };

  const handleChatSubmit = (e) => {
    e.preventDefault();
    if (!chatInput.trim() || isProcessingTurn) return;
    const text = chatInput.trim();
    setChatInput('');
    sendInteractionToTwins(text, false);
  };

  // Finalizar llamada: apagar hardware y consolidar minuta con dependencias cruzadas
  const handleEndCall = () => {
    isClosingRef.current = true;
    stopAllMediaHardware();

    const durationSeconds = Math.max(
      15,
      Math.round((Date.now() - callStartedAtRef.current) / 1000)
    );

    finalizeLiveCallSession({
      meetingTitle: activeCallMeeting.title,
      twinMembers: presentTwins,
      interactions: sessionInteractions,
      capturedRequests,
      durationSeconds,
    });
  };

  const getTwinStatusBadge = (state, isMuted) => {
    if (state === 'thinking') {
      return {
        label: 'Pensando...',
        dotClass: 'bg-indigo-400 animate-pulse',
        pillClass: 'bg-indigo-950/90 text-indigo-200 border-indigo-400/60',
      };
    }
    if (state === 'speaking') {
      return {
        label: 'Hablando...',
        dotClass: 'bg-cyan-400 animate-pulse',
        pillClass: 'bg-cyan-950/90 text-cyan-200 border-cyan-400/60',
      };
    }
    if (state === 'listening') {
      return {
        label: 'En línea · Escuchando',
        dotClass: 'bg-amber-400 animate-ping',
        pillClass: 'bg-amber-950/90 text-amber-200 border-amber-400/60',
      };
    }
    return {
      label: isMuted ? 'En línea · Voz silenciada' : 'En línea · Escuchando',
      dotClass: 'bg-emerald-400',
      pillClass: 'bg-slate-900/90 text-emerald-300 border-emerald-500/40',
    };
  };

  const totalParticipants = 1 + presentTwins.length;
  const gridColsClass =
    totalParticipants === 1
      ? 'grid-cols-1 max-w-3xl'
      : totalParticipants === 2
      ? 'grid-cols-1 md:grid-cols-2 max-w-5xl'
      : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3 max-w-7xl';

  const isLocalSpeaking =
    !isMicMuted && hasPhysicalMic && (userVoiceLevel > 14 || isSpeechDictating);
  const localSiteMeta = getSiteIdentity(activeUser.baseCity);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      {/* Barra Superior de la Sala (Sin reloj visible por Regla Anti-Ansiedad) */}
      <header className="h-16 shrink-0 px-5 md:px-6 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center space-x-3 min-w-0">
          <div className="flex items-center space-x-2 bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>EN VIVO</span>
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-white truncate">
              {activeCallMeeting.title}
            </h2>
            <p className="text-[11px] text-slate-400 truncate">
              {presentTwins.length} Gemelo(s) en sala ({presentTwins.map((t) => t.baseCity).join(', ')}) • Agenda 24h verificada
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 shrink-0 relative">
          {/* Botón discreto para incorporar otro Gemelo ausente en simultáneo sin reemplazar los presentes */}
          {availableExtraTwins.length > 0 && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowInviteMenu((v) => !v)}
                className="flex items-center space-x-1.5 text-[11px] font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2.5 py-1.5 rounded-lg transition-colors"
                title="Incorporar otro Gemelo de Sincronía a la cuadrícula"
              >
                <UserPlus className="w-3.5 h-3.5 text-indigo-400" />
                <span className="hidden sm:inline">Sumar Gemelo</span>
              </button>

              {showInviteMenu && (
                <div className="absolute right-0 mt-2 w-64 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl py-1.5 z-30">
                  <div className="px-3 py-1.5 border-b border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Sumar Gemelo ausente a la sala
                  </div>
                  {availableExtraTwins.map((member) => {
                    const mSite = getSiteIdentity(member.baseCity);
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => handleAddExtraTwin(member)}
                        className="w-full px-3 py-2 text-left text-xs hover:bg-slate-800 flex items-center justify-between transition-colors"
                      >
                        <div className="flex items-center space-x-2 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full ${mSite.avatarBg} text-white text-[10px] font-bold flex items-center justify-center shrink-0`}
                          >
                            {member.avatarInitials}
                          </span>
                          <span className="text-slate-100 font-semibold truncate">
                            {member.name}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 shrink-0 ml-2">
                          {mSite.flag} {member.baseCity}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="hidden lg:flex items-center space-x-1.5 text-[11px] text-slate-400 bg-slate-800/80 border border-slate-700 px-3 py-1.5 rounded-lg">
            <EyeOff className="w-3.5 h-3.5 text-indigo-400" />
            <span>Sin reloj visible • Confirmación humana obligatoria</span>
          </div>

          {capturedRequests.length > 0 && (
            <div className="flex items-center space-x-1.5 text-[11px] font-bold bg-rose-500/15 border border-rose-500/40 text-rose-200 px-3 py-1.5 rounded-lg">
              <ShieldCheck className="w-3.5 h-3.5 text-rose-400" />
              <span>{capturedRequests.length} en Semáforo Rojo</span>
            </div>
          )}
        </div>
      </header>

      {/* Aviso sutil de micrófono o cámara sin bloquear la sala */}
      {mediaNotice && (
        <div className="px-6 py-2 bg-slate-900/95 border-b border-slate-800 text-[11px] text-amber-200/90 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>{mediaNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setMediaNotice('')}
            className="text-slate-400 hover:text-white font-bold text-xs ml-3"
            aria-label="Ocultar aviso"
          >
            ✕
          </button>
        </div>
      )}

      {/* Cuerpo Principal: Cuadrícula Multi-Gemelo Simultánea + Panel Lateral de Chat */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Cuadrícula de Video / Avatares Simultáneos */}
        <div className="flex-1 p-4 md:p-5 overflow-y-auto flex flex-col justify-center">
          <div className={`grid gap-4 w-full mx-auto ${gridColsClass}`}>
            {/* TARJETA LOCAL: Usuario Humano en Vivo */}
            <div
              className={`relative rounded-2xl overflow-hidden bg-slate-900 border-2 transition-all aspect-video min-h-[220px] flex flex-col items-center justify-center shadow-2xl ${
                isLocalSpeaking
                  ? 'border-emerald-400 ring-4 ring-emerald-500/20'
                  : 'border-slate-800'
              }`}
            >
              {hasPhysicalCamera && !isCamOff ? (
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              ) : (
                <div className="flex flex-col items-center justify-center space-y-3 p-5 text-center">
                  <div className="relative flex items-center justify-center">
                    {isLocalSpeaking && (
                      <>
                        <span
                          className="absolute rounded-full bg-emerald-500/20 animate-ping"
                          style={{
                            width: `${88 + Math.min(44, userVoiceLevel * 0.45)}px`,
                            height: `${88 + Math.min(44, userVoiceLevel * 0.45)}px`,
                          }}
                        />
                        <span
                          className="absolute rounded-full border-2 border-emerald-400/50 transition-all duration-75"
                          style={{
                            width: `${80 + Math.min(32, userVoiceLevel * 0.35)}px`,
                            height: `${80 + Math.min(32, userVoiceLevel * 0.35)}px`,
                          }}
                        />
                      </>
                    )}
                    <div
                      className={`relative w-16 h-16 md:w-20 md:h-20 rounded-full ${localSiteMeta.avatarBg} text-white font-black text-xl md:text-2xl flex items-center justify-center shadow-xl ring-4 ${localSiteMeta.ringClass}`}
                    >
                      {activeUser.avatarInitials}
                    </div>
                  </div>

                  {/* Onda de voz en vivo del micrófono local */}
                  <div className="flex items-end justify-center space-x-1 h-6">
                    {[0.45, 0.75, 1, 0.8, 0.5, 0.9, 0.6].map((factor, idx) => {
                      const activeLevel =
                        isMicMuted || !hasPhysicalMic
                          ? 4
                          : Math.max(
                              5,
                              Math.min(
                                24,
                                Math.round(
                                  (userVoiceLevel || (isSpeechDictating ? 45 : 4)) *
                                    0.24 *
                                    factor
                                )
                              )
                            );
                      return (
                        <span
                          key={idx}
                          className={`w-1.5 rounded-full transition-all duration-75 ${
                            isMicMuted || !hasPhysicalMic
                              ? 'bg-slate-700'
                              : isLocalSpeaking
                              ? 'bg-emerald-400'
                              : 'bg-slate-600'
                          }`}
                          style={{ height: `${activeLevel}px` }}
                        />
                      );
                    })}
                  </div>

                  <p className="text-[11px] text-slate-400 max-w-xs line-clamp-1">
                    {liveInterimTranscript
                      ? `"${liveInterimTranscript}..."`
                      : micUnavailable || !hasPhysicalMic
                      ? 'Sin micrófono • Chat y altavoces activos'
                      : isMicMuted
                      ? 'Micrófono silenciado'
                      : `${activeUser.role}`}
                  </p>
                </div>
              )}

              {/* Etiquetas superiores usuario local */}
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                <span
                  className={`backdrop-blur-md text-[11px] font-bold px-2.5 py-1 rounded-lg border ${localSiteMeta.sitePillClass}`}
                >
                  {localSiteMeta.flag} Tú • {activeUser.baseCity} ({localSiteMeta.utcLabel})
                </span>
                {micUnavailable && (
                  <span className="bg-amber-950/85 backdrop-blur-md text-amber-200 text-[10px] font-semibold px-2 py-1 rounded-lg border border-amber-500/40">
                    Sin micrófono
                  </span>
                )}
              </div>

              {/* Pie de tarjeta usuario local */}
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                <div className="bg-slate-950/85 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-800 min-w-0">
                  <div className="text-xs font-bold text-white truncate">{activeUser.name}</div>
                  <div className="text-[10px] text-slate-400 truncate">{activeUser.role}</div>
                </div>

                <div className="flex items-center space-x-1.5 shrink-0">
                  <span
                    className={`p-1.5 rounded-lg border ${
                      isMicMuted || !hasPhysicalMic
                        ? 'bg-rose-950/90 border-rose-700 text-rose-300'
                        : 'bg-slate-950/80 border-slate-700 text-emerald-400'
                    }`}
                  >
                    {isMicMuted || !hasPhysicalMic ? (
                      <MicOff className="w-3.5 h-3.5" />
                    ) : (
                      <Mic className="w-3.5 h-3.5" />
                    )}
                  </span>
                  <span
                    className={`p-1.5 rounded-lg border ${
                      isCamOff || !hasPhysicalCamera
                        ? 'bg-slate-950/80 border-slate-700 text-slate-400'
                        : 'bg-slate-950/80 border-slate-700 text-emerald-400'
                    }`}
                  >
                    {isCamOff || !hasPhysicalCamera ? (
                      <VideoOff className="w-3.5 h-3.5" />
                    ) : (
                      <Video className="w-3.5 h-3.5" />
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* TARJETAS DEDICADAS PARA CADA GEMELO DELEGADO PRESENTE EN SIMULTÁNEO */}
            {presentTwins.map((twin) => {
              const siteMeta = getSiteIdentity(twin.baseCity);
              const currentState = twinStates[twin.id] || (isSpeechDictating ? 'listening' : 'idle');
              const isTwinMuted = Boolean(mutedTwins[twin.id]);
              const badge = getTwinStatusBadge(currentState, isTwinMuted);
              const firstName = twin.name.split(' ')[0];

              return (
                <div
                  key={twin.id}
                  className={`relative rounded-2xl overflow-hidden bg-gradient-to-br ${siteMeta.cardGradient} border-2 transition-all aspect-video min-h-[220px] flex flex-col items-center justify-center shadow-2xl p-5 ${
                    currentState === 'speaking'
                      ? 'border-cyan-400 ring-4 ring-cyan-500/25'
                      : currentState === 'thinking'
                      ? 'border-indigo-400 ring-4 ring-indigo-500/20'
                      : currentState === 'listening'
                      ? 'border-amber-400 ring-2 ring-amber-500/20'
                      : siteMeta.cardBorderIdle
                  }`}
                >
                  {/* Barra superior de la tarjeta: Sede distintiva + Estado individual */}
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                    <div
                      className={`flex items-center space-x-1.5 backdrop-blur-md text-[11px] font-bold px-2.5 py-1 rounded-lg border ${siteMeta.sitePillClass}`}
                    >
                      <span>{siteMeta.flag}</span>
                      <span>
                        {twin.baseCity} · {siteMeta.tzCode} ({siteMeta.utcLabel})
                      </span>
                    </div>

                    <div
                      className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${badge.pillClass}`}
                    >
                      <span className={`w-2 h-2 rounded-full shrink-0 ${badge.dotClass}`} />
                      <span className="truncate">{badge.label}</span>
                    </div>
                  </div>

                  {/* Avatar e Iniciales con Color Distintivo de su Sede */}
                  <div className="relative flex items-center justify-center mt-4">
                    {currentState === 'speaking' && (
                      <>
                        <span className="absolute w-24 h-24 rounded-full bg-cyan-400/20 animate-ping" />
                        <span className="absolute w-20 h-20 rounded-full border-2 border-cyan-400/70 animate-pulse" />
                      </>
                    )}
                    {currentState === 'thinking' && (
                      <span className="absolute w-20 h-20 rounded-full border-2 border-dashed border-indigo-400 animate-spin" />
                    )}
                    <button
                      type="button"
                      onClick={() => handleSelectMentionChip(`@${firstName}`)}
                      title={`Mencionar a @${firstName} en el chat`}
                      className={`relative w-16 h-16 md:w-20 md:h-20 rounded-full ${siteMeta.avatarBg} text-white font-black text-xl md:text-2xl flex items-center justify-center shadow-xl ring-4 ${siteMeta.ringClass} hover:scale-105 transition-transform`}
                    >
                      {twin.avatarInitials}
                      <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-slate-900 border-2 border-indigo-400 flex items-center justify-center">
                        <Bot className="w-3.5 h-3.5 text-cyan-300" />
                      </span>
                    </button>
                  </div>

                  {/* Ecualizador individual animado cuando este Gemelo emite voz */}
                  <div className="mt-3.5 flex items-center justify-center space-x-1.5 h-7">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((barIdx) => {
                      const speakingHeights = [12, 24, 18, 28, 22, 26, 16, 22, 10];
                      const listeningHeights = [8, 13, 10, 14, 11, 13, 10, 12, 8];
                      const heightPx =
                        currentState === 'speaking'
                          ? speakingHeights[barIdx]
                          : currentState === 'listening'
                          ? listeningHeights[barIdx]
                          : currentState === 'thinking'
                          ? 10
                          : 4;

                      return (
                        <span
                          key={barIdx}
                          className={`w-1.5 rounded-full transition-all duration-150 ${
                            currentState === 'speaking'
                              ? 'bg-cyan-400 animate-bounce'
                              : currentState === 'listening'
                              ? 'bg-amber-400 animate-pulse'
                              : currentState === 'thinking'
                              ? 'bg-indigo-400 animate-pulse'
                              : 'bg-slate-700/80'
                          }`}
                          style={{
                            height: `${heightPx}px`,
                            animationDelay: `${barIdx * 85}ms`,
                            animationDuration: currentState === 'speaking' ? '520ms' : '900ms',
                          }}
                        />
                      );
                    })}
                  </div>

                  {/* Jornada activa sutil */}
                  <p className="mt-1 text-[10px] text-slate-300/80 text-center">
                    Gemelo IA • Jornada local: {siteMeta.workHours}
                  </p>

                  {/* Pie de Tarjeta: Nombre, Rol, Sede Local + Botón Individual de Silenciar Voz */}
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                    <div className="bg-slate-950/85 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-700/80 min-w-0">
                      <div className="flex items-center space-x-1.5">
                        <span className="text-xs font-bold text-white truncate">
                          {twin.name}
                        </span>
                        <span className={`text-[10px] font-semibold shrink-0 ${siteMeta.accentTextClass}`}>
                          (@{firstName})
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {twin.role} • {twin.baseCity}
                      </div>
                    </div>

                    {/* Botón individual de silenciar voz para este Gemelo */}
                    <button
                      type="button"
                      onClick={() => handleToggleSingleTwinMute(twin)}
                      className={`flex items-center space-x-1 px-2.5 py-1.5 rounded-xl border text-[10px] font-bold transition-colors shrink-0 ${
                        isTwinMuted
                          ? 'bg-rose-950/90 border-rose-600 text-rose-200 hover:bg-rose-900/90'
                          : 'bg-slate-950/85 border-slate-700 text-cyan-300 hover:bg-slate-800'
                      }`}
                      title={
                        isTwinMuted
                          ? `Activar voz del Gemelo de ${twin.name}`
                          : `Silenciar voz del Gemelo de ${twin.name}`
                      }
                    >
                      {isTwinMuted ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Silenciado</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Voz activa</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Panel Lateral: Chat Multi-Gemelo, Menciones Rápidas e Intervenciones Sugeridas */}
        <aside className="w-full lg:w-[27rem] bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-800 flex flex-col h-88 lg:h-auto shrink-0">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <MessageSquare className="w-4 h-4 text-sky-400" />
              <h3 className="text-xs font-bold text-white">
                Chat Multi-Gemelo y Transcripción
              </h3>
            </div>
            <span className="text-[10px] text-slate-400 font-mono">
              Groq Llama 3.3 • Voz es-MX
            </span>
          </div>

          {/* Historial de Mensajes del Chat */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
            {callMessages.map((msg) => {
              if (msg.senderType === 'system') {
                return (
                  <div
                    key={msg.id}
                    className="p-2.5 rounded-xl bg-slate-800/75 border border-slate-700/80 text-[11px] text-slate-300 leading-relaxed"
                  >
                    {msg.text}
                  </div>
                );
              }

              const isUser = msg.senderType === 'user';
              const isChangeRequest = Boolean(msg.esSolicitudCambio);
              const isAmberRisk = !isChangeRequest && msg.nivelRiesgo === 'AMARILLO';
              const msgSiteMeta = getSiteIdentity(msg.senderSite);
              const displayMessage = msg.mensajeConversacional || msg.text;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col space-y-1 ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center space-x-1.5 text-[10px] text-slate-400">
                    {!isUser && <span>{msgSiteMeta.flag}</span>}
                    <span className="font-bold text-slate-200">{msg.senderName}</span>
                    {msg.senderSite && (
                      <span className="text-slate-400">({msg.senderSite})</span>
                    )}
                    <span>•</span>
                    <span>{msg.timestamp}</span>
                    {msg.viaVoice && (
                      <span className="text-emerald-400 font-semibold">(Voz)</span>
                    )}
                  </div>

                  <div
                    className={`max-w-[93%] rounded-2xl px-3.5 py-2.5 leading-relaxed transition-colors ${
                      isUser
                        ? 'bg-slate-800 border border-slate-700 text-slate-100 rounded-br-sm'
                        : isChangeRequest
                        ? 'bg-rose-950/90 border-2 border-rose-500/80 text-rose-50 rounded-bl-sm shadow-md shadow-rose-950/40'
                        : isAmberRisk
                        ? 'bg-amber-950/75 border border-amber-500/55 text-amber-50 rounded-bl-sm shadow-sm'
                        : 'bg-blue-950/85 border border-blue-500/50 text-blue-50 rounded-bl-sm shadow-sm'
                    }`}
                  >
                    <p className="text-xs whitespace-pre-line">{displayMessage}</p>

                    {!isUser && isChangeRequest && (
                      <div className="mt-2 pt-2 border-t border-rose-500/40 space-y-1 text-[10px]">
                        {msg.solicitudDetalle && (
                          <p className="text-rose-100 font-medium">
                            <span className="font-bold text-rose-300">Cambio solicitado:</span>{' '}
                            {msg.solicitudDetalle}
                          </p>
                        )}
                        <div className="flex items-center justify-between text-rose-300 font-semibold pt-0.5">
                          <span className="flex items-center space-x-1">
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            <span>Asentado en minuta para aprobación humana</span>
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-rose-500/30 border border-rose-400/50 text-[9px] font-bold uppercase tracking-wider text-rose-100">
                            SEMÁFORO ROJO
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {thinkingTwinName && (
              <div className="flex flex-col items-start space-y-1">
                <span className="text-[10px] text-slate-400 font-semibold">
                  Gemelo de {thinkingTwinName}
                </span>
                <div className="rounded-2xl rounded-bl-sm px-3.5 py-2 bg-indigo-950/60 border border-indigo-500/40 text-indigo-200 text-[11px] flex items-center space-x-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce"
                    style={{ animationDelay: '150ms' }}
                  />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce"
                    style={{ animationDelay: '300ms' }}
                  />
                  <span className="ml-1 text-[10px] text-indigo-200">Pensando...</span>
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Intervenciones sugeridas */}
          {presentTwins.length > 0 && twinAiEnabled && (
            <div className="px-3 py-2 border-t border-slate-800/90 bg-slate-900/90 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Intervenciones sugeridas
                </span>
                {micUnavailable && (
                  <span className="text-[10px] text-cyan-300/90 flex items-center space-x-1">
                    <Volume2 className="w-3 h-3" />
                    <span>Altavoz activo</span>
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {suggestedInterventions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={isProcessingTurn}
                    onClick={() => sendInteractionToTwins(suggestion, false)}
                    className="text-[11px] text-left bg-slate-800/90 hover:bg-slate-700/90 disabled:opacity-40 border border-slate-700 hover:border-blue-500/50 text-slate-200 px-2.5 py-1 rounded-lg transition-colors leading-snug"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Chips Rápidos de Mención arriba del input de texto ([@Jorge], [@Alan], [@Todos]) */}
          {presentTwins.length > 0 && twinAiEnabled && (
            <div className="px-3 pt-2 pb-1.5 border-t border-slate-800 bg-slate-950/75 flex items-center flex-wrap gap-1.5">
              <span className="text-[10px] font-bold text-slate-400 flex items-center space-x-1 mr-1">
                <AtSign className="w-3 h-3 text-indigo-400" />
                <span>Dirigir a:</span>
              </span>
              {mentionChips.map((chip) => {
                const isActive = activeLeadingTag === chip.tag.toLowerCase();
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => handleSelectMentionChip(chip.tag)}
                    className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all ${
                      isActive
                        ? 'bg-indigo-600 text-white border-indigo-400 shadow-sm'
                        : 'bg-slate-800/90 hover:bg-slate-700 text-slate-200 border-slate-700 hover:border-indigo-400/60'
                    }`}
                    title={`Etiquetar a ${chip.label} (${chip.subLabel})`}
                  >
                    <span>{chip.flag}</span>
                    <span>{chip.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Campo de texto libre con enrutamiento por mención natural o automática */}
          <form
            onSubmit={handleChatSubmit}
            className="p-3 border-t border-slate-800/60 bg-slate-950/75 flex items-center space-x-2"
          >
            <input
              ref={chatInputRef}
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={
                presentTwins.length > 1
                  ? `Escribe a ${mentionChips.map((c) => c.label).join(', ')} o pregunta libremente...`
                  : presentTwins.length === 1
                  ? `Conversa con el Gemelo de ${presentTwins[0].name.split(' ')[0]}...`
                  : 'Escribe una nota para la minuta...'
              }
              className="flex-1 bg-slate-800 border border-slate-700 text-white placeholder-slate-400 text-xs rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={!chatInput.trim() || isProcessingTurn}
              className="p-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white transition-colors shrink-0"
              title="Enviar mensaje"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </aside>
      </div>

      {/* Barra Inferior de Controles de Llamada */}
      <footer className="h-20 shrink-0 bg-slate-900 border-t border-slate-800 px-4 md:px-8 flex items-center justify-center">
        <div className="flex flex-wrap items-center justify-center gap-2.5 md:gap-4">
          {/* 1. Botón Silenciar / Activar Micrófono Local */}
          <button
            type="button"
            onClick={handleToggleMic}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all ${
              micUnavailable || !hasPhysicalMic
                ? 'bg-slate-800/60 border-amber-500/40 text-amber-200 hover:bg-slate-800'
                : isMicMuted
                ? 'bg-rose-600/20 border-rose-500 text-rose-200 hover:bg-rose-600/30'
                : 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700'
            }`}
            title={
              micUnavailable || !hasPhysicalMic
                ? 'Micrófono de entrada no detectado; usa el chat escrito'
                : isMicMuted
                ? 'Activar micrófono'
                : 'Silenciar micrófono'
            }
          >
            {isMicMuted || !hasPhysicalMic ? (
              <MicOff className="w-4 h-4 text-amber-400" />
            ) : (
              <Mic className="w-4 h-4 text-emerald-400" />
            )}
            <span>
              {micUnavailable || !hasPhysicalMic
                ? 'Sin Micrófono'
                : isMicMuted
                ? 'Activar Micrófono'
                : 'Silenciar Micrófono'}
            </span>
          </button>

          {/* 2. Botón Encender / Apagar Cámara Local */}
          <button
            type="button"
            onClick={handleToggleCamera}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all ${
              isCamOff || !hasPhysicalCamera
                ? 'bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-800'
                : 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700'
            }`}
          >
            {isCamOff || !hasPhysicalCamera ? (
              <VideoOff className="w-4 h-4 text-slate-400" />
            ) : (
              <Video className="w-4 h-4 text-emerald-400" />
            )}
            <span>{isCamOff || !hasPhysicalCamera ? 'Encender Cámara' : 'Apagar Cámara'}</span>
          </button>

          {/* 3. Botón Hablar por Voz en la Sala (enruta automáticamente al Gemelo mencionado o relevante) */}
          {presentTwins.length > 0 && twinAiEnabled && (
            <button
              type="button"
              onClick={handleTalkToTwins}
              disabled={!speechRecSupported || micUnavailable || !hasPhysicalMic || isProcessingTurn}
              title={
                micUnavailable || !hasPhysicalMic
                  ? 'Micrófono no disponible; envía tu mensaje por el chat y escucha a los Gemelos en tus altavoces'
                  : speechRecSupported
                  ? 'Hablar por voz a los Gemelos en la sala (puedes decir su nombre o preguntar al equipo)'
                  : 'Dictado por voz no soportado en este navegador; usa el chat lateral'
              }
              className={`flex items-center space-x-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-lg ${
                isSpeechDictating
                  ? 'bg-amber-500 hover:bg-amber-600 text-slate-950 ring-4 ring-amber-400/30'
                  : 'bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-40 disabled:cursor-not-allowed'
              }`}
            >
              <Radio className={`w-4 h-4 ${isSpeechDictating ? 'animate-ping' : ''}`} />
              <span>
                {isSpeechDictating
                  ? 'Escuchando... (Clic para enviar)'
                  : presentTwins.length > 1
                  ? 'Hablar a la Sala'
                  : `Hablar al Gemelo de ${presentTwins[0].name.split(' ')[0]}`}
              </span>
            </button>
          )}

          {/* 4. Botón Finalizar Llamada */}
          <button
            type="button"
            onClick={handleEndCall}
            className="flex items-center space-x-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-all shadow-lg"
          >
            <PhoneOff className="w-4 h-4" />
            <span>Finalizar Llamada</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
