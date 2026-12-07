import React, { useState } from 'react';
import { BookOpen, Guitar, CheckCircle2, Play, X, Sparkles, Volume2 } from 'lucide-react';
import ChordDiagram from './ChordDiagram';

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'barre', label: 'Barre' },
  { id: 'power', label: 'Power' },
];

export function LessonsPanel({
  isOpen = false,
  onClose,
  lessons = [],
  currentLessonIndex = 0,
  completedLessons = [],
  onSelectLesson,
  chords = [],
  activeChordId,
  onSelectChord,
  onPreviewChord,
  onOpenChordBasics,
  colorBlindMode = 'standard',
  theme = 'dark',
}) {
  const [section, setSection] = useState('lessons'); // 'lessons' | 'chords'
  const [categoryFilter, setCategoryFilter] = useState('all');

  if (!isOpen) return null;

  const filteredChords =
    categoryFilter === 'all'
      ? chords
      : chords.filter((c) => c.category === categoryFilter);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lessons-panel-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
    >
      <div className="glass-panel w-full max-w-xl p-5 border border-white/15 shadow-2xl relative max-h-[88vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4 shrink-0">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-crimson" />
            <h3 id="lessons-panel-title" className="text-sm font-bold text-white tracking-wide uppercase">
              Lessons & Chord Library
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Lessons & Chord Library"
            className="text-zinc-400 hover:text-white p-1 rounded transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Switcher */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-white/5 border border-white/10 mb-4 shrink-0">
          <button
            type="button"
            onClick={() => setSection('lessons')}
            className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all ${
              section === 'lessons'
                ? 'bg-crimson text-on-accent shadow-md shadow-crimson/30'
                : 'text-zinc-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Guided Lessons ({lessons.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('chords')}
            className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all ${
              section === 'chords'
                ? 'bg-crimson text-on-accent shadow-md shadow-crimson/30'
                : 'text-zinc-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <Guitar className="w-3.5 h-3.5" />
            <span>All Chords ({chords.length})</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto pr-1 space-y-3 flex-1">
          {section === 'lessons' ? (
            <>
              {onOpenChordBasics && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenChordBasics();
                  }}
                  className="w-full p-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/30 flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white">
                      New to Guitar? Learn How to Read Chords First
                    </div>
                    <p className="text-[11px] text-zinc-300 mt-0.5">
                      Quick 1-minute interactive guide to strings, frets, finger numbers, and O / × symbols.
                    </p>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-lg bg-crimson text-on-accent text-[11px] font-bold">
                    Open
                  </span>
                </button>
              )}
              {lessons.map((lesson, idx) => {
              const isActive = idx === currentLessonIndex;
              const isCompleted = completedLessons.includes(lesson.id);

              return (
                <div
                  key={lesson.id}
                  className={`p-3.5 rounded-xl border transition-all ${
                    isActive
                      ? 'bg-crimson/15 border-crimson/60 shadow-lg shadow-crimson/10'
                      : 'bg-white/5 border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-white/10 text-zinc-300">
                          Lesson {idx + 1}
                        </span>
                        <span className="text-[10px] font-mono text-amber-400">
                          {'★'.repeat(lesson.difficulty)}{'☆'.repeat(Math.max(0, 4 - lesson.difficulty))}
                        </span>
                        {isCompleted && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3" />
                            Completed
                          </span>
                        )}
                      </div>

                      <h4 className="text-sm font-bold text-white">{lesson.title}</h4>
                      <p className="text-xs text-zinc-300 mt-0.5 leading-relaxed">
                        {lesson.description}
                      </p>

                      {/* Chord Pills + Criteria */}
                      <div className="flex items-center flex-wrap gap-1.5 mt-2.5">
                        {lesson.chords.map((cid) => (
                          <span
                            key={cid}
                            className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-black/30 border border-white/10 text-zinc-200"
                          >
                            {cid}
                          </span>
                        ))}
                        <span className="text-[10px] text-zinc-400 font-mono ml-auto">
                          Goal: {lesson.completionCriteria?.minCorrectStrums || 8} strums • {lesson.completionCriteria?.minAccuracyPercent || 60}% acc
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (onSelectLesson) onSelectLesson(idx);
                        onClose();
                      }}
                      className={`shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all ${
                        isActive
                          ? 'bg-white/15 text-white border border-white/25'
                          : 'bg-crimson hover:bg-crimson/90 text-on-accent shadow-md shadow-crimson/30'
                      }`}
                    >
                      {isActive ? (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Active</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Load</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
            </>
          ) : (
            <>
              {/* Category Filter */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                      categoryFilter === cat.id
                        ? 'bg-crimson text-on-accent border-crimson'
                        : 'bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Chord Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {filteredChords.map((chord) => {
                  const isSelected = chord.id === activeChordId;
                  return (
                    <div
                      key={chord.id}
                      onClick={() => {
                        if (onSelectChord) onSelectChord(chord.id);
                      }}
                      className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-crimson/15 border-crimson shadow-md shadow-crimson/20'
                          : 'bg-white/5 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-base font-black text-white">{chord.id}</span>
                          <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-white/10 text-zinc-300">
                            {chord.category}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-zinc-300 truncate">{chord.name}</p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onSelectChord) onSelectChord(chord.id);
                            if (onPreviewChord) onPreviewChord(chord.id);
                          }}
                          className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/10 hover:bg-crimson text-[11px] font-semibold text-white transition-colors"
                        >
                          <Volume2 className="w-3 h-3" />
                          <span>Hear Chord</span>
                        </button>
                      </div>

                      <div className="shrink-0 scale-90 origin-right">
                        <ChordDiagram
                          chord={chord}
                          size="sm"
                          colorBlindMode={colorBlindMode}
                          theme={theme}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default LessonsPanel;
