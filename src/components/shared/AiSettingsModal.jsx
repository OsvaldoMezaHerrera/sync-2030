import React, { useState, useEffect } from 'react';
import { useSync } from '../../context/SyncContext';
import { KeyRound, ShieldCheck, CheckCircle2, Trash2, Eye, EyeOff, Cpu, X } from 'lucide-react';

export default function AiSettingsModal({ isOpen, onClose }) {
  const { aiStatus, updateAiApiKey, removeCustomAiApiKey } = useSync();
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (isOpen) {
      setApiKeyInput('');
      setShowSecret(false);
      setSavedNotice('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = (e) => {
    e.preventDefault();
    if (!apiKeyInput.trim()) return;
    updateAiApiKey(apiKeyInput.trim());
    setApiKeyInput('');
    setSavedNotice('Credencial guardada localmente. Motor Groq vinculado.');
    setTimeout(() => {
      setSavedNotice('');
      onClose();
    }, 1300);
  };

  const handleClearLocal = () => {
    removeCustomAiApiKey();
    setApiKeyInput('');
    setSavedNotice(
      aiStatus.hasEnvKey
        ? 'Credencial personalizada eliminada. Usando credencial de entorno.'
        : 'Credencial eliminada. Respaldo contextual local activo.'
    );
    setTimeout(() => setSavedNotice(''), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 text-xs">
        {/* Cabecera */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center">
              <Cpu className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">
                Motor de Inteligencia del Gemelo
              </h3>
              <p className="text-[11px] text-slate-500">
                Configuración de credencial Groq y continuidad local
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Cerrar ajustes de IA"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Estado actual de conexión */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-700">Estado de enlace:</span>
            {aiStatus.hasKey ? (
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[11px]">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                <span>Groq Cloud Conectado</span>
              </span>
            ) : (
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300 font-bold text-[11px]">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                <span>Motor Local Contextual</span>
              </span>
            )}
          </div>

          <div className="text-[11px] text-slate-600 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Modelo principal:</span>
              <span className="font-mono font-semibold text-slate-800">{aiStatus.primaryModel}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Respaldo automático:</span>
              <span className="font-mono text-slate-600">{aiStatus.fallbackModel} · Local</span>
            </div>
            {aiStatus.hasKey && (
              <div className="flex items-center justify-between pt-1 border-t border-slate-200/70">
                <span className="text-slate-500">Origen de credencial:</span>
                <span className="font-semibold text-indigo-700">
                  {aiStatus.source === 'local'
                    ? `Navegador (${aiStatus.maskedKey})`
                    : `Entorno (${aiStatus.maskedKey})`}
                </span>
              </div>
            )}
          </div>
        </div>

        {savedNotice && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}

        {/* Formulario para actualizar o reemplazar la API Key */}
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              {aiStatus.hasKey ? 'Actualizar credencial de API (Groq):' : 'Configurar credencial de API (Groq):'}
            </label>
            <div className="relative flex items-center">
              <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type={showSecret ? 'text' : 'password'}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="gsk_..."
                autoComplete="off"
                className="w-full pl-8 pr-9 py-2 rounded-xl border border-slate-300 bg-white focus:ring-1 focus:ring-indigo-500 font-mono text-xs text-slate-800"
              />
              <button
                type="button"
                onClick={() => setShowSecret((prev) => !prev)}
                className="absolute right-2.5 text-slate-400 hover:text-slate-700"
                title={showSecret ? 'Ocultar clave' : 'Mostrar clave'}
              >
                {showSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
              Se almacena únicamente en este dispositivo (<code className="text-slate-700">localStorage</code>). Si se omite o no hay conexión, SYNC 2030 opera con su motor contextual local sin interrupciones.
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            {aiStatus.hasLocalKey ? (
              <button
                type="button"
                onClick={handleClearLocal}
                className="inline-flex items-center space-x-1 text-rose-600 hover:text-rose-700 font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Quitar clave local</span>
              </button>
            ) : (
              <span className="inline-flex items-center space-x-1 text-[11px] text-slate-400">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                <span>Política de Solo Lectura activa</span>
              </span>
            )}

            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold"
              >
                Cerrar
              </button>
              <button
                type="submit"
                disabled={!apiKeyInput.trim()}
                className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold transition-colors shadow-xs"
              >
                Guardar clave
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
