import React, { useState, useEffect, useRef } from 'react';
import { Award, Guitar, Hand, Music, Sliders, Waves } from 'lucide-react';

export function Toolbar({ activeTab, onTabChange, className = '' }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  const tabs = [
    { id: 'chords', label: 'Chords', icon: Guitar },
    { id: 'assess', label: 'Assessment', icon: Award },
    { id: 'strum', label: 'Strum', icon: Hand },
    { id: 'tuning', label: 'Tuning', icon: Music },
    { id: 'effects', label: 'Effects', icon: Waves },
    { id: 'settings', label: 'Settings', icon: Sliders },
  ];

  // Close menu on outside click or Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className={`relative z-40 ${className}`}>
      {/* Three-Line Hamburger Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close Studio Menu' : 'Open Studio Menu'}
        title="Studio Tools (Chords, Strum, Tuning, Effects, Settings)"
        className={`glass-panel flex items-center justify-center w-9 h-[34px] border shadow-xl transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
          isOpen || activeTab
            ? 'border-crimson/60 bg-crimson/20 text-white'
            : 'border-white/15 text-zinc-200 hover:border-white/30 hover:text-white'
        }`}
      >
        <div className="relative w-4 h-3.5 flex flex-col justify-between items-center" aria-hidden="true">
          <span
            className={`block w-4 h-0.5 rounded-full bg-current transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
              isOpen ? 'translate-y-[6px] rotate-45' : ''
            }`}
          />
          <span
            className={`block w-4 h-0.5 rounded-full bg-current transition-all duration-200 ${
              isOpen ? 'opacity-0 scale-x-0' : 'opacity-100'
            }`}
          />
          <span
            className={`block w-4 h-0.5 rounded-full bg-current transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
              isOpen ? '-translate-y-[6px] -rotate-45' : ''
            }`}
          />
        </div>
      </button>

      {/* Slide-Down Studio Tools Menu */}
      <aside
        aria-hidden={!isOpen}
        className={`absolute right-0 top-full mt-2 w-44 origin-top transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
          isOpen
            ? 'opacity-100 translate-y-0 scale-y-100 pointer-events-auto'
            : 'opacity-0 -translate-y-3 scale-y-95 pointer-events-none'
        }`}
      >
        <div className="glass-panel flex flex-col gap-1.5 p-2 shadow-2xl border border-white/15">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onTabChange(isActive ? null : tab.id);
                  setIsOpen(false);
                }}
                className={`group flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-all duration-200 ${
                  isActive
                    ? 'bg-crimson text-white shadow-md shadow-crimson/40'
                    : 'text-zinc-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 transition-transform group-hover:scale-110" />
                  <span>{tab.label}</span>
                </span>
                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-white shadow-sm" />
                )}
              </button>
            );
          })}
        </div>
      </aside>
    </div>
  );
}

export default Toolbar;
