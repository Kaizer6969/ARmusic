import React, { useState, useEffect } from 'react';
import { Check, Flame, Star, ArrowDown, ArrowUp } from 'lucide-react';
import { getColorBlindPalette } from '../services/colorBlindConfig';

export function FeedbackBadge({
  lastStrum = null,
  targetChord,
  isCorrect = true,
  streak = 0,
  colorBlindMode = 'standard',
  theme = 'dark',
  className = '',
}) {
  const palette = getColorBlindPalette(colorBlindMode, theme);
  const isLight = theme === 'light';
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (lastStrum) {
      setVisible(true);
      const timer = setTimeout(() => {
        setVisible(false);
      }, 1600);
      return () => clearTimeout(timer);
    }
  }, [lastStrum]);

  if (!visible && streak === 0) return null;

  const direction = lastStrum?.direction || 'down';
  const velocity = lastStrum?.velocity || 0.8;
  const isMuted = Boolean(lastStrum?.isMuted);
  const playedChordName = lastStrum?.playedChordName || null;
  const isPerfect = isCorrect && !isMuted && velocity > 0.85;

  const badgeLabel = isMuted
    ? 'Muted Strum ("chk")'
    : isCorrect
      ? (playedChordName ? `Correct! • ${playedChordName}` : 'Correct!')
      : (playedChordName && targetChord?.id
          ? `Played ${lastStrum.playedChordId} • Try ${targetChord.id}`
          : 'Keep Going!');

  return (
    <div
      className={`glass-panel flex items-center gap-3 px-3.5 py-2 border border-white/15 shadow-2xl z-30 transition-all duration-300 ${
        visible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-2 pointer-events-none'
      } ${className}`}
    >
      {/* Icon Badge */}
      <div
        className="flex items-center justify-center w-8 h-8 rounded-full shadow-md"
        style={{
          backgroundColor: isMuted
            ? palette.muteHex
            : isPerfect
              ? palette.perfectHex
              : isCorrect
                ? palette.successHex
                : palette.primaryHex,
          color: '#000000',
        }}
      >
        {isPerfect ? (
          <Star className="w-4 h-4 fill-current" aria-hidden="true" />
        ) : isCorrect && !isMuted ? (
          <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />
        ) : (
          <span className="text-xs font-bold">{isMuted ? '×' : '!'}</span>
        )}
      </div>

      {/* Main Feedback Label */}
      <div className="flex flex-col">
        <span
          className="text-xs font-bold tracking-wide uppercase"
          style={{
            color: isLight
              ? (isMuted ? '#B91C1C' : isPerfect ? '#B45309' : isCorrect ? '#047857' : palette.primaryHex)
              : (isMuted ? palette.muteHex : isPerfect ? palette.perfectHex : isCorrect ? palette.successHex : palette.primaryHex),
          }}
        >
          {badgeLabel}
        </span>
        <div className="flex items-center gap-2 text-[10px] text-zinc-400">
          <span className="flex items-center gap-0.5">
            {direction === 'down' ? (
              <ArrowDown className="w-3 h-3" style={{ color: palette.primaryHex }} aria-hidden="true" />
            ) : (
              <ArrowUp className="w-3 h-3" style={{ color: palette.perfectHex }} aria-hidden="true" />
            )}
            {direction.toUpperCase()}
          </span>
          <span>•</span>
          <span>{Math.round(velocity * 100)}% dynamic</span>
        </div>
      </div>

      {/* Consecutive Streak Pill */}
      {streak > 1 && (
        <div className="flex items-center gap-1 bg-gradient-to-r from-amber-500/20 to-crimson/20 border border-amber-500/30 px-2 py-0.5 rounded-full ml-1">
          <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400 animate-bounce" />
          <span className="text-xs font-bold text-amber-300 font-mono">
            {streak}
          </span>
        </div>
      )}
    </div>
  );
}

export default FeedbackBadge;
