import React, { useRef } from 'react';
import { Zap, X, Sparkles } from 'lucide-react';

export const ELECTRIC_TONE_PRESETS = [
  {
    id: 'clean',
    label: 'Clean',
    pedals: {
      distortion: { enabled: false, params: { distortion: 0.15, wet: 0.12 } },
      reverb: { enabled: true, params: { wet: 0.25 } },
      delay: { enabled: false, params: { wet: 0, feedback: 0.12 } },
    },
  },
  {
    id: 'crunch',
    label: 'Crunch',
    pedals: {
      distortion: { enabled: true, params: { distortion: 0.38, wet: 0.3 } },
      reverb: { enabled: true, params: { wet: 0.18 } },
      delay: { enabled: false, params: { wet: 0.08, feedback: 0.15 } },
    },
  },
  {
    id: 'lead',
    label: 'Lead Solo',
    pedals: {
      distortion: { enabled: true, params: { distortion: 0.68, wet: 0.52 } },
      reverb: { enabled: true, params: { wet: 0.28 } },
      delay: { enabled: true, params: { wet: 0.26, feedback: 0.24 } },
    },
  },
  {
    id: 'ambient',
    label: 'Ambient',
    pedals: {
      distortion: { enabled: false, params: { distortion: 0.1, wet: 0.08 } },
      reverb: { enabled: true, params: { wet: 0.68 } },
      delay: { enabled: true, params: { wet: 0.48, feedback: 0.34 } },
    },
  },
];

const PEDAL_SPECS = [
  {
    id: 'distortion',
    title: 'Distortion',
    valueLabel: 'Gain',
    paramKey: 'distortion',
    defaultValue: 0.28,
    accentHex: '#F43F5E',
    accentGlow: 'rgba(244, 63, 94, 0.45)',
    shellDarkOn:
      'from-rose-950/90 via-rose-900/55 to-zinc-950/95 border-rose-400/55 shadow-[0_0_24px_rgba(244,63,94,0.22)]',
    shellDarkOff:
      'from-rose-950/45 via-zinc-950/85 to-black/90 border-white/12',
    shellLightOn:
      'from-rose-100/95 via-rose-50/90 to-white/95 border-rose-400/75 shadow-[0_8px_22px_rgba(244,63,94,0.18)]',
    shellLightOff:
      'from-slate-100/90 via-white/85 to-slate-50/90 border-slate-900/15',
    ledOn: 'bg-emerald-400 shadow-[0_0_12px_#4ADE80,0_0_4px_#FFFFFF]',
    sliderAccent: '#F43F5E',
  },
  {
    id: 'reverb',
    title: 'Reverb',
    valueLabel: 'Mix',
    paramKey: 'wet',
    defaultValue: 0.15,
    accentHex: '#A855F7',
    accentGlow: 'rgba(168, 85, 247, 0.5)',
    shellDarkOn:
      'from-purple-950/90 via-indigo-900/55 to-zinc-950/95 border-purple-400/60 shadow-[0_0_24px_rgba(168,85,247,0.26)]',
    shellDarkOff:
      'from-purple-950/45 via-zinc-950/85 to-black/90 border-white/12',
    shellLightOn:
      'from-purple-100/95 via-indigo-50/90 to-white/95 border-purple-400/75 shadow-[0_8px_22px_rgba(168,85,247,0.20)]',
    shellLightOff:
      'from-slate-100/90 via-white/85 to-slate-50/90 border-slate-900/15',
    ledOn: 'bg-emerald-400 shadow-[0_0_12px_#4ADE80,0_0_4px_#FFFFFF]',
    sliderAccent: '#A855F7',
  },
  {
    id: 'delay',
    title: 'Delay',
    valueLabel: 'Mix',
    paramKey: 'wet',
    defaultValue: 0.1,
    accentHex: '#22D3EE',
    accentGlow: 'rgba(34, 211, 238, 0.45)',
    shellDarkOn:
      'from-cyan-950/90 via-slate-900/65 to-zinc-950/95 border-cyan-400/55 shadow-[0_0_24px_rgba(34,211,238,0.22)]',
    shellDarkOff:
      'from-cyan-950/40 via-zinc-950/85 to-black/90 border-white/12',
    shellLightOn:
      'from-cyan-100/95 via-sky-50/90 to-white/95 border-cyan-500/70 shadow-[0_8px_22px_rgba(34,211,238,0.18)]',
    shellLightOff:
      'from-slate-100/90 via-white/85 to-slate-50/90 border-slate-900/15',
    ledOn: 'bg-emerald-400 shadow-[0_0_12px_#4ADE80,0_0_4px_#FFFFFF]',
    sliderAccent: '#22D3EE',
  },
];

