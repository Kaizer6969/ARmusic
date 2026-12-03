import React from 'react';
import { Activity, X, Target, Zap, Clock, Flame, Download } from 'lucide-react';

export function TelemetryPanel({
  isOpen = false,
  onClose,
  stats = {},
  className = '',
}) {
  if (!isOpen) return null;

  const totalStrums = stats.totalStrums || 0;
  const correctStrums = stats.correctStrums || 0;
  const accuracy = totalStrums > 0 ? Math.round((correctStrums / totalStrums) * 100) : 100;
  const avgVelocity = stats.avgVelocity ? (stats.avgVelocity * 100).toFixed(0) : '78';
  const streak = stats.bestStreak || stats.currentStreak || 0;
  const sessionDuration = stats.sessionDuration || '04:12';

  const exportJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(stats, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', 'armonize-telemetry.json');
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div
      className={`glass-panel fixed top-16 right-4 z-40 w-80 p-4 border border-white/15 shadow-2xl animate-fade-in ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-white/10 mb-3">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-crimson animate-pulse" />
          <h3 className="text-sm font-bold text-white tracking-wide">
            Capstone Telemetry
          </h3>
        </div>
        <button
          onClick={onClose}
          className="text-zinc-400 hover:text-white p-1 rounded transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Accuracy KPI */}
      <div className="flex items-center justify-between bg-white/5 rounded-xl p-3 border border-white/10 mb-3">
        <div>
          <span className="text-[10px] uppercase font-mono text-zinc-400 tracking-wider">
            Overall Accuracy
          </span>
          <div className="text-2xl font-black font-mono text-emerald-400">
            {accuracy}%
          </div>
        </div>
        <div className="w-12 h-12 rounded-full border-4 border-emerald-500/30 border-t-emerald-400 flex items-center justify-center font-bold text-xs text-emerald-400">
          <Target className="w-5 h-5" />
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="bg-white/5 p-2 rounded-lg border border-white/5">
          <div className="flex items-center gap-1 text-[10px] text-zinc-400 font-mono mb-1">
            <Zap className="w-3 h-3 text-amber-400" />
            TOTAL STRUMS
          </div>
          <div className="text-lg font-bold font-mono text-zinc-200">
            {totalStrums}
          </div>
        </div>

        <div className="bg-white/5 p-2 rounded-lg border border-white/5">
          <div className="flex items-center gap-1 text-[10px] text-zinc-400 font-mono mb-1">
            <Flame className="w-3 h-3 text-crimson" />
            BEST STREAK
          </div>
          <div className="text-lg font-bold font-mono text-crimson">
            {streak}
          </div>
        </div>

        <div className="bg-white/5 p-2 rounded-lg border border-white/5">
          <div className="flex items-center gap-1 text-[10px] text-zinc-400 font-mono mb-1">
            <Target className="w-3 h-3 text-blue-400" />
            AVG VELOCITY
          </div>
          <div className="text-lg font-bold font-mono text-zinc-200">
            {avgVelocity}%
          </div>
        </div>

        <div className="bg-white/5 p-2 rounded-lg border border-white/5">
          <div className="flex items-center gap-1 text-[10px] text-zinc-400 font-mono mb-1">
            <Clock className="w-3 h-3 text-purple-400" />
            SESSION
          </div>
          <div className="text-lg font-bold font-mono text-zinc-200">
            {sessionDuration}
          </div>
        </div>
      </div>

      {/* Export Button */}
      <button
        onClick={exportJSON}
        className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-200 transition-colors border border-white/10"
      >
        <Download className="w-3.5 h-3.5" />
        Export Telemetry Data (JSON)
      </button>
    </div>
  );
}

export default TelemetryPanel;
