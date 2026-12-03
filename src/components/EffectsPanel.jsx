import React from 'react';
import { Waves, Clock, Zap, Music2, Triangle, Power, X } from 'lucide-react';

export function EffectsPanel({
  isOpen = false,
  onClose,
  effects = {},
  onEffectChange,
  onEffectToggle,
  className = '',
}) {
  if (!isOpen) return null;

  const pedals = [
    {
      id: 'reverb',
      name: 'Reverb',
      icon: Waves,
      color: '#DC143C',
      params: [
        { key: 'roomSize', label: 'Size', min: 0.1, max: 0.9, step: 0.05, default: 0.4 },
        { key: 'wet', label: 'Mix', min: 0, max: 1, step: 0.05, default: 0.25 },
      ],
    },
    {
      id: 'distortion',
      name: 'Overdrive',
      icon: Zap,
      color: '#FF8C00',
      params: [
        { key: 'distortion', label: 'Drive', min: 0.1, max: 0.9, step: 0.05, default: 0.4 },
        { key: 'wet', label: 'Mix', min: 0, max: 1, step: 0.05, default: 0.3 },
      ],
    },
    {
      id: 'delay',
      name: 'Echo Delay',
      icon: Clock,
      color: '#00CED1',
      params: [
        { key: 'feedback', label: 'Fdbk', min: 0.1, max: 0.8, step: 0.05, default: 0.2 },
        { key: 'wet', label: 'Mix', min: 0, max: 1, step: 0.05, default: 0.2 },
      ],
    },
    {
      id: 'chorus',
      name: 'Chorus',
      icon: Music2,
      color: '#9370DB',
      params: [
        { key: 'depth', label: 'Depth', min: 0.1, max: 1, step: 0.05, default: 0.5 },
        { key: 'wet', label: 'Mix', min: 0, max: 1, step: 0.05, default: 0.3 },
      ],
    },
  ];

  return (
    <div
      className={`glass-panel fixed bottom-24 left-1/2 -translate-x-1/2 z-40 max-w-3xl w-[92vw] p-4 border border-white/15 shadow-2xl animate-fade-in ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4">
        <div className="flex items-center gap-2">
          <Waves className="w-5 h-5 text-crimson" />
          <h3 className="text-sm font-bold text-white tracking-wide uppercase">
            Virtual Pedalboard Effects
          </h3>
        </div>
        <button
          onClick={onClose}
          className="text-zinc-400 hover:text-white p-1 rounded transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Pedal Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {pedals.map((pedal) => {
          const Icon = pedal.icon;
          const effectState = effects[pedal.id] || { enabled: true, params: {} };
          const isEnabled = effectState.enabled !== false;

          return (
            <div
              key={pedal.id}
              className={`flex flex-col items-center p-3 rounded-xl border transition-all ${
                isEnabled
                  ? 'bg-zinc-900/90 border-white/20 shadow-lg'
                  : 'bg-black/50 border-white/5 opacity-60'
              }`}
            >
              {/* LED Light */}
              <div className="flex items-center justify-between w-full mb-2">
                <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                  <Icon className="w-3.5 h-3.5" style={{ color: pedal.color }} />
                  {pedal.name}
                </span>
                <span
                  className={`w-2 h-2 rounded-full transition-all ${
                    isEnabled
                      ? 'bg-emerald-400 shadow-md shadow-emerald-400'
                      : 'bg-zinc-700'
                  }`}
                />
              </div>

              {/* Knobs / Sliders */}
              <div className="w-full space-y-2 mb-3">
                {pedal.params.map((p) => {
                  const val =
                    effectState.params?.[p.key] !== undefined
                      ? effectState.params[p.key]
                      : p.default;

                  return (
                    <div key={p.key} className="space-y-0.5">
                      <div className="flex items-center justify-between text-[10px] text-zinc-400 font-mono">
                        <span>{p.label}</span>
                        <span>{Math.round(val * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={p.min}
                        max={p.max}
                        step={p.step}
                        value={val}
                        disabled={!isEnabled}
                        onChange={(e) =>
                          onEffectChange &&
                          onEffectChange(pedal.id, {
                            [p.key]: parseFloat(e.target.value),
                          })
                        }
                        className="w-full accent-crimson h-1.5 bg-white/10 rounded-lg cursor-pointer disabled:opacity-40"
                      />
                    </div>
                  );
                })}
              </div>

              {/* Footswitch / Stomp Button */}
              <button
                onClick={() =>
                  onEffectToggle && onEffectToggle(pedal.id, !isEnabled)
                }
                className={`w-full py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  isEnabled
                    ? 'bg-white/10 text-white hover:bg-white/20 border border-white/15'
                    : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <Power className="w-3 h-3" />
                {isEnabled ? 'ACTIVE' : 'BYPASS'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default EffectsPanel;
