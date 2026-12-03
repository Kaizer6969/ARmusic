import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight, BookOpen } from 'lucide-react';

export function ChordSelector({
  chords = [],
  activeChordId,
  onChordSelect,
  lessonTitle = 'Basic Chords',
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
      className={`glass-panel flex flex-col items-center px-4 py-2 border border-white/10 shadow-2xl z-30 max-w-2xl w-full ${className}`}
    >
      {/* Top Header: Lesson Title */}
      <div className="flex items-center justify-between w-full mb-1 px-1">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-crimson animate-pulse" />
          <span className="text-xs font-semibold text-zinc-300 tracking-wide uppercase flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-crimson" />
            {lessonTitle}
          </span>
        </div>
        <span className="text-[11px] text-zinc-400 font-mono">
          {chords.length} Chords
        </span>
      </div>

      {/* Horizontal Scrollable Chord Cards Row */}
      <div className="relative flex items-center w-full">
        {/* Scroll Left Button */}
        <button
          onClick={() => handleScroll('left')}
          className="p-1 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-colors mr-1 z-10"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div
          ref={scrollRef}
          className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 scroll-smooth w-full"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {chords.map((chord) => {
            const isSelected = chord.id === activeChordId;

            return (
              <button
                key={chord.id}
                onClick={() => onChordSelect(chord.id)}
                className={`flex-shrink-0 flex flex-col items-center justify-center w-14 h-16 rounded-lg transition-all duration-200 border ${
                  isSelected
                    ? 'bg-crimson/25 border-crimson text-white shadow-lg shadow-crimson/40 scale-105'
                    : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10 hover:border-white/20'
                }`}
              >
                <span className="text-lg font-bold tracking-tight">
                  {chord.id}
                </span>
                <span className="text-[10px] text-zinc-400 truncate max-w-[50px]">
                  {chord.category || 'open'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Scroll Right Button */}
        <button
          onClick={() => handleScroll('right')}
          className="p-1 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-colors ml-1 z-10"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export default ChordSelector;
