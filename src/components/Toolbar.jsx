import React from 'react';
import { Guitar, Hand, Music, Sliders, Waves } from 'lucide-react';

export function Toolbar({ activeTab, onTabChange, className = '' }) {
  const tabs = [
    { id: 'chords', label: 'Chords', icon: Guitar },
    { id: 'strum', label: 'Strum', icon: Hand },
    { id: 'tuning', label: 'Tuning', icon: Music },
    { id: 'effects', label: 'Effects', icon: Waves },
    { id: 'settings', label: 'Settings', icon: Sliders },
  ];

  return (
    <aside
      className={`glass-panel flex flex-col items-center gap-2 p-2 shadow-2xl border border-white/10 z-30 transition-all ${className}`}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            onClick={() => onTabChange(isActive ? null : tab.id)}
            title={tab.label}
            className={`group relative flex flex-col items-center justify-center w-12 h-14 rounded-lg transition-all duration-200 ${
              isActive
                ? 'bg-crimson text-white shadow-lg shadow-crimson/50 scale-105'
                : 'text-zinc-400 hover:text-white hover:bg-white/10'
            }`}
          >
            <Icon className="w-5 h-5 mb-0.5 transition-transform group-hover:scale-110" />
            <span className="text-[10px] font-medium tracking-tight">
              {tab.label}
            </span>

            {/* Glowing active indicator dot */}
            {isActive && (
              <span className="absolute -left-1 top-1/2 -translate-y-1/2 w-1 h-5 bg-white rounded-r-full shadow-sm" />
            )}
          </button>
        );
      })}
    </aside>
  );
}

export default Toolbar;
