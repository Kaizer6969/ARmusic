import React, { useState, useRef, useCallback } from 'react';
import { Crosshair, Move, RotateCcw, X, Check } from 'lucide-react';
import { DEFAULT_STRUM_ZONE } from '../services/handTracking';

export function StrumZoneCalibrator({
  isOpen = false,
  onClose,
  zone = DEFAULT_STRUM_ZONE,
  onZoneChange,
  className = '',
}) {
  const [localZone, setLocalZone] = useState(zone || DEFAULT_STRUM_ZONE);
  const containerRef = useRef(null);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0, origX: 0, origY: 0 });

  React.useEffect(() => {
    if (zone) setLocalZone(zone);
  }, [zone, isOpen]);

  if (!isOpen) return null;

  const handlePointerDown = (e) => {
    isDraggingRef.current = true;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: localZone.x,
      origY: localZone.y,
    };
  };

  const handlePointerMove = (e) => {
    if (!isDraggingRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const dx = (e.clientX - dragStartRef.current.x) / rect.width;
    const dy = (e.clientY - dragStartRef.current.y) / rect.height;

    const newX = Math.max(0.05, Math.min(0.95 - localZone.width, dragStartRef.current.origX + dx));
    const newY = Math.max(0.05, Math.min(0.95 - localZone.height, dragStartRef.current.origY + dy));

    setLocalZone((prev) => ({ ...prev, x: newX, y: newY }));
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
  };

  const handleReset = () => {
    setLocalZone(DEFAULT_STRUM_ZONE);
  };

  const handleSave = () => {
    if (onZoneChange) onZoneChange(localZone);
    onClose();
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className={`fixed inset-0 z-50 flex flex-col justify-between p-6 bg-black/70 backdrop-blur-sm select-none ${className}`}
    >
      {/* Top Banner Instructions */}
      <div className="glass-panel mx-auto max-w-lg p-3.5 border border-white/15 flex items-center justify-between gap-3 shadow-2xl">
        <div className="flex items-center gap-2">
          <Crosshair className="w-5 h-5 text-crimson" />
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Calibrate Strum Zone
            </h4>
            <p className="text-[11px] text-zinc-400">
              Drag the red box to match your natural hand strumming area.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleReset}
            title="Reset to default"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-1 py-1.5 px-3 rounded-lg bg-crimson hover:bg-crimson/90 text-xs font-bold text-white transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
            Apply
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Draggable Strum Zone Representation */}
      <div className="relative w-full h-[70vh] border border-white/10 rounded-2xl overflow-hidden bg-black/30">
        <div
          onPointerDown={handlePointerDown}
          style={{
            left: `${localZone.x * 100}%`,
            top: `${localZone.y * 100}%`,
            width: `${localZone.width * 100}%`,
            height: `${localZone.height * 100}%`,
          }}
          className="absolute border-2 border-dashed border-crimson bg-crimson/15 rounded-xl cursor-move shadow-2xl shadow-crimson/30 flex flex-col items-center justify-center p-3 transition-colors active:bg-crimson/25"
        >
          <Move className="w-6 h-6 text-white mb-1" />
          <span className="text-xs font-bold font-mono text-white tracking-wider">
            DRAG TO MOVE
          </span>
          <span className="text-[10px] text-zinc-300 font-mono mt-0.5">
            {Math.round(localZone.width * 100)}% × {Math.round(localZone.height * 100)}%
          </span>
        </div>
      </div>

      {/* Bottom Size Controls */}
      <div className="glass-panel mx-auto max-w-md p-3 border border-white/15 flex items-center justify-around gap-4">
        <div className="flex items-center gap-2 text-xs text-zinc-300">
          <span>Width:</span>
          <input
            type="range"
            min="0.2"
            max="0.7"
            step="0.05"
            value={localZone.width}
            onChange={(e) =>
              setLocalZone((prev) => ({
                ...prev,
                width: parseFloat(e.target.value),
              }))
            }
            className="accent-crimson w-24"
          />
        </div>
        <div className="flex items-center gap-2 text-xs text-zinc-300">
          <span>Height:</span>
          <input
            type="range"
            min="0.3"
            max="0.8"
            step="0.05"
            value={localZone.height}
            onChange={(e) =>
              setLocalZone((prev) => ({
                ...prev,
                height: parseFloat(e.target.value),
              }))
            }
            className="accent-crimson w-24"
          />
        </div>
      </div>
    </div>
  );
}

export default StrumZoneCalibrator;
