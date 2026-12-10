import React, { useRef, useState } from 'react';
import {
  X,
  Volume2,
  Guitar,
  Sliders,
  Camera,
  ShieldCheck,
  Zap,
  Eye,
  Check,
  Sun,
  Moon,
  Contrast,
  Speech,
  Radio,
  Vibrate,
  Play,
  Mic,
  MicOff,
  Sparkles,
} from 'lucide-react';
import { INSTRUMENTS } from '../services/instrumentConfig';
import { COLOR_BLIND_MODES, COLOR_BLIND_MODE_ORDER } from '../services/colorBlindConfig';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { getSavedClientGeminiKey, saveClientGeminiKey } from '../services/aiVoiceAssistant';

export function SettingsPanel({
  isOpen,
  onClose,
  settings = {},
  onSettingsChange,
  availableCameras = [],
  currentCameraId = '',
  onCameraChange,
  onTestAccessibilityAudio,
  voiceCommandsState = null,
  className = '',
}) {
  const dialogRef = useRef(null);
  useFocusTrap(isOpen, dialogRef, onClose);
  const [geminiKeyInput, setGeminiKeyInput] = useState(() => getSavedClientGeminiKey());
  const [geminiKeySavedMsg, setGeminiKeySavedMsg] = useState('');

  if (!isOpen) return null;

  const currentInst = settings.instrument || 'acoustic';
  const volume = settings.volume !== undefined ? settings.volume : 0.85;
  const sensitivity = settings.strumSensitivity !== undefined ? settings.strumSensitivity : 1.0;
  const colorBlindMode = settings.colorBlindMode || 'standard';
  const currentTheme = settings.theme || 'dark';
  const lowVisionMode = Boolean(settings.lowVisionMode);
  const lowVisionDimmer =
    typeof settings.lowVisionDimmer === 'number' ? settings.lowVisionDimmer : 0.82;
  const voiceGuidance = Boolean(settings.voiceGuidance);
  const audioCues = Boolean(settings.audioCues);
  const hapticFeedback = settings.hapticFeedback !== undefined ? Boolean(settings.hapticFeedback) : true;
  const voiceRate = typeof settings.voiceRate === 'number' ? settings.voiceRate : 1.05;
  const voiceCommandsEnabled = Boolean(settings.voiceCommandsEnabled);
  const isVoiceCmdSupported = voiceCommandsState?.isSupported ?? true;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
    >
      <div
        ref={dialogRef}
        className={`glass-panel w-full max-w-lg p-6 border border-white/15 shadow-2xl relative max-h-[90vh] overflow-y-auto ${className}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-5">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-crimson" aria-hidden="true" />
            <h2 id="settings-modal-title" className="text-lg font-bold text-white tracking-wide">
              ARmonize Settings
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Settings"
            className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-6">
          {/* Low Vision / Legally Blind Mode (WCAG AAA Inclusivity Preset) */}
          <section aria-labelledby="low-vision-heading">
            <div className="flex items-center justify-between mb-2">
              <label
                id="low-vision-heading"
                className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5"
              >
                <Contrast className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                Low Vision / Legally Blind Mode
              </label>
              <span
                className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                  lowVisionMode
                    ? 'bg-crimson text-on-accent border-crimson'
                    : 'bg-white/5 text-zinc-400 border-white/15'
                }`}
              >
                {lowVisionMode ? 'ACTIVE • AAA' : 'OFF'}
              </span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={lowVisionMode}
              onClick={() => onSettingsChange({ lowVisionMode: !lowVisionMode })}
              className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-xl border text-left transition-all ${
                lowVisionMode
                  ? 'bg-crimson/20 border-crimson text-white shadow-lg shadow-crimson/30'
                  : 'bg-white/5 border-white/15 text-zinc-200 hover:bg-white/10'
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold flex items-center gap-2">
                  <span>{lowVisionMode ? 'Low Vision Mode Enabled' : 'Enable Low Vision Mode'}</span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-1 leading-snug">
                  High-contrast Yellow/Black UI (15.8:1), dimmed camera background, 3× thicker AR strings, giant chord HUD, and oversized touch buttons. Shortcut: <kbd className="font-mono px-1 py-0.5 rounded bg-white/10 text-zinc-200">L</kbd>
                </p>
              </div>
              <div
                aria-hidden="true"
                className={`w-12 h-7 rounded-full p-1 transition-colors flex-shrink-0 border ${
                  lowVisionMode
                    ? 'bg-crimson border-crimson'
                    : 'bg-white/10 border-white/20'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full transition-transform ${
                    lowVisionMode
                      ? 'translate-x-5 bg-black'
                      : 'translate-x-0 bg-zinc-300'
                  }`}
                />
              </div>
            </button>

            {lowVisionMode && (
              <div className="mt-3 p-3 rounded-xl bg-black border-2 border-crimson/70 space-y-2">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="low-vision-dimmer-slider"
                    className="text-xs font-bold text-white uppercase tracking-wider"
                  >
                    AR Camera Background Dimmer
                  </label>
                  <span className="text-xs font-mono font-bold text-crimson">
                    {Math.round(lowVisionDimmer * 100)}%
                  </span>
                </div>
                <input
                  id="low-vision-dimmer-slider"
                  type="range"
                  min="0.4"
                  max="0.95"
                  step="0.05"
                  value={lowVisionDimmer}
                  onChange={(e) =>
                    onSettingsChange({ lowVisionDimmer: parseFloat(e.target.value) })
                  }
                  className="w-full accent-crimson cursor-pointer bg-white/20 rounded-lg h-3"
                />
                <p className="text-[11px] text-zinc-300 leading-snug">
                  Higher values darken room clutter behind the guitar so the bright strings, strum zone, and hand beacons stand out clearly.
                </p>
              </div>
            )}
          </section>

          {/* Audio & Haptic Accessibility Guidance (Phase 2 Non-Visual HCI) */}
          <section aria-labelledby="audio-guidance-heading">
            <div className="flex items-center justify-between mb-2">
              <label
                id="audio-guidance-heading"
                className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5"
              >
                <Radio className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                Voice, Audio Radar &amp; Haptics
              </label>
              {(voiceGuidance || audioCues) && (
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/40">
                  AUDIO ASSIST ON
                </span>
              )}
            </div>

            <div className="space-y-2">
              {/* Spoken Voice Guidance */}
              <button
                type="button"
                role="switch"
                aria-checked={voiceGuidance}
                onClick={() => onSettingsChange({ voiceGuidance: !voiceGuidance })}
                className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-all ${
                  voiceGuidance
                    ? 'bg-crimson/20 border-crimson text-white'
                    : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <Speech className="w-4 h-4 text-crimson shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold">
                      Spoken Voice Guidance <span className="font-mono text-[10px] opacity-75">(Key: V)</span>
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                      Speaks chord changes, step-back/closer alignment, room lighting warnings, and strum-ready cues.
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase px-2 py-1 rounded-md bg-white/10 shrink-0">
                  {voiceGuidance ? 'ON' : 'OFF'}
                </span>
              </button>

              {/* Voice Speaking Speed Slider (shown when Voice Guidance is ON) */}
              {voiceGuidance && (
                <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="voice-rate-slider"
                      className="text-[11px] font-semibold text-zinc-300 uppercase tracking-wider"
                    >
                      Voice Speaking Speed
                    </label>
                    <span className="text-xs font-mono font-bold text-zinc-100">
                      {voiceRate.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    id="voice-rate-slider"
                    type="range"
                    min="0.8"
                    max="1.4"
                    step="0.05"
                    value={voiceRate}
                    onChange={(e) => onSettingsChange({ voiceRate: parseFloat(e.target.value) })}
                    className="w-full accent-crimson cursor-pointer bg-white/15 rounded-lg h-2"
                  />
                </div>
              )}

              {/* Tone.js Audio Radar & Earcons */}
              <button
                type="button"
                role="switch"
                aria-checked={audioCues}
                onClick={() => onSettingsChange({ audioCues: !audioCues })}
                className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-all ${
                  audioCues
                    ? 'bg-crimson/20 border-crimson text-white'
                    : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <Radio className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold">Spatial Audio Radar &amp; Earcons</div>
                    <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                      Plays a warm chime when your hand enters the strum box and stereo left/right pings to help you center.
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase px-2 py-1 rounded-md bg-white/10 shrink-0">
                  {audioCues ? 'ON' : 'OFF'}
                </span>
              </button>

              {/* Mobile Haptic Feedback */}
              <button
                type="button"
                role="switch"
                aria-checked={hapticFeedback}
                onClick={() => onSettingsChange({ hapticFeedback: !hapticFeedback })}
                className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-all ${
                  hapticFeedback
                    ? 'bg-crimson/20 border-crimson text-white'
                    : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <Vibrate className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold">Mobile Haptic Vibration</div>
                    <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                      Tactile pulses on chord switch, strum-zone entry &amp; strums (Android browsers; paired with earcons on iOS).
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase px-2 py-1 rounded-md bg-white/10 shrink-0">
                  {hapticFeedback ? 'ON' : 'OFF'}
                </span>
              </button>

              {/* Hands-Free Voice Commands (Web Speech Recognition) */}
              <button
                type="button"
                role="switch"
                aria-checked={voiceCommandsEnabled}
                disabled={!isVoiceCmdSupported}
                onClick={() =>
                  onSettingsChange({ voiceCommandsEnabled: !voiceCommandsEnabled })
                }
                className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-all ${
                  !isVoiceCmdSupported
                    ? 'bg-white/5 border-white/10 text-zinc-500 opacity-60 cursor-not-allowed'
                    : voiceCommandsEnabled
                      ? 'bg-crimson/20 border-crimson text-white'
                      : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {voiceCommandsEnabled ? (
                    <Mic className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <MicOff className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold">
                      Hands-Free Voice Commands{' '}
                      <span className="font-mono text-[10px] opacity-75">(Key: M)</span>
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                      {!isVoiceCmdSupported
                        ? 'Speech Recognition is not supported in this browser (try Chrome or Edge).'
                        : 'Say "Next chord", "Play G Major", "Strum", "Electric guitar", "Louder", or "Repeat" while hands are raised.'}
                    </p>
                    {voiceCommandsState?.error && (
                      <p className="text-[11px] text-rose-400 font-semibold mt-1">
                        {voiceCommandsState.error}
                      </p>
                    )}
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase px-2 py-1 rounded-md bg-white/10 shrink-0">
                  {!isVoiceCmdSupported
                    ? 'N/A'
                    : voiceCommandsEnabled
                      ? voiceCommandsState?.isListening
                        ? 'LIVE'
                        : 'ON'
                      : 'OFF'}
                </span>
              </button>

              {/* Multimodal Gemini 2.5 Flash Voice AI Setup (Tagalog / Taglish / English Native Audio) */}
              <div className="p-3 rounded-xl bg-white/5 border border-white/15 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-purple-400 shrink-0" aria-hidden="true" />
                    <span className="text-xs font-bold text-white">
                      Gemini Voice AI (Tagalog / Taglish)
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                      voiceCommandsState?.aiStatus?.ready
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                        : 'bg-amber-500/15 text-amber-300 border-amber-400/40'
                    }`}
                  >
                    {voiceCommandsState?.aiStatus?.ready ? 'AI READY' : 'LOCAL NLU ONLY'}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-snug">
                  {voiceCommandsState?.aiStatus?.serverConfigured
                    ? 'Connected via server GEMINI_API_KEY. Use "Ask AI Voice" to speak naturally in Tagalog, Taglish, or English (e.g. "patugtugin mo yung C major" or "paano pindutin to?").'
                    : 'Understands conversational Tagalog/Taglish locally. Add a free Google AI Studio Gemini API Key (here or as GEMINI_API_KEY in .env.local) for direct-audio AI listening & guitar coaching.'}
                </p>

                {!voiceCommandsState?.aiStatus?.serverConfigured && (
                  <div className="flex items-center gap-2">
                    <input
                      type="password"
                      value={geminiKeyInput}
                      onChange={(e) => setGeminiKeyInput(e.target.value)}
                      placeholder="Paste Gemini API Key (AIza...)"
                      aria-label="Gemini API Key for Voice AI"
                      className="flex-1 min-w-0 bg-black/60 border border-white/20 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-crimson"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const trimmed = geminiKeyInput.trim();
                        saveClientGeminiKey(trimmed);
                        if (voiceCommandsState?.refreshAIStatus) {
                          await voiceCommandsState.refreshAIStatus();
                        }
                        if (trimmed) {
                          // Automatically turn ON Hands-Free Voice AI Mic right when key is saved
                          onSettingsChange({ voiceCommandsEnabled: true });
                        }
                        setGeminiKeySavedMsg(trimmed ? 'Saved • Mic ON!' : 'Cleared');
                        setTimeout(() => setGeminiKeySavedMsg(''), 2500);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-crimson text-on-accent text-xs font-bold hover:opacity-90 shrink-0"
                    >
                      {geminiKeySavedMsg || 'Save'}
                    </button>
                  </div>
                )}
              </div>

              {/* One-Tap Self-Test Button */}
              {onTestAccessibilityAudio && (
                <button
                  type="button"
                  onClick={onTestAccessibilityAudio}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 border border-white/20 text-white transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>Test Voice, Stereo Chime &amp; Haptic Pulse</span>
                </button>
              )}
            </div>
          </section>

          {/* Theme / Appearance Mode */}
          <section aria-labelledby="theme-heading">
            <label id="theme-heading" className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
              Appearance Theme
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { id: 'dark', label: 'Dark Studio', desc: 'Night / low-glare AR', icon: Moon },
                { id: 'light', label: 'Light Studio', desc: 'Bright crisp daylight UI', icon: Sun },
              ].map((t) => {
                const Icon = t.icon;
                const isSelected = currentTheme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSettingsChange({ theme: t.id })}
                    className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'bg-crimson/20 border-crimson text-white shadow-md shadow-crimson/25'
                        : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    <div
                      className={`p-2 rounded-lg ${
                        isSelected ? 'bg-crimson text-white' : 'bg-white/10 text-zinc-400'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold">{t.label}</div>
                      <div className="text-[11px] text-zinc-400">{t.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Instrument Selection */}
          <section>
            <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
              Virtual Instrument Voice
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {Object.values(INSTRUMENTS).map((inst) => {
                const isSelected = inst.id === currentInst;
                return (
                  <button
                    key={inst.id}
                    onClick={() => onSettingsChange({ instrument: inst.id })}
                    className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'bg-crimson/20 border-crimson text-white shadow-lg shadow-crimson/30'
                        : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    <div
                      className={`p-2 rounded-lg ${
                        isSelected ? 'bg-crimson text-white' : 'bg-white/10 text-zinc-400'
                      }`}
                    >
                      <Guitar className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold">{inst.name}</div>
                      <div className="text-[11px] text-zinc-400">
                        {inst.stringCount} Strings
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Master Volume */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-crimson" />
                Master Volume
              </label>
              <span className="text-xs font-mono font-bold text-zinc-200">
                {Math.round(volume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={volume}
              onChange={(e) => onSettingsChange({ volume: parseFloat(e.target.value) })}
              className="w-full accent-crimson cursor-pointer bg-white/10 rounded-lg h-2"
            />
          </section>

          {/* Strum Gesture Sensitivity */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                Strum Sensitivity
              </label>
              <span className="text-xs font-mono font-bold text-zinc-200">
                {sensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min="0.5"
              max="2.0"
              step="0.1"
              value={sensitivity}
              onChange={(e) =>
                onSettingsChange({ strumSensitivity: parseFloat(e.target.value) })
              }
              className="w-full accent-amber-500 cursor-pointer bg-white/10 rounded-lg h-2"
            />
          </section>

          {/* Camera Selection */}
          {availableCameras.length > 1 && (
            <section>
              <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-blue-400" />
                Camera Device
              </label>
              <select
                value={currentCameraId}
                onChange={(e) => onCameraChange && onCameraChange(e.target.value)}
                className="w-full bg-black/60 border border-white/20 rounded-lg px-3 py-2 text-sm text-zinc-200 focus:outline-none focus:border-crimson"
              >
                {availableCameras.map((cam, idx) => (
                  <option key={cam.deviceId || idx} value={cam.deviceId}>
                    {cam.label || `Camera ${idx + 1}`}
                  </option>
                ))}
              </select>
            </section>
          )}

          {/* Color-Blind & Visual Accessibility Mode */}
          <section aria-labelledby="cb-heading">
            <div className="flex items-center justify-between mb-2">
              <label id="cb-heading" className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-crimson" aria-hidden="true" />
                Color-Blind & Accessibility Mode
              </label>
              {colorBlindMode !== 'standard' && (
                <span className="text-[10px] font-mono font-bold text-crimson bg-crimson/15 border border-crimson/40 px-2 py-0.5 rounded-full">
                  SHAPE CUES ON
                </span>
              )}
            </div>

            <div className="space-y-2">
              {COLOR_BLIND_MODE_ORDER.map((modeKey) => {
                const mode = COLOR_BLIND_MODES[modeKey];
                const isSelected = colorBlindMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSettingsChange({ colorBlindMode: mode.id })}
                    className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'bg-crimson/20 border-crimson text-white shadow-md shadow-crimson/25'
                        : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold truncate">{mode.label}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-crimson flex-shrink-0" aria-hidden="true" />}
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                        {mode.description}
                      </p>
                    </div>

                    {/* Visual Swatch Strip */}
                    <div className="flex items-center gap-1 flex-shrink-0" aria-hidden="true">
                      {mode.swatches.map((hex, i) => (
                        <span
                          key={i}
                          className="w-3.5 h-3.5 rounded-full border border-white/30"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Audio Engine Notice */}
          <div className="p-3 rounded-lg bg-white/5 border border-white/10 flex items-start gap-2.5 text-xs text-zinc-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
            <span>
              Tone.js synthesizers generate low-latency sound in real-time. Native audio samples (.mp3/.wav) can be loaded into Tone.Sampler via the modular audio service layer.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SettingsPanel;