function RotaryKnob({ value, accentHex, accentGlow, isEnabled, isLight, onChange, ariaLabel }) {
  const dragRef = useRef(null);
  const clamped = Math.max(0, Math.min(1, value));
  // -135deg (0%) to +135deg (100%)
  const angle = -135 + clamped * 270;

  // SVG progress arc geometry (270deg sweep from 135deg to 405deg)
  const radius = 29;
  const circumference = 2 * Math.PI * radius;
  const arcLength = circumference * 0.75;
  const filledLength = arcLength * clamped;

  const handlePointerDown = (e) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startY: e.clientY, startVal: clamped };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current) return;
    e.stopPropagation();
    const dy = dragRef.current.startY - e.clientY;
    const next = Math.max(0, Math.min(1, dragRef.current.startVal + dy / 110));
    onChange(Math.round(next * 100) / 100);
  };

  const handlePointerUp = (e) => {
    if (!dragRef.current) return;
    e.stopPropagation();
    dragRef.current = null;
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
          e.preventDefault();
          onChange(Math.min(1, Math.round((clamped + 0.05) * 100) / 100));
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
          e.preventDefault();
          onChange(Math.max(0, Math.round((clamped - 0.05) * 100) / 100));
        }
      }}
      title="Drag up/down to turn knob"
      className="relative w-[68px] h-[68px] sm:w-[74px] sm:h-[74px] flex items-center justify-center cursor-ns-resize select-none touch-none focus:outline-none group"
    >
      {/* Outer calibrated arc track */}
      <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 68 68" aria-hidden="true">
        <circle
          cx="34"
          cy="34"
          r={radius}
          fill="none"
          stroke={isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.14)'}
          strokeWidth="3"
          strokeDasharray={`${arcLength} ${circumference}`}
          strokeLinecap="round"
          transform="rotate(225 34 34)"
        />
        <circle
          cx="34"
          cy="34"
          r={radius}
          fill="none"
          stroke={isEnabled ? accentHex : isLight ? 'rgba(100,116,139,0.45)' : 'rgba(161,161,170,0.35)'}
          strokeWidth="3"
          strokeDasharray={`${filledLength} ${circumference}`}
          strokeLinecap="round"
          transform="rotate(225 34 34)"
          style={isEnabled ? { filter: `drop-shadow(0 0 5px ${accentGlow})` } : undefined}
        />
      </svg>

      {/* Machined dark stompbox dial body */}
      <div
        className={`relative w-12 h-12 sm:w-[54px] sm:h-[54px] rounded-full border-2 shadow-inner transition-transform duration-75 ${
          isLight
            ? 'bg-gradient-to-b from-slate-700 via-slate-800 to-slate-950 border-slate-300 shadow-[0_4px_10px_rgba(15,23,42,0.35)]'
            : 'bg-gradient-to-b from-zinc-700 via-zinc-900 to-black border-zinc-400/75 shadow-[0_6px_14px_rgba(0,0,0,0.85)]'
        }`}
        style={{ transform: `rotate(${angle}deg)` }}
      >
        {/* Subtle inner chamfer ring */}
        <div className="absolute inset-1 rounded-full border border-white/10 pointer-events-none" />
        {/* Crisp white/glowing indicator needle */}
        <div
          className="absolute top-1.5 left-1/2 -translate-x-1/2 w-[3px] h-4 rounded-full"
          style={{
            backgroundColor: isEnabled ? '#FFFFFF' : '#A1A1AA',
            boxShadow: isEnabled ? `0 0 6px ${accentHex}` : 'none',
          }}
        />
      </div>
    </div>
  );
}

