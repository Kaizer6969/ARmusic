import React, { useState, useEffect, useRef } from 'react';
import {
  Guitar,
  Camera,
  Volume2,
  Eye,
  Sun,
  Moon,
  ArrowUpRight,
  ArrowDown,
  ArrowUp,
  Check,
  Sparkles,
  Menu,
  X,
  Contrast,
  Mic,
  MicOff,
} from 'lucide-react';
import ChordDiagram from './ChordDiagram';
import {
  COLOR_BLIND_MODES,
  COLOR_BLIND_MODE_ORDER,
  getColorBlindPalette,
} from '../services/colorBlindConfig';

// ── Custom Illustrated Hand-Sign SVG (0 = Fist/Mute, 1..4 = Extended Fingers) ──
function HandSignIllustration({ fingers = 1, active = false, accentHex = '#9333EA' }) {
  // Extended states for [Index, Middle, Ring, Pinky]
  const ext = [fingers >= 1, fingers >= 2, fingers >= 3, fingers >= 4];
  const strokeCol = active ? accentHex : 'currentColor';

  return (
    <svg
      viewBox="0 0 120 132"
      className="w-20 h-24 mx-auto overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`handGlow-${fingers}`} cx="50%" cy="45%" r="50%">
          <stop offset="0%" stopColor={accentHex} stopOpacity={active ? '0.32' : '0.10'} />
          <stop offset="100%" stopColor={accentHex} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Ambient halo */}
      <circle cx="60" cy="64" r="50" fill={`url(#handGlow-${fingers})`} />

      {/* Palm silhouette */}
      <path
        d="M34 72 C32 96, 40 114, 60 114 C80 114, 88 98, 88 74 L86 64 L36 64 Z"
        fill="currentColor"
        fillOpacity="0.08"
        stroke={strokeCol}
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Thumb (tucked cleanly across palm for 0..4 signs) */}
      <path
        d={
          fingers === 0
            ? 'M34 78 C26 70, 34 58, 52 60'
            : 'M34 80 C22 72, 22 56, 35 52 C41 50, 44 58, 40 66'
        }
        fill="none"
        stroke={strokeCol}
        strokeWidth="5.5"
        strokeLinecap="round"
      />

      {/* 4 Main Fingers: Index, Middle, Ring, Pinky */}
      {[
        { x: 43, topY: 18, curlY: 54, isUp: ext[0], label: '1' },
        { x: 55, topY: 13, curlY: 52, isUp: ext[1], label: '2' },
        { x: 67, topY: 17, curlY: 54, isUp: ext[2], label: '3' },
        { x: 79, topY: 26, curlY: 57, isUp: ext[3], label: '4' },
      ].map((f, i) => (
        <g key={i}>
          {f.isUp ? (
            <>
              <line
                x1={f.x}
                y1="65"
                x2={f.x}
                y2={f.topY}
                stroke={accentHex}
                strokeWidth="7.5"
                strokeLinecap="round"
              />
              {/* Glowing MediaPipe PIP & TIP landmark dots */}
              <circle cx={f.x} cy={(65 + f.topY) / 2} r="2.4" fill="#FFFFFF" opacity="0.85" />
              <circle
                cx={f.x}
                cy={f.topY}
                r="4.2"
                fill="#FFFFFF"
                stroke={accentHex}
                strokeWidth="2"
              />
            </>
          ) : (
            <path
              d={`M${f.x} 65 C${f.x - 1} ${f.curlY - 6}, ${f.x + 5} ${f.curlY - 6}, ${f.x + 3} ${f.curlY + 5}`}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.42"
              strokeWidth="6.5"
              strokeLinecap="round"
            />
          )}
        </g>
      ))}

      {/* Wrist landmark node */}
      <circle cx="60" cy="108" r="3" fill={accentHex} opacity="0.75" />
    </svg>
  );
}

