import React from 'react';
import { getColorBlindPalette } from '../services/colorBlindConfig';

export function ChordDiagram({
  chord,
  size = 'md',
  showFingers = true,
  showNotes = true,
  colorBlindMode = 'standard',
  theme = 'dark',
  className = '',
}) {
  if (!chord || !chord.strings) return null;
  const palette = getColorBlindPalette(colorBlindMode, theme);
  const isLight = theme === 'light';
  const nutStroke = isLight ? '#0F172A' : '#FFFFFF';
  const fretStroke = isLight ? 'rgba(15, 23, 42, 0.22)' : 'rgba(255, 255, 255, 0.25)';
  const stringStroke = isLight ? 'rgba(15, 23, 42, 0.48)' : 'rgba(255, 255, 255, 0.4)';
  const noteFill = isLight ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.6)';
  const openColor = isLight
    ? (palette.id === 'standard'
        ? '#047857'
        : palette.id === 'tritanopia'
          ? '#0F766E'
          : palette.id === 'achromatopsia' || palette.id === 'high-contrast'
            ? '#1E293B'
            : '#0369A1')
    : palette.openHex;
  const muteColor = isLight
    ? (palette.id === 'high-contrast' || palette.id === 'achromatopsia' ? '#334155' : '#B91C1C')
    : palette.muteHex;

  // Sizes: sm (80x100), md (120x150), lg (160x200)
  const dimensions = {
    sm: { width: 90, height: 110, fretSpacing: 16, stringSpacing: 12, dotR: 4 },
    md: { width: 130, height: 160, fretSpacing: 24, stringSpacing: 18, dotR: 6 },
    lg: { width: 170, height: 210, fretSpacing: 32, stringSpacing: 24, dotR: 8 },
  }[size] || { width: 130, height: 160, fretSpacing: 24, stringSpacing: 18, dotR: 6 };

  const { width, height, fretSpacing, stringSpacing, dotR } = dimensions;

  const totalStrings = chord.strings.length;
  const numFrets = 5;

  const gridLeft = (width - (totalStrings - 1) * stringSpacing) / 2;
  const gridTop = 26;
  const gridBottom = gridTop + numFrets * fretSpacing;
  const gridRight = gridLeft + (totalStrings - 1) * stringSpacing;

  return (
    <div
      className={`glass-panel flex flex-col items-center p-3 border border-white/10 shadow-xl ${className}`}
    >
      <div className="flex items-baseline justify-between w-full px-1 mb-1">
        <h3 className="text-base font-bold text-white tracking-wide">
          {chord.name || chord.id}
        </h3>
        <span className="text-[10px] uppercase font-mono text-crimson bg-crimson/15 px-1.5 py-0.5 rounded border border-crimson/30">
          {chord.category || 'open'}
        </span>
      </div>

      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="overflow-visible select-none"
      >
        {/* Nut (Thick top horizontal bar if first fret is 1) */}
        <line
          x1={gridLeft - 1}
          y1={gridTop}
          x2={gridRight + 1}
          y2={gridTop}
          stroke={nutStroke}
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* Fret Lines (Horizontal) */}
        {Array.from({ length: numFrets }).map((_, i) => (
          <line
            key={`fret-${i}`}
            x1={gridLeft}
            y1={gridTop + (i + 1) * fretSpacing}
            x2={gridRight}
            y2={gridTop + (i + 1) * fretSpacing}
            stroke={fretStroke}
            strokeWidth="1"
          />
        ))}

        {/* String Lines (Vertical: string 0 on left = low E, string 5 on right = high E) */}
        {Array.from({ length: totalStrings }).map((_, i) => (
          <line
            key={`str-${i}`}
            x1={gridLeft + i * stringSpacing}
            y1={gridTop}
            x2={gridLeft + i * stringSpacing}
            y2={gridBottom}
            stroke={stringStroke}
            strokeWidth={1 + (totalStrings - 1 - i) * 0.3}
          />
        ))}

        {/* Barre Chord Indicator Bar */}
        {chord.barreInfo && chord.barreInfo.fret <= numFrets && (
          <line
            x1={gridLeft + (chord.barreInfo.fromString - 1) * stringSpacing}
            y1={gridTop + (chord.barreInfo.fret - 0.5) * fretSpacing}
            x2={gridLeft + (chord.barreInfo.toString - 1) * stringSpacing}
            y2={gridTop + (chord.barreInfo.fret - 0.5) * fretSpacing}
            stroke={palette.primaryHex}
            strokeWidth={dotR * 1.8}
            strokeLinecap="round"
            opacity="0.9"
          />
        )}

        {/* Finger Dots, Open 'O', and Muted 'X' */}
        {chord.strings.map((strObj, sIdx) => {
          const sx = gridLeft + sIdx * stringSpacing;
          const { fret, finger } = strObj;

          if (fret === 0) {
            return (
              <g key={`open-${sIdx}`}>
                {palette.useShapeCues && (
                  <circle
                    cx={sx}
                    cy={gridTop - 10}
                    r={5.5}
                    fill="none"
                    stroke={openColor}
                    strokeWidth="1.2"
                  />
                )}
                <text
                  x={sx}
                  y={gridTop - 7}
                  fill={openColor}
                  fontSize="10"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  O
                </text>
              </g>
            );
          }

          if (fret === -1) {
            return (
              <g key={`mute-${sIdx}`}>
                {palette.useShapeCues && (
                  <rect
                    x={sx - 5}
                    y={gridTop - 15}
                    width="10"
                    height="10"
                    rx="2"
                    fill="none"
                    stroke={muteColor}
                    strokeWidth="1.2"
                  />
                )}
                <text
                  x={sx}
                  y={gridTop - 7}
                  fill={muteColor}
                  fontSize="11"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  ×
                </text>
              </g>
            );
          }

          if (fret > 0 && fret <= numFrets) {
            const sy = gridTop + (fret - 0.5) * fretSpacing;
            const useSquareMarker = palette.useShapeCues && finger === 1;
            const useDiamondMarker = palette.useShapeCues && finger === 3;
            const markerStroke = isLight
              ? (palette.id === 'high-contrast' ? '#FFFFFF' : '#0F172A')
              : (palette.id === 'high-contrast' ? '#000000' : '#FFFFFF');
            return (
              <g key={`dot-${sIdx}`}>
                {useSquareMarker ? (
                  <rect
                    x={sx - dotR}
                    y={sy - dotR}
                    width={dotR * 2}
                    height={dotR * 2}
                    rx="2"
                    fill={palette.primaryHex}
                    stroke={markerStroke}
                    strokeWidth="1.5"
                  />
                ) : useDiamondMarker ? (
                  <polygon
                    points={`${sx},${sy - dotR - 1} ${sx + dotR + 1},${sy} ${sx},${sy + dotR + 1} ${sx - dotR - 1},${sy}`}
                    fill={palette.primaryHex}
                    stroke={markerStroke}
                    strokeWidth="1.5"
                  />
                ) : (
                  <circle
                    cx={sx}
                    cy={sy}
                    r={dotR}
                    fill={palette.primaryHex}
                    stroke={markerStroke}
                    strokeWidth="1.5"
                    className="filter drop-shadow"
                  />
                )}
                {showFingers && finger > 0 && (
                  <text
                    x={sx}
                    y={sy + 0.5}
                    fill={palette.onPrimaryTextHex}
                    fontSize={dotR * 1.3}
                    fontWeight="bold"
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    {finger}
                  </text>
                )}
              </g>
            );
          }

          return null;
        })}

        {/* Note names below grid */}
        {showNotes &&
          chord.strings.map((strObj, sIdx) => {
            const sx = gridLeft + sIdx * stringSpacing;
            return (
              <text
                key={`note-${sIdx}`}
                x={sx}
                y={gridBottom + 14}
                fill={noteFill}
                fontSize="8"
                fontFamily="monospace"
                textAnchor="middle"
              >
                {strObj.note ? strObj.note.replace(/[0-9]/, '') : '—'}
              </text>
            );
          })}
      </svg>
    </div>
  );
}

export default ChordDiagram;
