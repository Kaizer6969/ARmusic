import React from 'react';
import { X, Volume2, Guitar, Sliders, Camera, ShieldCheck, Zap, Eye, Check, Sun, Moon } from 'lucide-react';
import { INSTRUMENTS } from '../services/instrumentConfig';
import { COLOR_BLIND_MODES, COLOR_BLIND_MODE_ORDER } from '../services/colorBlindConfig';

export function SettingsPanel({
  isOpen,
  onClose,
  settings = {},
  onSettingsChange,
  availableCameras = [],
  currentCameraId = '',
  onCameraChange,
  className = '',
}) {
  if (!isOpen) return null;

  const currentInst = settings.instrument || 'acoustic';
  const volume = settings.volume !== undefined ? settings.volume : 0.85;
  const sensitivity = settings.strumSensitivity !== undefined ? settings.strumSensitivity : 1.0;
  const colorBlindMode = settings.colorBlindMode || 'standard';
  const currentTheme = settings.theme || 'dark';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
    >
      <div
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
