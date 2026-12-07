/**
 * Utilidades Nativas de Voz y Dictado (Web Speech API) — SYNC 2030
 * Sin dependencias externas. Compatible con navegadores Chromium, Edge y Safari.
 */

const VOICE_PREF_STORAGE_KEY = 'sync2030_twin_voice_enabled';

/**
 * Verifica si el navegador soporta reconocimiento de voz nativo
 */
export function isSpeechRecognitionSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/**
 * Verifica si el navegador soporta síntesis de voz nativa
 */
export function isSpeechSynthesisSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean('speechSynthesis' in window && window.SpeechSynthesisUtterance);
}

/**
 * Obtiene y persiste la preferencia de voz del Gemelo
 */
export function getSavedVoicePreference() {
  if (typeof window === 'undefined') return true;
  try {
    const saved = localStorage.getItem(VOICE_PREF_STORAGE_KEY);
    if (saved === null) return true;
    return saved === 'true';
  } catch {
    return true;
  }
}

export function saveVoicePreference(enabled) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(VOICE_PREF_STORAGE_KEY, String(Boolean(enabled)));
  } catch {
    // Silencioso en caso de restricción de almacenamiento
  }
}

/**
 * Crea e inicia una sesión de dictado por voz en español (es-MX)
 * @param {Object} handlers
 * @param {(text: string, isFinal: boolean) => void} handlers.onResult
 * @param {() => void} [handlers.onStart]
 * @param {() => void} [handlers.onEnd]
 * @param {(errorMsg: string) => void} [handlers.onError]
 * @returns {{ stop: () => void } | null}
 */
export function startVoiceRecognition({ onResult, onStart, onEnd, onError } = {}) {
  if (!isSpeechRecognitionSupported()) {
    if (onError) {
      onError('El dictado por voz no está disponible en este navegador.');
    }
    return null;
  }

  const SpeechRecognitionImpl = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = new SpeechRecognitionImpl();

  recognition.lang = 'es-MX';
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    if (onStart) onStart();
  };

  recognition.onresult = (event) => {
    let interimTranscript = '';
    let finalTranscript = '';

    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const segment = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finalTranscript += segment;
      } else {
        interimTranscript += segment;
      }
    }

    const combined = (finalTranscript || interimTranscript).trim();
    if (combined && onResult) {
      onResult(combined, Boolean(finalTranscript));
    }
  };

  recognition.onerror = (event) => {
    if (event.error === 'aborted' || event.error === 'no-speech') {
      if (onEnd) onEnd();
      return;
    }
    const friendlyMessage =
      event.error === 'not-allowed'
        ? 'Permiso de micrófono denegado. Habilita el acceso al micrófono en el navegador.'
        : 'No fue posible capturar el audio. Puedes intentar de nuevo o escribir el mensaje.';
    if (onError) onError(friendlyMessage);
  };

  recognition.onend = () => {
    if (onEnd) onEnd();
  };

  try {
    recognition.start();
  } catch {
    if (onEnd) onEnd();
    return null;
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Ignorar si ya concluyó
      }
    },
  };
}

/**
 * Selecciona la voz en español más natural disponible en el sistema operativo/navegador
 */
function selectBestSpanishVoice() {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length === 0) return null;

  const esMxNatural = voices.find(
    (v) => v.lang && v.lang.toLowerCase().startsWith('es-mx') && /natural|neural|google|microsoft|paulina|dalia|jorge/i.test(v.name)
  );
  if (esMxNatural) return esMxNatural;

  const esMx = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('es-mx'));
  if (esMx) return esMx;

  const esLatamOrEs = voices.find(
    (v) => v.lang && v.lang.toLowerCase().startsWith('es') && /natural|neural|google|microsoft/i.test(v.name)
  );
  if (esLatamOrEs) return esLatamOrEs;

  return voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('es')) || null;
}

/**
 * Detiene inmediatamente cualquier lectura en voz alta activa
 */
export function stopSpeaking() {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Silencioso
  }
}

/**
 * Lee en voz alta el mensaje del Gemelo con modulación clara y natural
 * @param {string} text
 * @param {Object} [callbacks]
 * @param {() => void} [callbacks.onStart]
 * @param {() => void} [callbacks.onEnd]
 */
export function speakGemeloMessage(text, { onStart, onEnd } = {}) {
  if (!isSpeechSynthesisSupported() || !text || !text.trim()) {
    if (onEnd) onEnd();
    return;
  }

  stopSpeaking();

  const cleanText = text.replace(/[*#_`~]/g, '').trim();
  const utterance = new window.SpeechSynthesisUtterance(cleanText);
  utterance.lang = 'es-MX';
  utterance.rate = 1.02;
  utterance.pitch = 1.0;
  utterance.volume = 1.0;

  const chosenVoice = selectBestSpanishVoice();
  if (chosenVoice) {
    utterance.voice = chosenVoice;
    utterance.lang = chosenVoice.lang || 'es-MX';
  }

  utterance.onstart = () => {
    if (onStart) onStart();
  };

  utterance.onend = () => {
    if (onEnd) onEnd();
  };

  utterance.onerror = () => {
    if (onEnd) onEnd();
  };

  try {
    // Algunos navegadores cargan las voces de forma asíncrona la primera vez
    if ((window.speechSynthesis.getVoices() || []).length === 0) {
      window.speechSynthesis.onvoiceschanged = () => {
        const loadedVoice = selectBestSpanishVoice();
        if (loadedVoice) {
          utterance.voice = loadedVoice;
          utterance.lang = loadedVoice.lang || 'es-MX';
        }
      };
    }
    window.speechSynthesis.speak(utterance);
  } catch {
    if (onEnd) onEnd();
  }
}