// ── Custom Illustrated Step Visuals (Replaces plain text cards) ──
function StepVisualScene({ index, accentHex }) {
  if (index === 0) {
    // Scene 1: Webcam framing & upper body silhouette
    return (
      <svg viewBox="0 0 240 120" className="w-full h-28" aria-hidden="true">
        <rect x="16" y="12" width="208" height="96" rx="14" fill="currentColor" fillOpacity="0.04" />
        {/* Corner AR viewfinders */}
        <path d="M28 34 V22 H42 M198 22 H212 V34 M28 86 V98 H42 M198 98 H212 V86" fill="none" stroke={accentHex} strokeWidth="2.5" strokeLinecap="round" />
        {/* Player silhouette */}
        <circle cx="120" cy="44" r="13" fill="currentColor" fillOpacity="0.18" stroke={accentHex} strokeWidth="1.5" />
        <path d="M88 96 C90 72, 102 62, 120 62 C138 62, 150 72, 152 96" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" />
        {/* Mini guitar outline across torso */}
        <line x1="58" y1="74" x2="156" y2="82" stroke={accentHex} strokeWidth="3" strokeLinecap="round" />
        <circle cx="148" cy="82" r="14" fill="none" stroke={accentHex} strokeWidth="2" />
      </svg>
    );
  }
  if (index === 1) {
    // Scene 2: Fretting hand signs 1-4 mapped to fretboard
    return (
      <svg viewBox="0 0 240 120" className="w-full h-28" aria-hidden="true">
        <rect x="16" y="12" width="208" height="96" rx="14" fill="currentColor" fillOpacity="0.04" />
        {/* Fretboard grid */}
        <rect x="34" y="42" width="172" height="36" rx="4" fill="currentColor" fillOpacity="0.09" stroke={accentHex} strokeOpacity="0.5" strokeWidth="1.5" />
        {[68, 102, 136, 170].map((fx) => (
          <line key={fx} x1={fx} y1="42" x2={fx} y2="78" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.5" />
        ))}
        {[48, 56, 64, 72].map((sy) => (
          <line key={sy} x1="34" y1={sy} x2="206" y2={sy} stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" />
        ))}
        {/* Illuminated chord dots */}
        <circle cx="85" cy="48" r="5.5" fill={accentHex} />
        <circle cx="119" cy="64" r="5.5" fill={accentHex} />
        <circle cx="153" cy="72" r="5.5" fill={accentHex} />
        <text x="120" y="29" textAnchor="middle" fill={accentHex} fontSize="10" fontWeight="700" fontFamily="monospace">
          1:C  •  2:Em  •  3:G  •  4:D
        </text>
      </svg>
    );
  }
  // Scene 3: Strumming soundhole + standing wave ripples
  return (
    <svg viewBox="0 0 240 120" className="w-full h-28" aria-hidden="true">
      <rect x="16" y="12" width="208" height="96" rx="14" fill="currentColor" fillOpacity="0.04" />
      <circle cx="120" cy="60" r="24" fill="currentColor" fillOpacity="0.12" stroke={accentHex} strokeWidth="2" />
      <circle cx="120" cy="60" r="34" fill="none" stroke={accentHex} strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="4 4" />
      <path d="M32 52 Q 120 34, 208 52" fill="none" stroke={accentHex} strokeWidth="2.2" />
      <path d="M32 60 Q 120 78, 208 60" fill="none" stroke={accentHex} strokeWidth="2.2" />
      <path d="M32 68 L 208 68" fill="none" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.4" />
      {/* Strum arrow */}
      <path d="M120 26 V92 M113 84 L120 93 L127 84" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ── Interactive Full-Body SVG Acoustic Guitar Stage ──
function InteractiveGuitarStage({
  chord,
  vibratingStrings,
  onStrumChord,
  onPluckString,
  accentHex,
  palette,
}) {
  const isDraggingRef = useRef(false);
  const lastStringRef = useRef(-1);

  const fretX = [110, 168, 222, 272, 318, 360]; // Nut at 110, Frets 1..5
  const stringY = [78, 88, 98, 108, 118, 128]; // Low E (0) -> High e (5)

  const handleStringEnter = (idx) => {
    if (isDraggingRef.current && lastStringRef.current !== idx) {
      lastStringRef.current = idx;
      onPluckString(idx);
    }
  };

  return (
    <div
      onPointerDown={() => {
        isDraggingRef.current = true;
        lastStringRef.current = -1;
      }}
      onPointerUp={() => {
        isDraggingRef.current = false;
        lastStringRef.current = -1;
      }}
      onPointerLeave={() => {
        isDraggingRef.current = false;
        lastStringRef.current = -1;
      }}
      className="relative w-full select-none cursor-grab active:cursor-grabbing"
    >
      <svg
        viewBox="0 0 820 210"
        className="w-full h-auto drop-shadow-[0_18px_38px_rgba(0,0,0,0.45)]"
        role="img"
        aria-label={`Interactive 6-string acoustic guitar showing ${chord?.name || 'G Major'}`}
      >
        <defs>
          <radialGradient id="spruceBodyGrad" cx="56%" cy="48%" r="54%">
            <stop offset="0%" stopColor="#5B3824" stopOpacity="0.92" />
            <stop offset="65%" stopColor="#331E13" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#1A0F0A" stopOpacity="0.98" />
          </radialGradient>
          <linearGradient id="rosewoodNeckGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#281912" />
            <stop offset="100%" stopColor="#1B110C" />
          </linearGradient>
        </defs>

        {/* Dreadnought Acoustic Body (Right side: x = 415 .. 790) */}
        <path
          d="M425 77
             C425 22, 470 6, 526 16
             C560 22, 576 42, 606 38
             C652 30, 688 -6, 742 4
             C782 12, 796 54, 796 103
             C796 152, 782 194, 742 202
             C688 212, 652 176, 606 168
             C576 164, 560 184, 526 190
             C470 200, 425 184, 425 129 Z"
          fill="url(#spruceBodyGrad)"
          stroke="#C9A978"
          strokeWidth="2.6"
        />
        {/* Inner cream purfling binding */}
        <path
          d="M429 79
             C429 27, 472 11, 525 21
             C559 27, 575 46, 606 42
             C651 34, 686 0, 739 9
             C777 16, 790 56, 790 103
             C790 150, 777 190, 739 197
             C686 206, 651 172, 606 164
             C575 160, 559 179, 525 185
             C472 195, 429 179, 429 127 Z"
          fill="none"
          stroke="#EDE0C8"
          strokeOpacity="0.45"
          strokeWidth="1"
        />

        {/* Teardrop Tortoiseshell Pickguard */}
        <path
          d="M548 152 C572 156, 608 144, 634 160 C650 170, 646 196, 612 198 C574 200, 532 180, 548 152 Z"
          fill="#4A1710"
          fillOpacity="0.72"
          stroke="#EDE0C8"
          strokeOpacity="0.32"
          strokeWidth="1"
        />

        {/* Soundhole & Abalone Concentric Rosette (Click to Strum Full Chord!) */}
        <g
          onClick={() => onStrumChord('down')}
          className="cursor-pointer"
        >
          <circle cx="558" cy="103" r="55" fill="none" stroke="#C9A978" strokeOpacity="0.35" strokeWidth="1.2" />
          <circle cx="558" cy="103" r="50" fill="none" stroke={accentHex} strokeOpacity="0.55" strokeWidth="2.2" strokeDasharray="5 3" />
          <circle cx="558" cy="103" r="46" fill="none" stroke="#EDE0C8" strokeOpacity="0.72" strokeWidth="1.6" />
          <circle cx="558" cy="103" r="43" fill="#0B0705" stroke={accentHex} strokeOpacity="0.65" strokeWidth="1.5" />
        </g>

        {/* Sculpted Winged Ebony Belly Bridge & Compensated Bone Saddle */}
        <path
          d="M665 55 L679 55 Q680 69, 688 73 L688 133 Q680 137, 679 151 L665 151 Q662 103, 665 55 Z"
          fill="#150C09"
          stroke="#C9A978"
          strokeWidth="1.2"
        />
        <line x1="670" y1="75" x2="672" y2="131" stroke="#F5ECD7" strokeWidth="3.2" strokeLinecap="round" />
        {stringY.map((sy, idx) => (
          <g key={idx}>
            <circle cx="680" cy={sy} r="2.4" fill="#F5ECD7" />
            <circle cx="680" cy={sy} r="0.9" fill={accentHex} />
          </g>
        ))}

        {/* Sculpted Crowned Headstock (Left side: x = 14 .. 108) */}
        <path
          d="M108 73 L28 67 Q15 73, 18 88 Q12 103, 18 118 Q15 133, 28 139 L108 133 Z"
          fill="#22140E"
          stroke="#C9A978"
          strokeWidth="1.8"
        />
        {[38, 60, 82].map((px) =>
          [57, 149].map((py) => (
            <g key={`${px}-${py}`}>
              <line x1={px} y1={py > 100 ? py - 10 : py + 10} x2={px} y2={py} stroke="#9CA3AF" strokeWidth="2" />
              <ellipse cx={px} cy={py} rx="5.2" ry="3.2" fill="#E5E7EB" />
              <circle cx={px} cy={py > 100 ? 123 : 83} r="2.6" fill="#CBD5E1" />
            </g>
          ))
        )}
        {/* Strings fanning past the Nut onto the 6 Headstock Tuning Posts */}
        {[
          [78, 82, 83],
          [88, 60, 83],
          [98, 38, 83],
          [108, 38, 123],
          [118, 60, 123],
          [128, 82, 123],
        ].map(([sy, px, py], i) => (
          <line key={`fan-${i}`} x1="106" y1={sy} x2={px} y2={py} stroke={i < 4 ? '#D4A872' : '#E2E8F0'} strokeOpacity="0.7" strokeWidth="1.2" />
        ))}
        <text x="60" y="105" textAnchor="middle" fill="#F5ECD7" fillOpacity="0.65" fontSize="8" fontStyle="italic" fontWeight="bold">
          ARmonize
        </text>

        {/* Rosewood Fretboard (x = 110 .. 500) */}
        <polygon
          points="110,73 500,69 500,137 110,133"
          fill="url(#rosewoodNeckGrad)"
          stroke="#C9A978"
          strokeWidth="1.5"
        />

        {/* Bone Nut */}
        <rect x="106" y="72" width="5" height="62" rx="1.5" fill="#F5ECD7" />

        {/* Frets 1..10 */}
        {[168, 222, 272, 318, 360, 396, 428, 456, 480].map((fx, i) => (
          <g key={fx}>
            <line x1={fx} y1="72" x2={fx} y2="134" stroke="#D6D3CD" strokeOpacity="0.68" strokeWidth={i < 5 ? '2' : '1.3'} />
            {i < 5 && (
              <text
                x={(fx + (i === 0 ? 110 : [168, 222, 272, 318][i - 1])) / 2}
                y="151"
                textAnchor="middle"
                fill="#A1A1AA"
                fontSize="9"
                fontFamily="monospace"
              >
                Fret {i + 1}
              </text>
            )}
          </g>
        ))}

        {/* Pearloid Fret Inlays (Frets 3, 5, 7) */}
        {[247, 339, 412].map((ix) => (
          <circle key={ix} cx={ix} cy="103" r="3.2" fill="#F5ECD7" fillOpacity="0.55" />
        ))}

        {/* 6 Interactive Acoustic Strings (Drag or Click across strings!) */}
        {stringY.map((sy, idx) => {
          const isVib = vibratingStrings.includes(idx);
          const strState = chord?.strings?.[idx];
          const isMuted = strState?.fret === -1;
          const strokeW = isVib ? 2.6 : 2.0 - idx * 0.18;
          const baseCol = idx < 4 ? '#D4A872' : '#E2E8F0';

          return (
            <g key={idx}>
              {/* Invisible wide hit-target for effortless mouse/touch strumming */}
              <line
                x1="110"
                y1={sy}
                x2="672"
                y2={sy}
                stroke="transparent"
                strokeWidth="11"
                onPointerEnter={() => handleStringEnter(idx)}
                onClick={() => onPluckString(idx)}
                className="cursor-pointer"
              />
              {isVib ? (
                <path
                  d={`M110 ${sy} Q 390 ${sy - 7}, 672 ${sy}`}
                  fill="none"
                  stroke="#FFFBEB"
                  strokeWidth={strokeW}
                />
              ) : (
                <line
                  x1="110"
                  y1={sy}
                  x2="672"
                  y2={sy}
                  stroke={baseCol}
                  strokeOpacity={isMuted ? 0.35 : 0.92}
                  strokeDasharray={palette.useShapeCues && isMuted ? '4 4' : undefined}
                  strokeWidth={strokeW}
                  pointerEvents="none"
                />
              )}
            </g>
          );
        })}

        {/* Illuminated Active Chord Finger Markers on Fretboard */}
        {chord?.strings?.map((s, sIdx) => {
          const sy = stringY[sIdx];
          if (s.fret === 0) {
            return (
              <circle
                key={sIdx}
                cx="97"
                cy={sy}
                r="4.2"
                fill="none"
                stroke="#6EE7B7"
                strokeWidth="1.8"
              />
            );
          }
          if (s.fret === -1) {
            return (
              <text
                key={sIdx}
                x="97"
                y={sy + 3.5}
                textAnchor="middle"
                fill="#F87171"
                fontSize="11"
                fontWeight="700"
              >
                ×
              </text>
            );
          }
          if (s.fret >= 1 && s.fret <= 5) {
            const mx = (fretX[s.fret - 1] + fretX[s.fret]) / 2;
            return (
              <g key={sIdx}>
                <circle cx={mx} cy={sy} r="7.5" fill={accentHex} stroke="#FFFFFF" strokeWidth="1.5" />
                <text
                  x={mx}
                  y={sy + 3.2}
                  textAnchor="middle"
                  fill={palette.onPrimaryTextHex || '#FFFFFF'}
                  fontSize="9"
                  fontWeight="800"
                >
                  {s.finger || ''}
                </text>
              </g>
            );
          }
          return null;
        })}
      </svg>
    </div>
  );
}

export default function LandingPage({
  onLaunchSimulator,
  onDirectStrum,
  chords = [],
  activeChordId = 'G',
  onSelectChord,
  colorBlindMode = 'standard',
  onColorBlindCycle,
  onColorBlindSelect,
  lowVisionMode = false,
  onLowVisionToggle,
  voiceCommandsEnabled = false,
  voiceCommandsState = null,
  onVoiceCommandsToggle,
  theme = 'dark',
  onThemeToggle,
}) {
  const [previewChord, setPreviewChord] = useState(activeChordId || 'G');
  const [activeSignFingers, setActiveSignFingers] = useState(3); // 3 fingers = G Major
  const [vibratingStrings, setVibratingStrings] = useState([]);
  const [activeFaq, setActiveFaq] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const cbPalette = getColorBlindPalette(colorBlindMode, theme);
  const isCbActive = colorBlindMode !== 'standard';
  const selectedChordObj = chords.find((c) => c.id === previewChord) || chords[0];

  // GPU-friendly IntersectionObserver scroll reveal (with fallback so nothing stays hidden)
  useEffect(() => {
    const nodes = document.querySelectorAll('.reveal-section');
    if (!('IntersectionObserver' in window)) {
      nodes.forEach((n) => n.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, []);

  const triggerStringAnimation = (indices = [0, 1, 2, 3, 4, 5], direction = 'down') => {
    const ordered = direction === 'up' ? [...indices].reverse() : indices;
    ordered.forEach((sIdx, step) => {
      setTimeout(() => {
        setVibratingStrings((prev) => (prev.includes(sIdx) ? prev : [...prev, sIdx]));
        setTimeout(() => {
          setVibratingStrings((prev) => prev.filter((x) => x !== sIdx));
        }, 420);
      }, step * 24);
    });
  };

  const handleTestStrum = (chordId, direction = 'down') => {
    if (chordId === 'MUTED') {
      setActiveSignFingers(0);
      triggerStringAnimation([0, 1, 2, 3, 4, 5], direction);
      if (onDirectStrum) onDirectStrum(direction, 0.85, 'MUTED');
      return;
    }

    const cid = chordId || previewChord;
    setPreviewChord(cid);
    if (onSelectChord) onSelectChord(cid);

    const signLookup = { C: 1, Em: 2, G: 3, D: 4 };
    if (signLookup[cid] !== undefined) {
      setActiveSignFingers(signLookup[cid]);
    }

    const chordRef = chords.find((c) => c.id === cid) || selectedChordObj;
    const unmuted = chordRef?.strings
      ? chordRef.strings.map((s, idx) => (s.fret !== -1 ? idx : -1)).filter((i) => i !== -1)
      : [0, 1, 2, 3, 4, 5];

    triggerStringAnimation(unmuted, direction);
    if (onDirectStrum) {
      onDirectStrum(direction, 0.9, cid);
    }
  };

  const handlePluckSingle = (stringIdx) => {
    triggerStringAnimation([stringIdx], 'down');
    if (onDirectStrum) {
      onDirectStrum('down', 0.78, previewChord);
    }
  };

  const handSignCards = [
    { fingers: 1, chordId: 'C', title: 'C Major', tag: 'Index Finger', badge: '1 Finger' },
    { fingers: 2, chordId: 'Em', title: 'E Minor', tag: 'Index + Middle', badge: '2 Fingers' },
    { fingers: 3, chordId: 'G', title: 'G Major', tag: 'Index + Mid + Ring', badge: '3 Fingers' },
    { fingers: 4, chordId: 'D', title: 'D Major', tag: 'All 4 Fingers', badge: '4 Fingers' },
    { fingers: 0, chordId: 'MUTED', title: 'Muted "chk"', tag: 'Closed Fist', badge: 'Percussive' },
  ];

  const faqs = [
    {
      q: 'Do I need a physical guitar, pick, or wearable sensor?',
      a: 'Zero hardware needed. Any standard laptop webcam or smartphone selfie camera tracks 21 3D landmarks on both hands directly in your browser.',
    },
    {
      q: 'Is my camera feed ever recorded or sent to a server?',
      a: 'Never. MediaPipe HandLandmarker runs 100% locally on your device via WebAssembly and WebGL GPU acceleration. Your camera stream never leaves your screen.',
    },
    {
      q: 'How do two-hand chords and strumming work together?',
      a: 'Hold 1 to 4 fingers on your fretting hand to lock in C, Em, G, or D (or make a fist to palm-mute), then sweep your strumming hand across the strings over the soundhole.',
    },
    {
      q: 'Does ARmonize support color-blind players and light/dark environments?',
      a: 'Yes! Choose from 7 clinically tuned vision palettes (Okabe-Ito, Protanopia, Deuteranopia, Tritanopia, Achromatopsia, and 21:1 AAA High-Contrast) paired with geometric shape cues plus Light & Dark Studio themes.',
    },
  ];

  return (
    <div className="min-h-[100dvh] bg-slate-50 text-slate-900 dark:bg-[#050508] dark:text-zinc-100 font-sans selection:bg-crimson selection:text-white overflow-x-hidden transition-colors duration-500">
      {/* ── Ambient Studio Mesh Lighting ── */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-48 left-1/2 -translate-x-1/2 w-[920px] h-[560px] bg-gradient-to-b from-crimson/15 via-amber-500/8 dark:from-crimson/22 dark:via-amber-700/10 to-transparent blur-[140px] rounded-full" />
        <div className="absolute top-[38%] -left-40 w-[520px] h-[520px] bg-crimson/8 dark:bg-crimson/12 blur-[130px] rounded-full" />
        <div className="absolute top-[65%] -right-40 w-[560px] h-[560px] bg-emerald-500/8 dark:bg-teal-900/15 blur-[140px] rounded-full" />
      </div>

      {/* ── Floating "Fluid Island" Pill Navbar ── */}
      <div className="sticky top-4 z-40 px-4">
        <nav
          aria-label="Primary Navigation"
          className="max-w-6xl mx-auto px-4 sm:px-6 py-3 rounded-full bg-white/85 dark:bg-zinc-950/80 border border-slate-900/10 dark:border-white/10 backdrop-blur-xl shadow-[0_12px_40px_rgba(15,23,42,0.08)] dark:shadow-[0_16px_48px_rgba(0,0,0,0.65)] flex items-center justify-between gap-3"
        >
          <a href="#top" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-crimson to-crimson-dark p-[1.5px] shadow-md shadow-crimson/25">
              <div className="w-full h-full rounded-full bg-white dark:bg-[#09090d] flex items-center justify-center">
                <Guitar className="w-4 h-4 text-crimson transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:rotate-12" />
              </div>
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              AR<span className="text-crimson">monize</span>
            </span>
          </a>

          <div className="hidden lg:flex items-center gap-7 text-xs font-semibold tracking-wide text-slate-600 dark:text-zinc-400">
            <a href="#interactive-stage" className="hover:text-slate-950 dark:hover:text-white transition-colors">Interactive Guitar</a>
            <a href="#hand-signs" className="hover:text-slate-950 dark:hover:text-white transition-colors">Hand Signs</a>
            <a href="#showcase" className="hover:text-slate-950 dark:hover:text-white transition-colors">Studio Tech</a>
            <a href="#soundboard" className="hover:text-slate-950 dark:hover:text-white transition-colors">Chord Deck</a>
            <a href="#faq" className="hover:text-slate-950 dark:hover:text-white transition-colors">FAQ</a>
          </div>

          <div className="flex items-center gap-2">
            {onVoiceCommandsToggle && (
              <button
                type="button"
                onClick={onVoiceCommandsToggle}
                role="switch"
                aria-checked={voiceCommandsEnabled}
                aria-label={voiceCommandsEnabled ? 'Disable Voice Commands' : 'Enable Voice Commands'}
                title='Hands-Free Voice Commands (Say "Start AR", "Next chord", "Strum", "Play C Major")'
                className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-bold border transition-all duration-300 ${
                  voiceCommandsEnabled
                    ? voiceCommandsState?.error
                      ? 'bg-rose-600 border-rose-400 text-white shadow-md'
                      : 'bg-emerald-500/20 border-emerald-500 text-emerald-900 dark:text-emerald-200 shadow-md'
                    : 'bg-slate-100/90 border-slate-200 text-slate-700 hover:bg-slate-200/80 dark:bg-white/5 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/10'
                }`}
              >
                {voiceCommandsEnabled && !voiceCommandsState?.error ? (
                  <Mic className={`w-3.5 h-3.5 text-emerald-500 ${voiceCommandsState?.isListening ? 'animate-pulse' : ''}`} aria-hidden="true" />
                ) : (
                  <MicOff className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                )}
                <span className="hidden md:inline">
                  {!voiceCommandsEnabled
                    ? 'Voice Mic'
                    : voiceCommandsState?.error
                      ? 'Mic Blocked'
                      : voiceCommandsState?.lastCommandLabel
                        ? `✓ ${voiceCommandsState.lastCommandLabel}`
                        : 'Listening...'}
                </span>
              </button>
            )}

            {onLowVisionToggle && (
              <button
                type="button"
                onClick={onLowVisionToggle}
                role="switch"
                aria-checked={lowVisionMode}
                aria-label={lowVisionMode ? 'Disable Low Vision Mode' : 'Enable Low Vision Mode'}
                title="Low Vision / Legally Blind Mode (High-Contrast Yellow/Black, Large UI & Thick AR Strings — Shortcut: L)"
                className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-bold border transition-all duration-300 ${
                  lowVisionMode
                    ? 'bg-crimson border-crimson text-black shadow-md'
                    : 'bg-slate-100/90 border-slate-200 text-slate-700 hover:bg-slate-200/80 dark:bg-white/5 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/10'
                }`}
              >
                <Contrast className={`w-3.5 h-3.5 ${lowVisionMode ? 'text-black' : 'text-amber-500'}`} aria-hidden="true" />
                <span className="hidden sm:inline">{lowVisionMode ? 'Low Vision: ON' : 'Low Vision'}</span>
              </button>
            )}

            {onThemeToggle && (
              <button
                onClick={onThemeToggle}
                aria-pressed={theme === 'light'}
                aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                className="flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold border bg-slate-100/90 border-slate-200 text-slate-700 hover:bg-slate-200/80 dark:bg-white/5 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/10 transition-all duration-300"
              >
                {theme === 'dark' ? (
                  <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-slate-700" aria-hidden="true" />
                )}
                <span className="hidden xl:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
              </button>
            )}

            {onColorBlindCycle && (
              <button
                onClick={onColorBlindCycle}
                aria-pressed={isCbActive}
                title={`Vision Mode: ${cbPalette.label} (Click to cycle 7 modes)`}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold border transition-all duration-300 ${
                  isCbActive
                    ? 'bg-crimson/15 border-crimson text-slate-900 dark:text-white'
                    : 'bg-slate-100/90 border-slate-200 text-slate-700 hover:bg-slate-200/80 dark:bg-white/5 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/10'
                }`}
              >
                <Eye className="w-3.5 h-3.5 text-crimson" aria-hidden="true" />
                <span className="hidden sm:inline">{cbPalette.shortLabel}</span>
              </button>
            )}

            <button
              onClick={onLaunchSimulator}
              className="group flex items-center gap-2.5 pl-4 pr-1.5 py-1.5 rounded-full font-bold text-xs bg-crimson text-white shadow-lg shadow-crimson/30 active:scale-[0.98] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
            >
              <span>Launch AR</span>
              <span className="w-6 h-6 rounded-full bg-black/15 dark:bg-white/20 flex items-center justify-center transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </button>

            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Navigation Menu"
              aria-expanded={mobileMenuOpen}
              className="lg:hidden p-2 rounded-full border border-slate-200 dark:border-white/10 text-slate-700 dark:text-zinc-300"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </nav>

        {/* Actionable Voice Command Diagnostic Alert on Landing Page */}
        {voiceCommandsEnabled && voiceCommandsState?.error && (
          <div
            role="alert"
            className="mt-2 max-w-2xl mx-auto px-4 py-3 rounded-2xl bg-rose-950/95 border-2 border-rose-400 text-white shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs font-semibold"
          >
            <div className="flex items-start gap-2">
              <MicOff className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="leading-snug">{voiceCommandsState.error}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {voiceCommandsState.canUsePulseFallback && voiceCommandsState.enablePulseFallback && (
                <button
                  type="button"
                  onClick={voiceCommandsState.enablePulseFallback}
                  className="px-3 py-1.5 rounded-lg bg-emerald-400 text-black font-extrabold hover:bg-emerald-300 shrink-0"
                >
                  Offline Voice/Clap Mode
                </button>
              )}
              {voiceCommandsState.isSupported && voiceCommandsState.retry && (
                <button
                  type="button"
                  onClick={voiceCommandsState.retry}
                  className="px-2.5 py-1.5 rounded-lg bg-white text-black font-bold hover:opacity-90 shrink-0"
                >
                  Retry
                </button>
              )}
            </div>
          </div>
        )}

        {/* Mobile Dropdown Pill */}
        {mobileMenuOpen && (
          <div className="lg:hidden mt-2 max-w-6xl mx-auto p-4 rounded-3xl bg-white/95 dark:bg-zinc-950/95 border border-slate-200 dark:border-white/10 backdrop-blur-xl shadow-2xl flex flex-col gap-2 text-sm font-semibold">
            {[
              ['#interactive-stage', 'Interactive Guitar'],
              ['#hand-signs', 'Two-Hand Chord Signs'],
              ['#showcase', 'Studio Visuals & Accessibility'],
              ['#soundboard', 'Chord Audition Deck'],
              ['#faq', 'FAQ'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                onClick={() => setMobileMenuOpen(false)}
                className="px-4 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
              >
                {label}
              </a>
            ))}
          </div>
        )}
      </div>

      {/* ── Split Hero Section with Photorealistic AR Studio Monitor ── */}
      <header id="top" className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-20 lg:pt-16 lg:pb-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Editorial Column */}
          <div className="lg:col-span-6 text-left space-y-6">
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-white/[0.04] border border-slate-200/90 dark:border-white/10 text-[11px] uppercase tracking-[0.18em] font-bold text-slate-700 dark:text-zinc-300 shadow-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span>MediaPipe Dual-Hand Vision • Tone.js DSP</span>
            </div>

            <h1 className="font-display text-4xl sm:text-6xl xl:text-[4.1rem] font-bold tracking-tight leading-[1.05] text-slate-950 dark:text-white">
              Hold the Air.
              <br />
              <span className="bg-gradient-to-r from-crimson via-purple-400 to-fuchsia-400 bg-clip-text text-transparent">
                Strum Real Chords.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-zinc-400 max-w-xl leading-relaxed">
              ARmonize projects a responsive 6-string Acoustic or Electric guitar onto your live camera feed.
              Form chords with natural finger signs on your left hand, dial in Distortion, Reverb, and Delay pedals,
              and strum standing-wave strings with your right—zero physical hardware required.
            </p>

            {/* Button-in-Button CTAs */}
            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <button
                onClick={onLaunchSimulator}
                className="group flex items-center gap-3.5 pl-6 pr-2 py-2 rounded-full font-bold text-sm sm:text-base bg-crimson text-white shadow-[0_18px_40px_-10px_rgb(var(--color-accent-rgb)/0.55)] active:scale-[0.98] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                <span>Open Live AR Camera</span>
                <span className="w-9 h-9 rounded-full bg-black/15 dark:bg-white/20 flex items-center justify-center transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:scale-105">
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </button>

              <button
                onClick={() => handleTestStrum(previewChord, 'down')}
                className="flex items-center gap-2.5 px-6 py-3.5 rounded-full font-bold text-sm bg-white hover:bg-slate-100 text-slate-900 border border-slate-200/90 shadow-sm dark:bg-white/[0.05] dark:hover:bg-white/[0.10] dark:text-white dark:border-white/10 active:scale-[0.98] transition-all duration-300"
              >
                <Volume2 className="w-4 h-4 text-crimson" aria-hidden="true" />
                <span>Hear {selectedChordObj?.name || 'G Major'} Now</span>
              </button>
            </div>

            {/* Compact Studio Spec Strip */}
            <div className="pt-4 grid grid-cols-3 gap-3 max-w-lg">
              {[
                { val: '21-Pt', label: '3D Hand Skeleton' },
                { val: '< 12ms', label: 'Audio LookAhead' },
                { val: '7 Modes', label: 'Vision Accessible' },
              ].map((stat, i) => (
                <div
                  key={i}
                  className="p-3.5 rounded-2xl bg-white/80 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10"
                >
                  <div className="font-display text-xl sm:text-2xl font-bold text-slate-950 dark:text-white">
                    {stat.val}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 mt-0.5">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Double-Bezel AR Studio Monitor with Real Visual Artwork */}
          <div className="lg:col-span-6">
            <div className="p-2 rounded-[2rem] bg-slate-900/5 dark:bg-white/[0.04] ring-1 ring-slate-900/10 dark:ring-white/10 shadow-[0_28px_80px_-20px_rgba(15,23,42,0.28)] dark:shadow-[0_32px_90px_-20px_rgba(0,0,0,0.85)]">
              <div className="relative rounded-[calc(2rem-0.5rem)] overflow-hidden bg-zinc-950 aspect-[16/10] group">
                <img
                  src="/images/hand-gesture-tracking.jpg"
                  alt="Musician playing a glowing holographic AR acoustic guitar with 21-point hand tracking landmarks"
                  className="w-full h-full object-cover transform -scale-x-100 transition-transform duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.03] group-hover:-scale-x-[1.03]"
                />
                {/* Cinematic vignette overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/35 pointer-events-none" />

                {/* Top-Left Live AR Telemetry Pill */}
                <div className="absolute top-3.5 left-3.5 flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/70 border border-white/15 backdrop-blur-md text-[11px] font-mono text-emerald-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                  <span>MediaPipe GPU • 2 Hands Locked</span>
                </div>

                {/* Top-Right Active Chord HUD Pill */}
                <div className="absolute top-3.5 right-3.5 px-3 py-1.5 rounded-full bg-black/70 border border-white/15 backdrop-blur-md text-[11px] font-mono text-amber-200">
                  ✓ {selectedChordObj?.name || 'G Major'} ({activeSignFingers === 0 ? 'Mute' : `${activeSignFingers}F`})
                </div>

                {/* Bottom Overlay Bar: Live Audio Spectrum + Quick Launch */}
                <div className="absolute bottom-3.5 inset-x-3.5 flex items-end justify-between gap-3">
                  <div className="px-3.5 py-2 rounded-2xl bg-black/70 border border-white/15 backdrop-blur-md flex items-center gap-3">
                    <div className="flex items-end gap-1 h-5" aria-hidden="true">
                      {[0.45, 0.9, 0.65, 1, 0.55, 0.85, 0.4, 0.75].map((h, idx) => (
                        <span
                          key={idx}
                          style={{
                            height: `${Math.round(h * 100)}%`,
                            animationDelay: `${idx * 110}ms`,
                          }}
                          className="w-1 rounded-full bg-emerald-400 animate-eq-bar"
                        />
                      ))}
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-white leading-tight">Live AR Camera View</div>
                      <div className="text-[10px] text-zinc-400 font-mono">960×540 Selfie Mirror • Zero Upload</div>
                    </div>
                  </div>

                  <button
                    onClick={onLaunchSimulator}
                    className="px-4 py-2.5 rounded-full bg-white text-slate-950 hover:bg-crimson hover:text-white font-bold text-xs shadow-xl transition-colors duration-300 flex items-center gap-1.5"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Enter Studio</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ── Interactive Full-Scale SVG Acoustic Guitar Stage ── */}
      <section id="interactive-stage" className="reveal-section relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="p-2 rounded-[2.25rem] bg-slate-900/5 dark:bg-white/[0.03] ring-1 ring-slate-900/10 dark:ring-white/10">
          <div className="rounded-[calc(2.25rem-0.5rem)] bg-white dark:bg-[#090a10] border border-slate-200/80 dark:border-white/10 p-6 sm:p-10 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200/80 dark:border-white/10">
              <div>
                <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-crimson font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Interactive Acoustic Guitar Stage</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white mt-1">
                  Drag Across the Strings or Click Any Chord
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleTestStrum(previewChord, 'down')}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-crimson text-white shadow-md shadow-crimson/25 active:scale-95 transition-transform"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                  <span>Down Strum</span>
                </button>
                <button
                  onClick={() => handleTestStrum(previewChord, 'up')}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-white/10 dark:hover:bg-white/15 dark:text-white active:scale-95 transition-all"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                  <span>Up Strum</span>
                </button>
              </div>
            </div>

            {/* Full-Body Playable Vector Guitar */}
            <div className="my-6 px-2 sm:px-6 py-4 rounded-3xl bg-gradient-to-b from-slate-900 via-[#0d0f17] to-slate-950 border border-slate-800 dark:border-white/10">
              <InteractiveGuitarStage
                chord={selectedChordObj}
                vibratingStrings={vibratingStrings}
                onStrumChord={(dir) => handleTestStrum(previewChord, dir)}
                onPluckString={handlePluckSingle}
                accentHex={cbPalette.primaryHex}
                palette={cbPalette}
              />
            </div>

            {/* Chord Quick-Switch Pills */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400 mr-1">
                  Active Chord:
                </span>
                {chords.slice(0, 7).map((c) => {
                  const active = previewChord === c.id;
                  return (
                    <button
                      key={c.id}
                      onClick={() => handleTestStrum(c.id, 'down')}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all duration-300 ${
                        active
                          ? 'bg-crimson text-white shadow-md shadow-crimson/35 scale-105'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-white/[0.05] dark:hover:bg-white/[0.12] dark:text-zinc-300'
                      }`}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>

              <span className="text-xs font-mono text-slate-500 dark:text-zinc-400">
                Tip: Swipe your mouse vertically over the 6 strings!
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Visual Two-Hand Finger-Sign Chord Guide (5 Illustrated Hand Cards) ── */}
      <section id="hand-signs" className="reveal-section relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <span className="inline-block px-3 py-1 rounded-full text-[10px] font-mono uppercase tracking-[0.2em] bg-crimson/10 text-crimson font-bold mb-3">
              Two-Hand Gesture Control
            </span>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-white">
              Show Finger Signs. Strum the Soundhole.
            </h2>
          </div>
          <p className="text-sm sm:text-base text-slate-600 dark:text-zinc-400 max-w-md">
            Click any illustrated hand sign below to hear how your left-hand gesture selects chords—or
            close your fist for a percussive acoustic string slap.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {handSignCards.map((card) => {
            const isSelected = activeSignFingers === card.fingers;
            return (
              <button
                key={card.fingers}
                type="button"
                onClick={() => handleTestStrum(card.chordId, 'down')}
                className={`group p-1.5 rounded-[1.75rem] text-left transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.98] ${
                  isSelected
                    ? 'bg-gradient-to-b from-crimson/35 to-crimson/10 ring-2 ring-crimson shadow-xl shadow-crimson/15 -translate-y-1'
                    : 'bg-slate-900/5 dark:bg-white/[0.03] ring-1 ring-slate-900/10 dark:ring-white/10 hover:-translate-y-1'
                }`}
              >
                <div className="h-full rounded-[calc(1.75rem-0.375rem)] bg-white dark:bg-[#0b0c12] p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-zinc-300 font-semibold">
                      {card.badge}
                    </span>
                    <Volume2 className={`w-3.5 h-3.5 ${isSelected ? 'text-crimson' : 'text-slate-400 dark:text-zinc-500'}`} />
                  </div>

                  {/* Custom Illustrated Hand SVG */}
                  <div className="my-2 text-slate-700 dark:text-zinc-200">
                    <HandSignIllustration
                      fingers={card.fingers}
                      active={isSelected}
                      accentHex={cbPalette.primaryHex}
                    />
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-white/5">
                    <div className="font-display text-lg font-bold text-slate-950 dark:text-white group-hover:text-crimson transition-colors">
                      {card.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">{card.tag}</div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── Asymmetrical Bento Showcase (Photorealistic Acoustic DSP + 7 Vision Modes + Illustrated Steps) ── */}
      <section id="showcase" className="reveal-section relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Bento Card 1 (7 Cols): Macro Standing-Wave Acoustic Engine */}
          <div className="lg:col-span-7 p-2 rounded-[2rem] bg-slate-900/5 dark:bg-white/[0.04] ring-1 ring-slate-900/10 dark:ring-white/10">
            <div className="h-full rounded-[calc(2rem-0.5rem)] overflow-hidden bg-white dark:bg-[#090a10] border border-slate-200/70 dark:border-white/10 flex flex-col justify-between">
              <div className="relative h-64 sm:h-72 overflow-hidden bg-black">
                <img
                  src="/images/acoustic-soundwave.jpg"
                  alt="Close-up of bronze acoustic guitar strings vibrating in standing sine waves over an abalone soundhole rosette"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#090a10] via-transparent to-black/30" />
                <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-black/65 border border-white/15 backdrop-blur-md text-[10px] font-mono uppercase tracking-widest text-amber-300">
                  Tone.js Acoustic &amp; Electric Multi-Sample DSP
                </div>
              </div>

              <div className="p-6 sm:p-8 space-y-4">
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
                  Real Guitar Multi-Samples &amp; Live Stompbox Pedalboard
                </h3>
                <p className="text-sm sm:text-base text-slate-600 dark:text-zinc-400 leading-relaxed">
                  Each of the 6 strings runs on its own dedicated polyphonic voice with 15–25ms
                  velocity-adaptive stagger, real recorded Acoustic &amp; Electric multi-samples,
                  and a live Electric Pedalboard with Distortion, Reverb, Delay, and 1-click Tone Presets.
                </p>
              </div>
            </div>
          </div>

          {/* Bento Card 2 (5 Cols): Interactive 7-Mode Color-Blind & Vision Accessibility Studio */}
          <div className="lg:col-span-5 p-2 rounded-[2rem] bg-slate-900/5 dark:bg-white/[0.04] ring-1 ring-slate-900/10 dark:ring-white/10">
            <div className="h-full rounded-[calc(2rem-0.5rem)] bg-white dark:bg-[#090a10] border border-slate-200/70 dark:border-white/10 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-crimson/10 text-crimson text-[10px] font-mono uppercase tracking-[0.18em] font-bold mb-3">
                  <Eye className="w-3.5 h-3.5" />
                  <span>7 Vision Palettes + Shape Cues</span>
                </div>
                <h3 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
                  Built for Every Pair of Eyes
                </h3>
                <p className="text-sm text-slate-600 dark:text-zinc-400 mt-2">
                  Click any palette below to preview how ARmonize adapts colors and adds geometric
                  finger-shape badges (`■ 1`, `● 2`, `◆ 3`, `▲ 4`) live:
                </p>
              </div>

              <div className="space-y-2">
                {COLOR_BLIND_MODE_ORDER.map((modeId) => {
                  const m = COLOR_BLIND_MODES[modeId];
                  const selected = colorBlindMode === modeId;
                  return (
                    <button
                      key={modeId}
                      type="button"
                      onClick={() =>
                        onColorBlindSelect ? onColorBlindSelect(modeId) : onColorBlindCycle?.()
                      }
                      className={`w-full px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-all ${
                        selected
                          ? 'bg-crimson/15 border-crimson text-slate-950 dark:text-white shadow-sm'
                          : 'bg-slate-50 hover:bg-slate-100 border-slate-200/80 text-slate-700 dark:bg-white/[0.03] dark:hover:bg-white/[0.07] dark:border-white/10 dark:text-zinc-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex items-center -space-x-1 shrink-0">
                          {m.swatches.map((hex, i) => (
                            <span
                              key={i}
                              style={{ backgroundColor: hex }}
                              className="w-3.5 h-3.5 rounded-full ring-1 ring-black/20 dark:ring-white/25"
                            />
                          ))}
                        </div>
                        <span className="text-xs font-bold truncate">{m.label}</span>
                      </div>
                      {selected && <Check className="w-4 h-4 text-crimson shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bento Card 3 (12 Cols): Illustrated 3-Step Storyboard */}
          <div className="lg:col-span-12 p-2 rounded-[2rem] bg-slate-900/5 dark:bg-white/[0.04] ring-1 ring-slate-900/10 dark:ring-white/10">
            <div className="rounded-[calc(2rem-0.5rem)] bg-white dark:bg-[#090a10] border border-slate-200/70 dark:border-white/10 p-6 sm:p-10">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  {
                    step: '01',
                    title: 'Frame Your Upper Body',
                    desc: 'Allow camera access in landscape view. Your live feed stays 100% private in local GPU memory.',
                  },
                  {
                    step: '02',
                    title: 'Hold 1–4 Fingers on Neck',
                    desc: 'Raise 1 (C), 2 (Em), 3 (G), or 4 (D) fingers on the left side—stabilized across 5 frames with zero flicker.',
                  },
                  {
                    step: '03',
                    title: 'Strum Across the Soundhole',
                    desc: 'Sweep your right hand down or up through the virtual strings to ring full chords with standing-wave physics.',
                  },
                ].map((item, idx) => (
                  <div
                    key={item.step}
                    className="p-5 rounded-3xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/10 flex flex-col justify-between gap-4 text-slate-800 dark:text-zinc-200"
                  >
                    <StepVisualScene index={idx} accentHex={cbPalette.primaryHex} />
                    <div>
                      <div className="text-xs font-mono font-bold text-crimson">STEP {item.step}</div>
                      <h3 className="font-display text-xl font-bold text-slate-950 dark:text-white mt-1">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400 mt-1.5 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Interactive Chord Diagram Deck ── */}
      <section id="soundboard" className="reveal-section relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="inline-block px-3 py-1 rounded-full text-[10px] font-mono uppercase tracking-[0.2em] bg-crimson/10 text-crimson font-bold mb-3">
            Chord Library Audition
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-950 dark:text-white">
            Tap Any Fretboard Diagram to Strum
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {chords.slice(0, 6).map((chord) => {
            const isSelected = previewChord === chord.id;
            return (
              <button
                key={chord.id}
                type="button"
                onClick={() => handleTestStrum(chord.id, 'down')}
                className={`p-1.5 rounded-[1.75rem] transition-all duration-300 active:scale-95 ${
                  isSelected
                    ? 'bg-crimson/25 ring-2 ring-crimson shadow-lg shadow-crimson/20 -translate-y-1'
                    : 'bg-slate-900/5 dark:bg-white/[0.03] ring-1 ring-slate-900/10 dark:ring-white/10 hover:-translate-y-1'
                }`}
              >
                <div className="rounded-[calc(1.75rem-0.375rem)] bg-white dark:bg-[#0b0c12] p-4 flex flex-col items-center gap-2">
                  <div className="font-display text-base font-bold text-slate-950 dark:text-white">
                    {chord.name}
                  </div>
                  <div className="scale-90 origin-center">
                    <ChordDiagram
                      chord={chord}
                      size="sm"
                      colorBlindMode={colorBlindMode}
                      theme={theme}
                    />
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-crimson font-semibold">
                    ▶ Audition
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── Sleek FAQ & Final Studio Launch Banner ── */}
      <section id="faq" className="reveal-section relative z-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-center text-slate-950 dark:text-white mb-8">
          Frequently Asked Questions
        </h2>
        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = activeFaq === idx;
            return (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#090a10] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setActiveFaq(isOpen ? null : idx)}
                  className="w-full px-6 py-4 text-left font-bold text-sm sm:text-base text-slate-900 dark:text-zinc-100 flex items-center justify-between gap-4"
                >
                  <span>{faq.q}</span>
                  <span
                    className={`text-xs transition-transform duration-300 ${
                      isOpen ? 'rotate-180 text-crimson' : 'text-slate-400'
                    }`}
                  >
                    ▼
                  </span>
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 pt-2 text-sm text-slate-600 dark:text-zinc-400 leading-relaxed border-t border-slate-100 dark:border-white/5">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Final Double-Bezel CTA Card */}
        <div className="mt-20 p-2 rounded-[2.25rem] bg-gradient-to-r from-crimson/25 via-amber-500/15 to-crimson/25 ring-1 ring-crimson/35">
          <div className="rounded-[calc(2.25rem-0.5rem)] bg-white dark:bg-[#090a10] px-6 py-12 sm:px-12 text-center space-y-5 relative overflow-hidden">
            <h2 className="font-display text-3xl sm:text-5xl font-bold text-slate-950 dark:text-white tracking-tight">
              Step Into the AR Guitar Studio
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-zinc-400 max-w-lg mx-auto">
              Raise your hands in front of your webcam and strum Acoustic or Electric chords in seconds.
            </p>
            <div className="pt-2 flex justify-center">
              <button
                onClick={onLaunchSimulator}
                className="group inline-flex items-center gap-3.5 pl-7 pr-2.5 py-2.5 rounded-full font-bold text-base bg-crimson text-white shadow-xl shadow-crimson/35 active:scale-[0.98] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
              >
                <Camera className="w-5 h-5" />
                <span>Launch ARmonize Simulator</span>
                <span className="w-9 h-9 rounded-full bg-black/15 dark:bg-white/20 flex items-center justify-center transition-transform duration-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="relative z-20 border-t border-slate-200/80 dark:border-white/5 py-8 text-xs text-slate-500 dark:text-zinc-500 font-mono">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Guitar className="w-4 h-4 text-crimson" />
            <span className="font-bold text-slate-800 dark:text-zinc-300">ARmonize</span>
            <span>• Spatial AR Acoustic &amp; Electric Guitar Studio</span>
          </div>
          <div>MediaPipe Vision • Tone.js Audio • 7-Mode Accessible</div>
        </div>
      </footer>
    </div>
  );
}
