import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useSync } from '../../context/SyncContext';
import { queryGemeloAssistant } from '../../services/gemeloService';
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
  Sparkles,
  Volume2,
  VolumeX,
  AlertCircle,
  CheckCircle2,
  EyeOff,
} from 'lucide-react';

const SUGGESTED_CALL_INTERVENTIONS = [
  '¿Qué avances llevas?',
  '¿Tienes algún bloqueo?',
  'Necesitamos mover la entrega al viernes',
  '¿Puedes agregar un endpoint más?',
];

export default function CallRoomModal() {
  const {
    activeCallMeeting,
    activeUser,
    teamMembers,
    userReports,
    meetings,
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
  const [userVoiceLevel, setUserVoiceLevel] = useState(0); // 0..100 para onda de voz local

  // Estados del Gemelo en la llamada: 'idle' | 'listening' | 'thinking' | 'speaking'
  const [twinCallState, setTwinCallState] = useState('idle');
  const [isSpeechDictating, setIsSpeechDictating] = useState(false);
  const [liveInterimTranscript, setLiveInterimTranscript] = useState('');
  const [twinAudioMuted, setTwinAudioMuted] = useState(false);

  // Chat integrado y registro de intervenciones
  const [chatInput, setChatInput] = useState('');
  const [callMessages, setCallMessages] = useState([]);
  const [sessionInteractions, setSessionInteractions] = useState([]);
  const [capturedRequests, setCapturedRequests] = useState([]);
  const [selectedTwinId, setSelectedTwinId] = useState('');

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

  const speechRecSupported = isSpeechRecognitionSupported();
  const speechSynthSupported = isSpeechSynthesisSupported();

  // Resolver qué Gemelos están delegados o disponibles para cubrir ausencias por huso horario
  const delegatedTwins = useMemo(() => {
    if (!activeCallMeeting) return [];

    const attendeesMap = activeCallMeeting.attendees || {};
    let delegatedIds = Object.keys(attendeesMap).filter(
      (memberId) => attendeesMap[memberId] === 'delegated_twin' && memberId !== activeUser.id
    );

    if (delegatedIds.length === 0 && activeCallMeeting.isAlignmentRoom) {
      const fromMeetings = new Set();
      meetings.forEach((m) => {
        if (m.hasAgenda24h && m.attendees) {
          Object.entries(m.attendees).forEach(([id, status]) => {
            if (status === 'delegated_twin' && id !== activeUser.id) {
              fromMeetings.add(id);
            }
          });
        }
      });
      delegatedIds = Array.from(fromMeetings);
    }

    // Si la convocatoria no tenía un Gemelo preasignado, vincular por defecto al Gemelo de un integrante remoto (ej. Jorge Moranchel en Berlín)
    if (delegatedIds.length === 0) {
      const preferredFallbackOrder = ['jorge-moranchel', 'osvaldo-meza', 'alan-gadiel'];
      const fallbackId =
        preferredFallbackOrder.find((id) => id !== activeUser.id) ||
        teamMembers.find((m) => m.id !== activeUser.id)?.id;
      if (fallbackId) {
        delegatedIds = [fallbackId];
      }
    }

    return teamMembers.filter((m) => delegatedIds.includes(m.id));
  }, [activeCallMeeting, activeUser.id, meetings, teamMembers]);

  // Lista de integrantes remotos seleccionables como Gemelo en la sala (prioriza los delegados)
  const selectableTwins = useMemo(() => {
    const others = teamMembers.filter((m) => m.id !== activeUser.id);
    const delegatedSet = new Set(delegatedTwins.map((d) => d.id));
    return [
      ...others.filter((m) => delegatedSet.has(m.id)),
      ...others.filter((m) => !delegatedSet.has(m.id)),
    ];
  }, [teamMembers, activeUser.id, delegatedTwins]);

  // Gemelo activo con quien se conversa en este momento
  const activeTwinMember = useMemo(() => {
    if (selectableTwins.length === 0) return null;
    const chosen = selectableTwins.find((m) => m.id === selectedTwinId);
    if (chosen) return chosen;
    const jorgeTwin = delegatedTwins.find((m) => m.id === 'jorge-moranchel');
    const osvaldoTwin = delegatedTwins.find((m) => m.id === 'osvaldo-meza');
    return jorgeTwin || osvaldoTwin || delegatedTwins[0] || selectableTwins[0];
  }, [selectableTwins, delegatedTwins, selectedTwinId]);

  useEffect(() => {
    if (activeTwinMember && activeTwinMember.id !== selectedTwinId) {
      setSelectedTwinId(activeTwinMember.id);
    }
  }, [activeTwinMember, selectedTwinId]);

  // Limpieza segura y total de tracks de cámara, micrófono, analizador de audio y voz
  const stopAllMediaHardware = () => {
    stopSpeaking();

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
  };

  // Inicializar Analizador de Onda de Voz del Micrófono
  const setupAudioLevelMeter = (stream) => {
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
      // Si el navegador restringe Web Audio, continuar sin bloquear la llamada
    }
  };

  // Conectar cámara y micrófono reales al entrar a la llamada sin deshabilitar jamás la sala si fallan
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
    setTwinCallState('idle');
    setIsSpeechDictating(false);
    setLiveInterimTranscript('');
    setSessionInteractions([]);
    setCapturedRequests([]);

    const initialTwin =
      delegatedTwins.find((m) => m.id === 'jorge-moranchel') ||
      delegatedTwins.find((m) => m.id === 'osvaldo-meza') ||
      delegatedTwins[0] ||
      selectableTwins[0] ||
      null;

    if (initialTwin) {
      setSelectedTwinId(initialTwin.id);
    }

    if (initialTwin && twinAiEnabled) {
      setCallMessages([
        {
          id: `msg-welcome-${Date.now()}`,
          senderType: 'twin',
          senderName: `Gemelo de ${initialTwin.name}`,
          senderSite: initialTwin.baseCity,
          text: `Hola, estoy en la sala representando a ${initialTwin.name} (${initialTwin.baseCity}). Pregúntame con confianza cómo va su trabajo o cualquier detalle que necesites revisar.`,
          timestamp: new Date().toLocaleTimeString('es-MX', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          esSolicitudCambio: false,
          nivelRiesgo: 'VERDE',
          isWelcome: true,
        },
      ]);
    } else {
      setCallMessages([
        {
          id: `msg-system-${Date.now()}`,
          senderType: 'system',
          senderName: 'Sala SYNC 2030',
          text: 'Canal cifrado de sincronía iniciado. Al finalizar la llamada se generará la minuta oficial automáticamente.',
          timestamp: new Date().toLocaleTimeString('es-MX', {
            hour: '2-digit',
            minute: '2-digit',
          }),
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
          'Micrófono de entrada no disponible en este navegador. El chat escrito y la voz del Gemelo por altavoces permanecen habilitados.'
        );
        return;
      }

      try {
        // Intento 1: Cámara + Micrófono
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
            'Micrófono de entrada no disponible. Puedes conversar por chat escrito y escuchar la voz del Gemelo en tus altavoces.'
          );
        }
      } catch {
        // Intento 2: Solo micrófono (cuando no hay cámara web)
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
          setMediaNotice(
            'Cámara no detectada — Avatar activo con micrófono e indicador de voz.'
          );
          if (hasAudio) {
            setupAudioLevelMeter(audioOnlyStream);
          }
        } catch {
          // Intento 3: Tal vez hay cámara sin micrófono, o ningún dispositivo de entrada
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
              'Micrófono no disponible. El chat escrito y la reproducción de voz del Gemelo por altavoces están activos.'
            );
          } catch {
            if (!cancelled) {
              setHasPhysicalCamera(false);
              setHasPhysicalMic(false);
              setMicUnavailable(true);
              setIsMicMuted(true);
              setIsCamOff(true);
              setMediaNotice(
                'Micrófono no disponible en este dispositivo. El chat escrito y la voz del Gemelo por altavoces permanecen activos.'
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

  // Vincular stream al elemento <video> cuando la cámara se vuelve a encender
  useEffect(() => {
    if (!isCamOff && hasPhysicalCamera && localVideoRef.current && mediaStreamRef.current) {
      localVideoRef.current.srcObject = mediaStreamRef.current;
    }
  }, [isCamOff, hasPhysicalCamera]);

  // Auto-scroll del chat lateral
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [callMessages, liveInterimTranscript]);

  if (!activeCallMeeting) return null;

  // Controles de cámara y micrófono
  const handleToggleMic = () => {
    if (!hasPhysicalMic || micUnavailable) {
      setMediaNotice(
        'No se detectó un micrófono de entrada. Usa el chat de la sala para conversar y escuchar al Gemelo por los altavoces.'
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
      setTwinCallState('idle');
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

  // Enviar mensaje libre (escrito o por voz) a Groq mediante gemeloService.js
  const sendInteractionToTwin = async (rawText, viaVoice = false) => {
    const trimmed = (rawText || '').trim();
    if (!trimmed || twinCallState === 'thinking') return;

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

    const historyForModel = callMessages
      .filter((m) => (m.senderType === 'user' || m.senderType === 'twin') && !m.isWelcome)
      .map((m) => ({
        role: m.senderType === 'twin' ? 'twin' : 'user',
        senderName: m.senderName,
        text: m.text,
      }));

    setCallMessages((prev) => [...prev, userMsg]);
    setLiveInterimTranscript('');

    // Si el motor IA está en respaldo manual (Prueba Funcional #7), solo asentar en bitácora
    if (!activeTwinMember || !twinAiEnabled) {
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

    setTwinCallState('thinking');
    stopSpeaking();

    const originSiteKey = activeUser.baseCity.toLowerCase().includes('tokio')
      ? 'tokio'
      : activeUser.baseCity.toLowerCase().includes('berl')
      ? 'berlin'
      : 'guadalajara';

    const result = await queryGemeloAssistant({
      speaker: activeUser,
      originSite: originSiteKey,
      rawText: trimmed,
      activeUser: activeTwinMember,
      userReport: userReports[activeTwinMember.id],
      conversationHistory: historyForModel,
      callMode: true,
    });

    if (isClosingRef.current) return;

    const textoRespuesta = result.textoRespuesta || result.gemeloResponseText;
    const esSolicitudCambio = Boolean(result.esSolicitudCambio);
    const solicitudDetalle = result.solicitudDetalle || null;
    const nivelRiesgo = result.nivelRiesgo || 'VERDE';
    const structured = result.structuredOutput;

    const twinMsg = {
      id: `call-t-${Date.now()}`,
      senderType: 'twin',
      senderName: `Gemelo de ${activeTwinMember.name}`,
      senderSite: activeTwinMember.baseCity,
      text: textoRespuesta,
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

    setSessionInteractions((prev) => [
      ...prev,
      {
        speakerName: activeUser.name,
        representedName: activeTwinMember.name,
        rawText: trimmed,
        twinReply: textoRespuesta,
        esSolicitudCambio,
        solicitudDetalle,
        nivelRiesgo,
        intencion: structured.intencion,
        resumenMinuta: structured.resumenMinuta,
      },
    ]);

    // Si esSolicitudCambio === true, registrar de inmediato en SyncContext para Solicitudes y Aprobaciones
    if (esSolicitudCambio && result.generatedRequest) {
      const enrichedReq = {
        ...result.generatedRequest,
        representedId: activeTwinMember.id,
        representedName: activeTwinMember.name,
      };
      addSuggestedRequest(enrichedReq);
      setCapturedRequests((prev) => [enrichedReq, ...prev]);
    }

    // Reproducir voz del Gemelo por los altavoces (speechSynthesis) incluso si no hay micrófono de entrada
    if (!twinAudioMuted && speechSynthSupported && textoRespuesta) {
      setTwinCallState('speaking');
      speakGemeloMessage(textoRespuesta, {
        onStart: () => {
          if (!isClosingRef.current) setTwinCallState('speaking');
        },
        onEnd: () => {
          if (!isClosingRef.current) setTwinCallState('idle');
        },
      });
    } else {
      setTwinCallState('idle');
    }
  };

  // Botón "Hablar al Gemelo" con Web Speech API (es-MX)
  const handleTalkToTwin = () => {
    if (!activeTwinMember || !twinAiEnabled) return;

    if (micUnavailable || !hasPhysicalMic) {
      setMediaNotice(
        'Micrófono no disponible. Escribe tu mensaje o selecciona una intervención sugerida; la voz del Gemelo se escuchará por tus altavoces.'
      );
      return;
    }

    if (isSpeechDictating) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      setIsSpeechDictating(false);
      setTwinCallState('idle');
      return;
    }

    if (isMicMuted) {
      handleToggleMic();
    }

    stopSpeaking();
    latestTranscriptRef.current = '';
    setLiveInterimTranscript('');

    const session = startVoiceRecognition({
      onStart: () => {
        setIsSpeechDictating(true);
        setTwinCallState('listening');
      },
      onResult: (transcript, isFinal) => {
        latestTranscriptRef.current = transcript;
        setLiveInterimTranscript(transcript);
        if (isFinal && transcript.trim()) {
          const finalMsg = transcript.trim();
          latestTranscriptRef.current = '';
          setIsSpeechDictating(false);
          sendInteractionToTwin(finalMsg, true);
        }
      },
      onEnd: () => {
        setIsSpeechDictating(false);
        const leftover = latestTranscriptRef.current.trim();
        if (leftover) {
          latestTranscriptRef.current = '';
          sendInteractionToTwin(leftover, true);
        } else {
          setTwinCallState((prev) => (prev === 'listening' ? 'idle' : prev));
        }
      },
      onError: (errMsg) => {
        setIsSpeechDictating(false);
        setTwinCallState('idle');
        setMediaNotice(errMsg);
      },
    });

    recognitionRef.current = session;
  };

  const handleChatSubmit = (e) => {
    e.preventDefault();
    if (!chatInput.trim() || twinCallState === 'thinking') return;
    const text = chatInput.trim();
    setChatInput('');
    sendInteractionToTwin(text, false);
  };

  // Finalizar llamada: apagar tracks con track.stop() y generar minuta automática
  const handleEndCall = () => {
    isClosingRef.current = true;
    stopAllMediaHardware();

    const durationSeconds = Math.max(
      15,
      Math.round((Date.now() - callStartedAtRef.current) / 1000)
    );

    const activeTwinsForMinute = activeTwinMember
      ? Array.from(
          new Map([...delegatedTwins, activeTwinMember].map((m) => [m.id, m])).values()
        )
      : delegatedTwins;

    finalizeLiveCallSession({
      meetingTitle: activeCallMeeting.title,
      twinMembers: activeTwinsForMinute,
      interactions: sessionInteractions,
      capturedRequests,
      durationSeconds,
    });
  };

  const twinStatusBadge = {
    idle: {
      label: 'En línea • Escuchando',
      dotClass: 'bg-emerald-400',
      pillClass: 'bg-slate-800/90 text-emerald-300 border-emerald-500/40',
    },
    listening: {
      label: 'Escuchando voz...',
      dotClass: 'bg-amber-400 animate-ping',
      pillClass: 'bg-amber-950/90 text-amber-300 border-amber-400/60',
    },
    thinking: {
      label: 'Procesando respuesta...',
      dotClass: 'bg-indigo-400 animate-pulse',
      pillClass: 'bg-indigo-950/90 text-indigo-200 border-indigo-400/60',
    },
    speaking: {
      label: 'Hablando por altavoces...',
      dotClass: 'bg-cyan-400 animate-pulse',
      pillClass: 'bg-cyan-950/90 text-cyan-200 border-cyan-400/60',
    },
  }[twinCallState];

  const isLocalSpeaking =
    !isMicMuted && hasPhysicalMic && (userVoiceLevel > 14 || isSpeechDictating);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      {/* Barra Superior de la Sala de Videollamada (Sin reloj visible por regla Anti-Ansiedad) */}
      <header className="h-16 shrink-0 px-6 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between">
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
              Sede convocante: {activeCallMeeting.site || activeUser.baseCity} • Agenda 24h verificada
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2.5 shrink-0">
          <div className="hidden md:flex items-center space-x-1.5 text-[11px] text-slate-400 bg-slate-800/80 border border-slate-700 px-3 py-1.5 rounded-lg">
            <EyeOff className="w-3.5 h-3.5 text-indigo-400" />
            <span>Sin reloj visible • Confirmación humana obligatoria</span>
          </div>

          {capturedRequests.length > 0 && (
            <div className="flex items-center space-x-1.5 text-[11px] font-bold bg-rose-500/15 border border-rose-500/40 text-rose-200 px-3 py-1.5 rounded-lg">
              <ShieldCheck className="w-3.5 h-3.5 text-rose-400" />
              <span>{capturedRequests.length} cambio(s) en Solicitudes y Aprobaciones</span>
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

      {/* Cuerpo Principal: Cuadrícula de Participantes + Panel Lateral de Chat */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Cuadrícula de Video / Avatares */}
        <div className="flex-1 p-4 md:p-6 overflow-y-auto flex flex-col justify-center">
          <div
            className={`grid gap-5 max-w-6xl w-full mx-auto ${
              activeTwinMember ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 max-w-3xl'
            }`}
          >
            {/* TARJETA 1: Usuario Local */}
            <div
              className={`relative rounded-2xl overflow-hidden bg-slate-900 border-2 transition-all aspect-video flex flex-col items-center justify-center shadow-2xl ${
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
                <div className="flex flex-col items-center justify-center space-y-4 p-6 text-center">
                  <div className="relative flex items-center justify-center">
                    {isLocalSpeaking && (
                      <>
                        <span
                          className="absolute rounded-full bg-emerald-500/20 animate-ping"
                          style={{
                            width: `${96 + Math.min(48, userVoiceLevel * 0.5)}px`,
                            height: `${96 + Math.min(48, userVoiceLevel * 0.5)}px`,
                          }}
                        />
                        <span
                          className="absolute rounded-full border-2 border-emerald-400/50 transition-all duration-75"
                          style={{
                            width: `${88 + Math.min(36, userVoiceLevel * 0.4)}px`,
                            height: `${88 + Math.min(36, userVoiceLevel * 0.4)}px`,
                          }}
                        />
                      </>
                    )}
                    <div
                      className={`relative w-20 h-20 rounded-full ${activeUser.avatarColor} text-white font-black text-2xl flex items-center justify-center shadow-xl ring-4 ring-slate-800`}
                    >
                      {activeUser.avatarInitials}
                    </div>
                  </div>

                  {/* Onda de voz en vivo del micrófono */}
                  <div className="flex items-end justify-center space-x-1 h-7">
                    {[0.45, 0.75, 1, 0.8, 0.5, 0.9, 0.6].map((factor, idx) => {
                      const activeLevel =
                        isMicMuted || !hasPhysicalMic
                          ? 4
                          : Math.max(
                              5,
                              Math.min(
                                28,
                                Math.round(
                                  (userVoiceLevel || (isSpeechDictating ? 45 : 4)) *
                                    0.28 *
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

                  <p className="text-[11px] text-slate-400 max-w-xs">
                    {micUnavailable || !hasPhysicalMic
                      ? 'Sin micrófono de entrada • Chat escrito y altavoces activos'
                      : isMicMuted
                      ? 'Micrófono silenciado'
                      : 'Micrófono activo • Habla o usa el chat lateral'}
                  </p>
                </div>
              )}

              {/* Etiquetas superpuestas del usuario local */}
              <div className="absolute top-3 left-3 flex items-center space-x-2">
                <span className="bg-slate-950/80 backdrop-blur-md text-white text-[11px] font-bold px-2.5 py-1 rounded-lg border border-slate-700/80">
                  Tú • {activeUser.baseCity}
                </span>
                {micUnavailable && (
                  <span className="bg-amber-950/85 backdrop-blur-md text-amber-200 text-[10px] font-semibold px-2 py-1 rounded-lg border border-amber-500/40">
                    Micrófono no detectado
                  </span>
                )}
              </div>

              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                <div className="bg-slate-950/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-800 flex items-center space-x-2">
                  <span className="text-xs font-bold text-white">{activeUser.name}</span>
                  <span className="text-[10px] text-slate-400 hidden sm:inline">
                    ({activeUser.role})
                  </span>
                </div>

                <div className="flex items-center space-x-1.5">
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

            {/* TARJETA 2: Gemelo de Sincronía (IA) */}
            {activeTwinMember && (
              <div
                className={`relative rounded-2xl overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950/60 to-slate-900 border-2 transition-all aspect-video flex flex-col items-center justify-center shadow-2xl p-6 ${
                  twinCallState === 'speaking'
                    ? 'border-cyan-400 ring-4 ring-cyan-500/25'
                    : twinCallState === 'listening'
                    ? 'border-amber-400 ring-4 ring-amber-500/20'
                    : twinCallState === 'thinking'
                    ? 'border-indigo-400 ring-4 ring-indigo-500/20'
                    : 'border-indigo-500/40'
                }`}
              >
                {/* Badge superior: Gemelo de Sincronía (IA) + Estado dinámico */}
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-1.5 bg-indigo-600/90 backdrop-blur-md text-white text-[11px] font-bold px-2.5 py-1 rounded-lg shadow-sm border border-indigo-400/50">
                    <Bot className="w-3.5 h-3.5" />
                    <span>Gemelo de Sincronía (IA)</span>
                  </div>

                  <div
                    className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${twinStatusBadge.pillClass}`}
                  >
                    <span className={`w-2 h-2 rounded-full ${twinStatusBadge.dotClass}`} />
                    <span>{twinStatusBadge.label}</span>
                  </div>
                </div>

                {/* Avatar Central del Gemelo */}
                <div className="relative flex items-center justify-center mt-4">
                  {twinCallState === 'speaking' && (
                    <>
                      <span className="absolute w-28 h-28 rounded-full bg-cyan-400/15 animate-ping" />
                      <span className="absolute w-24 h-24 rounded-full border-2 border-cyan-400/60 animate-pulse" />
                    </>
                  )}
                  {twinCallState === 'thinking' && (
                    <span className="absolute w-24 h-24 rounded-full border-2 border-dashed border-indigo-400 animate-spin" />
                  )}
                  <div
                    className={`relative w-20 h-20 rounded-full ${activeTwinMember.avatarColor} text-white font-black text-2xl flex items-center justify-center shadow-xl ring-4 ring-indigo-500/40`}
                  >
                    {activeTwinMember.avatarInitials}
                    <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-indigo-600 border-2 border-slate-900 flex items-center justify-center">
                      <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                    </span>
                  </div>
                </div>

                {/* Ecualizador de audio visual animado cuando emite respuesta */}
                <div className="mt-5 flex items-center justify-center space-x-1.5 h-9">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((barIdx) => {
                    const speakingHeights = [14, 28, 20, 34, 26, 32, 18, 26, 12];
                    const listeningHeights = [10, 16, 12, 18, 14, 16, 12, 14, 10];
                    const heightPx =
                      twinCallState === 'speaking'
                        ? speakingHeights[barIdx]
                        : twinCallState === 'listening'
                        ? listeningHeights[barIdx]
                        : twinCallState === 'thinking'
                        ? 12
                        : 5;

                    return (
                      <span
                        key={barIdx}
                        className={`w-1.5 rounded-full transition-all duration-150 ${
                          twinCallState === 'speaking'
                            ? 'bg-cyan-400 animate-bounce'
                            : twinCallState === 'listening'
                            ? 'bg-amber-400 animate-pulse'
                            : twinCallState === 'thinking'
                            ? 'bg-indigo-400 animate-pulse'
                            : 'bg-slate-700'
                        }`}
                        style={{
                          height: `${heightPx}px`,
                          animationDelay: `${barIdx * 90}ms`,
                          animationDuration: twinCallState === 'speaking' ? '550ms' : '900ms',
                        }}
                      />
                    );
                  })}
                </div>

                {/* Transcripción en vivo cuando el usuario habla */}
                {liveInterimTranscript ? (
                  <p className="mt-2 text-xs text-amber-200 italic line-clamp-1 max-w-md text-center px-3">
                    "{liveInterimTranscript}..."
                  </p>
                ) : (
                  <p className="mt-2 text-[11px] text-indigo-200/80 text-center">
                    {activeTwinMember.role} • Sede {activeTwinMember.baseCity}
                  </p>
                )}

                {/* Pie de tarjeta del Gemelo */}
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                  <div className="bg-slate-950/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-indigo-500/30 flex items-center space-x-2 min-w-0">
                    <span className="text-xs font-bold text-white truncate">
                      Gemelo de {activeTwinMember.name}
                    </span>
                    <span className="text-[10px] text-indigo-300 shrink-0">
                      ({activeTwinMember.baseCity})
                    </span>
                  </div>

                  <div className="flex items-center space-x-1.5">
                    {selectableTwins.length > 1 && (
                      <select
                        value={activeTwinMember.id}
                        onChange={(e) => setSelectedTwinId(e.target.value)}
                        className="bg-slate-950/90 border border-indigo-500/40 text-indigo-200 text-[10px] font-bold rounded-lg px-2 py-1 focus:ring-1 focus:ring-indigo-400"
                        title="Seleccionar integrante representado por su Gemelo"
                      >
                        {selectableTwins.map((t) => (
                          <option key={t.id} value={t.id}>
                            Gemelo: {t.name} ({t.baseCity})
                          </option>
                        ))}
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        const next = !twinAudioMuted;
                        setTwinAudioMuted(next);
                        if (next) {
                          stopSpeaking();
                          if (twinCallState === 'speaking') setTwinCallState('idle');
                        }
                      }}
                      className={`p-1.5 rounded-lg border transition-colors ${
                        twinAudioMuted
                          ? 'bg-rose-950/90 border-rose-700 text-rose-300'
                          : 'bg-slate-950/80 border-indigo-500/40 text-cyan-300 hover:bg-slate-800'
                      }`}
                      title={
                        twinAudioMuted
                          ? 'Activar voz del Gemelo en altavoces'
                          : 'Silenciar voz del Gemelo en altavoces'
                      }
                    >
                      {twinAudioMuted ? (
                        <VolumeX className="w-3.5 h-3.5" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Panel Lateral Integrado: Chat Conversacional en Vivo + Intervenciones Sugeridas */}
        <aside className="w-full lg:w-[26rem] bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-800 flex flex-col h-80 lg:h-auto shrink-0">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <MessageSquare className="w-4 h-4 text-sky-400" />
              <h3 className="text-xs font-bold text-white">
                Chat y Transcripción de la Llamada
              </h3>
            </div>
            <span className="text-[10px] text-slate-400 font-mono">
              Llama 3.3 70B • Voz es-MX
            </span>
          </div>

          {/* Historial de Mensajes del Chat */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
            {callMessages.map((msg) => {
              if (msg.senderType === 'system') {
                return (
                  <div
                    key={msg.id}
                    className="p-2.5 rounded-xl bg-slate-800/70 border border-slate-700 text-[11px] text-slate-300"
                  >
                    {msg.text}
                  </div>
                );
              }

              const isUser = msg.senderType === 'user';
              const isChangeRequest = Boolean(msg.esSolicitudCambio) || msg.intencion === 'solicitud_cambio';

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col space-y-1 ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center space-x-1.5 text-[10px] text-slate-400">
                    <span className="font-bold text-slate-300">{msg.senderName}</span>
                    <span>•</span>
                    <span>{msg.timestamp}</span>
                    {msg.viaVoice && (
                      <span className="text-emerald-400 font-semibold">(Voz)</span>
                    )}
                  </div>

                  <div
                    className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 leading-relaxed transition-colors ${
                      isUser
                        ? 'bg-slate-800 border border-slate-700 text-slate-100 rounded-br-sm'
                        : isChangeRequest
                        ? 'bg-rose-950/90 border border-rose-500/70 text-rose-50 rounded-bl-sm shadow-sm'
                        : 'bg-blue-950/85 border border-blue-500/50 text-blue-50 rounded-bl-sm shadow-sm'
                    }`}
                  >
                    <p className="text-xs whitespace-pre-line">{msg.text}</p>

                    {!isUser && isChangeRequest && (
                      <div className="mt-2 pt-2 border-t border-rose-500/35 space-y-1 text-[10px]">
                        {msg.solicitudDetalle && (
                          <p className="text-rose-200 font-medium">
                            <span className="font-bold text-rose-300">Cambio detectado:</span>{' '}
                            {msg.solicitudDetalle}
                          </p>
                        )}
                        <div className="flex items-center justify-between text-rose-300 font-semibold">
                          <span className="flex items-center space-x-1">
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            <span>Enviado a Solicitudes y Aprobaciones</span>
                          </span>
                          {msg.nivelRiesgo && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-500/25 border border-rose-400/40 text-[9px] uppercase tracking-wider">
                              {msg.nivelRiesgo}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {twinCallState === 'thinking' && activeTwinMember && (
              <div className="flex flex-col items-start space-y-1">
                <span className="text-[10px] text-slate-400 font-semibold">
                  Gemelo de {activeTwinMember.name}
                </span>
                <div className="rounded-2xl rounded-bl-sm px-3.5 py-2 bg-blue-950/50 border border-blue-500/30 text-blue-200 text-[11px] flex items-center space-x-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-bounce" />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-bounce"
                    style={{ animationDelay: '150ms' }}
                  />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-bounce"
                    style={{ animationDelay: '300ms' }}
                  />
                  <span className="ml-1 text-[10px] text-blue-300">Redactando respuesta...</span>
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Barra discreta de "Intervenciones sugeridas" */}
          {activeTwinMember && twinAiEnabled && (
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
                {SUGGESTED_CALL_INTERVENTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={twinCallState === 'thinking'}
                    onClick={() => sendInteractionToTwin(suggestion, false)}
                    className="text-[11px] text-left bg-slate-800/90 hover:bg-slate-700/90 disabled:opacity-40 border border-slate-700 hover:border-blue-500/50 text-slate-200 px-2.5 py-1 rounded-lg transition-colors leading-snug"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Campo de texto libre 100% operativo */}
          <form
            onSubmit={handleChatSubmit}
            className="p-3 border-t border-slate-800 bg-slate-950/70 flex items-center space-x-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={
                activeTwinMember
                  ? `Escribe cualquier mensaje al Gemelo de ${activeTwinMember.name.split(' ')[0]}...`
                  : 'Escribe una nota para la minuta...'
              }
              className="flex-1 bg-slate-800 border border-slate-700 text-white placeholder-slate-400 text-xs rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={!chatInput.trim() || twinCallState === 'thinking'}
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
          {/* 1. Botón Silenciar / Activar Micrófono */}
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

          {/* 2. Botón Encender / Apagar Cámara */}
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

          {/* 3. Botón "Hablar al Gemelo" (Web Speech API es-MX) */}
          {activeTwinMember && twinAiEnabled && (
            <button
              type="button"
              onClick={handleTalkToTwin}
              disabled={!speechRecSupported || micUnavailable || !hasPhysicalMic || twinCallState === 'thinking'}
              title={
                micUnavailable || !hasPhysicalMic
                  ? 'Micrófono no disponible; envía tu mensaje por el chat y escucha al Gemelo en tus altavoces'
                  : speechRecSupported
                  ? `Hablar en vivo con el Gemelo de ${activeTwinMember.name}`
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
                  : `Hablar al Gemelo de ${activeTwinMember.name.split(' ')[0]}`}
              </span>
            </button>
          )}

          {/* 4. Botón Finalizar Llamada (apaga tracks y genera minuta automática) */}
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
