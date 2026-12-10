import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight, BookOpen } from 'lucide-react';

export function ChordSelector({
  chords = [],
  activeChordId,
  onChordSelect,
  lessonTitle = 'Basic Chords',
  onLessonClick,
  lowVisionMode = false,
  className = '',
}) {
  const scrollRef = useRef(null);

  const handleScroll = (dir) => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({
        left: dir === 'left' ? -180 : 180,
        behavior: 'smooth',
      });
    }
  };

  return (
    <div
      role="region"
      aria-label="Chord Selector"
      className={`glass-panel flex flex-col items-center px-3 py-1.5 border border-white/10 shadow-2xl z-30 w-full ${className}`}
    >
      {/* Top Header: Lesson Title (clickable to switch lessons/chords) */}
      <div className="flex items-center justify-between w-full mb-1 px-1">
        <button
          type="button"
          onClick={onLessonClick}
          title="Browse Lessons & Chords"
          className="flex items-center gap-1.5 rounded-md px-1.5 py-0.5 -ml-1.5 hover:bg-white/10 transition-colors"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-crimson animate-pulse" />
          <span className="text-[11px] font-semibold text-zinc-300 tracking-wide uppercase flex items-center gap-1.5">
            <BookOpen className="w-3 h-3 text-crimson" />
            {lessonTitle}
          </span>
        </button>
        <span className="text-[10px] text-zinc-400 font-mono">
          {chords.length} Chords
        </span>
      </div>

      {/* Horizontal Scrollable Chord Cards Row */}
      <div className="relative flex items-center w-full">
        {/* Scroll Left Button */}
        <button
          onClick={() => handleScroll('left')}
          aria-label="Scroll chords left"
          className="p-1 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-colors mr-1 z-10 shrink-0"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div
          ref={scrollRef}
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 scroll-smooth w-full"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {chords.map((chord) => {
            const isSelected = chord.id === activeChordId;

            return (
              <button
                key={chord.id}
                type="button"
                aria-pressed={isSelected}
                aria-label={`${chord.name || chord.id} (${chord.category || 'open'} chord)`}
                onClick={() => onChordSelect(chord.id)}
                className={`flex-shrink-0 flex flex-col items-center justify-center rounded-lg transition-all duration-200 border ${
                  lowVisionMode ? 'w-16 h-14 px-2' : 'w-12 h-12'
                } ${
                  isSelected
                    ? 'bg-crimson/25 border-crimson text-white shadow-md shadow-crimson/40 scale-105'
                    : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10 hover:border-white/20'
                }`}
              >
                <span className={`${lowVisionMode ? 'text-xl font-black' : 'text-base font-bold'} leading-none tracking-tight`}>
                  {chord.id}
                </span>
                <span className={`${lowVisionMode ? 'text-[10px] font-bold text-[#FFD600]' : 'text-[9px] text-zinc-400'} truncate max-w-[56px] mt-0.5`}>
                  {chord.category || 'open'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Scroll Right Button */}
        <button
          onClick={() => handleScroll('right')}
          aria-label="Scroll chords right"
          className="p-1 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-colors ml-1 z-10 shrink-0"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export default ChordSelector;