export function ElectricPedalboard({
  isOpen = false,
  onClose,
  effects = {},
  onEffectChange,
  onEffectToggle,
  onApplyPreset,
  theme = 'dark',
  className = '',
}) {
  if (!isOpen) return null;

  const isLight = theme === 'light';

  const getPedalValue = (spec) => {
    const fx = effects[spec.id];
    const raw = fx?.params?.[spec.paramKey];
    return typeof raw === 'number' ? raw : spec.defaultValue;
  };

  const handleParamUpdate = (spec, nextValue) => {
    if (!onEffectChange) return;
    if (spec.id === 'distortion') {
      // Scale distortion drive & wet mix smoothly together so 0% is clean and 100% is full crunch
      const wet = Math.min(0.85, Math.max(0.08, nextValue * 0.78));
      onEffectChange('distortion', { distortion: nextValue, wet });
    } else if (spec.id === 'delay') {
      const feedback = Math.min(0.65, 0.12 + nextValue * 0.45);
      onEffectChange('delay', { wet: nextValue, feedback });
    } else {
      onEffectChange(spec.id, { [spec.paramKey]: nextValue });
    }
  };

  const activeCount = PEDAL_SPECS.filter((s) => effects[s.id]?.enabled !== false).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Electric Guitar Effects Pedalboard"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/45 backdrop-blur-[2px] animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`glass-panel w-full max-w-[580px] max-h-[90dvh] overflow-y-auto p-3.5 sm:p-5 border shadow-2xl ${
          isLight
            ? 'bg-white/92 border-slate-900/15 text-slate-900'
            : 'bg-zinc-950/92 border-purple-400/35 text-white shadow-[0_24px_64px_rgba(0,0,0,0.8),0_0_32px_rgba(168,85,247,0.18)]'
        } ${className}`}
      >
      {/* Pedalboard Header Bar */}
      <div
        className={`flex items-center justify-between pb-2.5 mb-3 border-b ${
          isLight ? 'border-slate-900/10' : 'border-white/10'
        }`}
      >
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-purple-600/25 border border-purple-400/40 flex items-center justify-center">
            <Zap className="w-3.5 h-3.5 text-purple-300" aria-hidden="true" />
          </div>
          <h3 className="text-xs sm:text-sm font-bold tracking-wide">
            Electric Guitar <span className="opacity-45 mx-1">·</span> Effects Setup
          </h3>
          <span
            className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
              isLight
                ? 'bg-purple-100 text-purple-800 border-purple-300'
                : 'bg-purple-500/15 text-purple-200 border-purple-400/30'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            {activeCount}/3 ON
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close Pedalboard"
          className={`p-1 rounded-lg transition-colors ${
            isLight
              ? 'text-slate-500 hover:text-slate-900 hover:bg-slate-900/10'
              : 'text-zinc-400 hover:text-white hover:bg-white/10'
          }`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Tone Presets Row */}
      <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
        <span
          className={`inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider ${
            isLight ? 'text-slate-500' : 'text-zinc-400'
          }`}
        >
          <Sparkles className="w-3 h-3 text-purple-400" aria-hidden="true" />
          Tone Presets
        </span>
        <div className="flex items-center gap-1.5 flex-wrap">
          {ELECTRIC_TONE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                if (onApplyPreset) {
                  onApplyPreset(preset.pedals);
                } else {
                  Object.entries(preset.pedals).forEach(([fxId, cfg]) => {
                    if (onEffectToggle) onEffectToggle(fxId, cfg.enabled);
                    if (onEffectChange) onEffectChange(fxId, cfg.params);
                  });
                }
              }}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all ${
                isLight
                  ? 'bg-slate-900/5 hover:bg-purple-100 text-slate-700 hover:text-purple-900 border-slate-900/12 hover:border-purple-400/60'
                  : 'bg-white/5 hover:bg-purple-500/20 text-zinc-300 hover:text-white border-white/12 hover:border-purple-400/50'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3-Stompbox Pedalboard Grid */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {PEDAL_SPECS.map((spec) => {
          const effectState = effects[spec.id] || { enabled: true, params: {} };
          const isEnabled = effectState.enabled !== false;
          const val = getPedalValue(spec);
          const pct = Math.round(val * 100);

          const shellClass = isLight
            ? isEnabled
              ? spec.shellLightOn
              : spec.shellLightOff
            : isEnabled
              ? spec.shellDarkOn
              : spec.shellDarkOff;

          return (
            <div
              key={spec.id}
              className={`relative flex flex-col items-center justify-between px-2 py-2.5 sm:px-3 sm:py-3.5 rounded-2xl border bg-gradient-to-b backdrop-blur-md transition-all duration-200 ${shellClass}`}
            >
              {/* Subtle corner stompbox rivets */}
              <span className="absolute top-2 left-2 w-1 h-1 rounded-full bg-white/25 pointer-events-none" />
              <span className="absolute top-2 right-2 w-1 h-1 rounded-full bg-white/25 pointer-events-none" />

              {/* Pedal Title */}
              <div
                className={`text-xs sm:text-sm font-extrabold tracking-wide mb-2 ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}
              >
                {spec.title}
              </div>

              {/* Interactive Rotary Dial Knob */}
              <RotaryKnob
                value={val}
                accentHex={spec.accentHex}
                accentGlow={spec.accentGlow}
                isEnabled={isEnabled}
                isLight={isLight}
                ariaLabel={`${spec.title} ${spec.valueLabel}`}
                onChange={(nextVal) => handleParamUpdate(spec, nextVal)}
              />

              {/* Status LED Indicator */}
              <div className="my-2 flex items-center justify-center">
                <span
                  aria-hidden="true"
                  className={`w-2.5 h-2.5 rounded-full transition-all duration-200 ${
                    isEnabled
                      ? spec.ledOn
                      : isLight
                        ? 'bg-slate-400/70 border border-slate-500/40'
                        : 'bg-zinc-800 border border-white/10'
                  }`}
                />
              </div>

              {/* Tactile Ribbed Rubber Footswitch Pad (click to stomp ON/OFF) */}
              <button
                type="button"
                onClick={() => onEffectToggle && onEffectToggle(spec.id, !isEnabled)}
                aria-label={`Stomp ${spec.title} pedal ${isEnabled ? 'off' : 'on'}`}
                title={`Click pad to toggle ${spec.title}`}
                className={`w-full max-w-[116px] py-2 px-2.5 mb-2.5 rounded-xl border transition-all duration-150 active:scale-95 active:translate-y-0.5 cursor-pointer ${
                  isLight
                    ? 'bg-slate-800 hover:bg-slate-700 border-slate-600 shadow-inner'
                    : 'bg-zinc-900/95 hover:bg-zinc-800/95 border-white/12 shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)]'
                }`}
              >
                <div className="flex flex-col gap-1.5">
                  <span className="block h-[2px] w-full rounded-full bg-white/25" />
                  <span className="block h-[2px] w-full rounded-full bg-white/25" />
                  <span className="block h-[2px] w-full rounded-full bg-white/25" />
                </div>
              </button>

              {/* Live Readout (Gain XX% / Mix XX%) */}
              <div
                className={`text-[11px] font-mono font-semibold tracking-tight mb-1.5 ${
                  isLight ? 'text-slate-700' : 'text-zinc-200'
                }`}
              >
                {spec.valueLabel} {pct}%
              </div>

              {/* Horizontal Precision Slider */}
              <div className="w-full px-0.5 mb-2.5">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={val}
                  aria-label={`${spec.title} ${spec.valueLabel} slider`}
                  onChange={(e) => handleParamUpdate(spec, parseFloat(e.target.value))}
                  style={{ accentColor: spec.sliderAccent }}
                  className={`w-full h-1.5 rounded-full cursor-pointer ${
                    isLight ? 'bg-slate-900/15' : 'bg-white/15'
                  }`}
                />
              </div>

              {/* ON / OFF Bypass Pill */}
              <button
                type="button"
                aria-pressed={isEnabled}
                onClick={() => onEffectToggle && onEffectToggle(spec.id, !isEnabled)}
                className={`w-full py-1.5 rounded-full text-[11px] font-bold tracking-wider uppercase border transition-all duration-150 ${
                  isEnabled
                    ? isLight
                      ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                      : 'bg-zinc-950/90 text-white border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]'
                    : isLight
                      ? 'bg-white/60 text-slate-500 border-slate-900/15 hover:text-slate-800'
                      : 'bg-white/5 text-zinc-400 border-white/12 hover:bg-white/10 hover:text-zinc-200'
                }`}
              >
                {isEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
          );
        })}
      </div>
      </div>
    </div>
  );
}

export default ElectricPedalboard;
