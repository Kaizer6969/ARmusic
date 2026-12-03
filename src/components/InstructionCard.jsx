import React from 'react';
import { Lightbulb, Info, AlertCircle, X } from 'lucide-react';

export function InstructionCard({
  chord,
  instruction = '',
  type = 'tip',
  visible = true,
  onDismiss,
  className = '',
}) {
  if (!visible) return null;

  const config = {
    tip: {
      icon: Lightbulb,
      borderColor: 'border-l-crimson',
      iconColor: 'text-crimson',
      title: 'Practice Tip',
    },
    info: {
      icon: Info,
      borderColor: 'border-l-blue-500',
      iconColor: 'text-blue-400',
      title: 'Lesson Guide',
    },
    warning: {
      icon: AlertCircle,
      borderColor: 'border-l-amber-500',
      iconColor: 'text-amber-400',
      title: 'Check Positioning',
    },
  }[type] || {
    icon: Lightbulb,
    borderColor: 'border-l-crimson',
    iconColor: 'text-crimson',
    title: 'Practice Tip',
  };

  const Icon = config.icon;
  const tipText = instruction || chord?.tip || 'Strum your hand smoothly through the highlighted box.';

  return (
    <div
      className={`glass-panel flex flex-col p-3 border border-white/10 ${config.borderColor} border-l-4 shadow-xl max-w-xs transition-all z-20 ${className}`}
    >
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-1.5">
          <Icon className={`w-4 h-4 ${config.iconColor}`} />
          <h4 className="text-xs font-semibold text-zinc-200 uppercase tracking-wide">
            {chord ? `${chord.id} • ${config.title}` : config.title}
          </h4>
        </div>
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="text-zinc-400 hover:text-white p-0.5 rounded transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <p className="text-xs text-zinc-300 leading-relaxed">
        {tipText}
      </p>
    </div>
  );
}

export default InstructionCard;
