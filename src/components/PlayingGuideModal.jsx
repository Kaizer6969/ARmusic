import React, { useState, useEffect, useCallback, useLayoutEffect, useRef } from 'react';
import {
  X,
  Hand,
  Zap,
  Guitar,
  Award,
  Sliders,
  Settings,
  Play,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  HelpCircle,
  Sparkles,
} from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';

const STORAGE_LANG_KEY = 'armonize_guide_lang';

/**
 * Interactive Spotlight Tour steps.
 * Each step targets either a real DOM element (`selector`) or a virtual AR canvas zone (`virtualRect`),
 * and clearly explains: (1) What it is / What it's for, and (2) How to use it.
 */
const TOUR_STEPS = [
  {
    id: 'ar-neck',
    icon: Hand,
    virtualRect: (vw, vh) => ({
      left: Math.round(vw * 0.14),
      top: Math.round(vh * 0.34),
      width: Math.round(vw * 0.36),
      height: Math.round(vh * 0.34),
    }),
    padding: 0,
    zoneTag: { fil: 'KALIWANG KAMAY • FRETBOARD', en: 'LEFT HAND • FRETBOARD' },
    fil: {
      title: 'AR Fretboard (Kaliwang Kamay)',
      whatFor:
        'Dito lumalabas ang neck ng AR guitar at ang color-coded finger markers ([1] Index, [2] Middle, [3] Ring, [4] Pinky) na nagsasabi kung saan pipindutin ang chord.',
      howTo:
        'Itaas ang kaliwang kamay sa kaliwang bahagi ng screen (1–1.5m mula sa camera). Kapag naka-on ang Auto-Fret Sync: 1 daliri = C, 2 = Em, 3 = G, 4 = D, nakasara (fist) = Muted ("chk").',
    },
    en: {
      title: 'AR Fretboard (Left Hand)',
      whatFor:
        'Shows the AR guitar neck and color-coded finger markers ([1] Index, [2] Middle, [3] Ring, [4] Pinky) so you know where to place your fingers for each chord.',
      howTo:
        'Raise your left hand on the left side of the screen (1–1.5m from camera). With Auto-Fret Sync on: 1 finger = C, 2 = Em, 3 = G, 4 = D, closed fist = Muted ("chk").',
    },
  },
  {
    id: 'ar-soundhole',
    icon: Zap,
    virtualRect: (vw, vh) => ({
      left: Math.round(vw * 0.52),
      top: Math.round(vh * 0.38),
      width: Math.round(vw * 0.32),
      height: Math.round(vh * 0.36),
    }),
    padding: 0,
    zoneTag: { fil: 'KANANG KAMAY • STRUM ZONE', en: 'RIGHT HAND • STRUM ZONE' },
    fil: {
      title: 'Soundhole & Strum Zone (Kanang Kamay)',
      whatFor:
        'Ito ang strumming area sa tapat ng soundhole (o pickups sa Electric Guitar) kung saan nade-detect ang galaw ng kanang kamay mo para patunugin ang strings.',
      howTo:
        'Ilagay ang kanang kamay dito hanggang lumabas ang tracking dot sa hintuturo, tapos igalaw pababa (↓) o pataas (↑). Kapag naka-off ang camera, pwede ring i-click o i-drag direkta ang strings.',
    },
    en: {
      title: 'Soundhole & Strum Zone (Right Hand)',
      whatFor:
        'This is the active strumming area over the soundhole (or pickups on Electric Guitar) that detects your hand motion to play the strings.',
      howTo:
        'Hold your right hand here until the fingertip tracking dot appears, then wave down (↓) or up (↑) through the strings. With camera off, you can also click or drag the strings directly.',
    },
  },
  {
    id: 'chord-selector',
    icon: Guitar,
    selector: '[data-tour="chord-selector"]',
    padding: 8,
    fil: {
      title: 'Chord Selector Bar',
      whatFor:
        'Dito makikita ang aktibong chord at kasalukuyang lesson, at dito ka rin pwedeng pumili ng chord nang mano-mano.',
      howTo:
        'Pindutin ang kahit anong chord button (C, G, D, Em, atbp.) para agad lumabas ang tamang puwesto ng daliri sa AR fretboard. Pindutin ang lesson title para magpalit ng lesson.',
    },
    en: {
      title: 'Chord Selector Bar',
      whatFor:
        'Displays your active chord and current lesson, and lets you switch chords manually anytime.',
      howTo:
        'Tap any chord button (C, G, D, Em, etc.) to immediately highlight its finger positions on the AR fretboard. Tap the lesson badge to switch lessons.',
    },
  },
  {
    id: 'instrument-switcher',
    icon: Sparkles,
    selector: '[data-tour="instrument-switcher"]',
    padding: 8,
    fil: {
      title: 'Instrument Switcher (Acoustic / Electric)',
      whatFor:
        'Pinapalitan nito ang tunog at 3D/AR itsura ng gitara sa pagitan ng Acoustic Guitar at Electric Guitar.',
      howTo:
        'Pindutin ang Acoustic o Electric. Kapag naka-Electric ka, lalabas din ang Pedals button sa tabi nito para ma-on/off ang Distortion, Reverb, at Delay.',
    },
    en: {
      title: 'Instrument Switcher (Acoustic / Electric)',
      whatFor:
        'Switches both the audio engine and AR guitar visuals between Acoustic Guitar and Electric Guitar.',
      howTo:
        'Click Acoustic or Electric. In Electric mode, a Pedals button appears beside it to toggle Distortion, Reverb, and Delay.',
    },
  },
  {
    id: 'assess-btn',
    icon: Award,
    selector: '[data-tour="assess-btn"]',
    padding: 8,
    fil: {
      title: 'Chord Assessment Button',
      whatFor:
        'Binubuksan nito ang real-time Chord Placement Assessment na nagtse-check kung tama ang puwesto ng bawat daliri mo sa gitara.',
      howTo:
        'Pindutin ang Assess, pumili ng level at Guided Placement o Memory Test, itapat ang mga daliri [1]–[4] sa AR fretboard, at i-hold nang ~1 segundo (o mag-strum) para ma-score.',
    },
    en: {
      title: 'Chord Assessment Button',
      whatFor:
        'Launches the real-time Chord Placement Assessment to test your finger accuracy on the AR fretboard.',
      howTo:
        'Click Assess, pick a level plus Guided Placement or Memory Test, match fingers [1]–[4] to the target dots, and hold steady ~1 second (or strum) to lock in each chord.',
    },
  },
  {
    id: 'studio-menu',
    icon: Sliders,
    selector: '[data-tour="studio-menu"]',
    padding: 8,
    fil: {
      title: 'Studio Tools Menu (☰)',
      whatFor:
        'Nandito ang lahat ng studio panels: Chords & Lessons, Assessment, Strum Zone Calibrator, Tuning, Effects, at Full Settings.',
      howTo:
        'Pindutin ang ☰ at piliin ang "Strum" kung gusto mong i-drag at baguhin ang laki ng Strum Zone, o piliin ang "Tuning" / "Effects" para i-customize ang tunog.',
    },
    en: {
      title: 'Studio Tools Menu (☰)',
      whatFor:
        'Opens the main studio panels: Chords & Lessons, Assessment, Strum Zone Calibrator, Tuning, Effects, and Full Settings.',
      howTo:
        'Click ☰ and select "Strum" to drag and resize your Strum Zone box, or open "Tuning" and "Effects" to customize your guitar tone.',
    },
  },
  {
    id: 'quick-settings',
    icon: Settings,
    selector: '[data-tour="quick-settings"]',
    padding: 8,
    fil: {
      title: 'Quick Settings & AR Controls',
      whatFor:
        'Mabilisang kontrol para sa Guitar Position (Fixed vs. Follow), Auto-Fret Sync, Camera On/Off, Dark/Light Theme, Vision (Color-Blind) Mode, at Debug overlay.',
      howTo:
        'Pindutin ang Settings para i-lock o ipa-follow ang gitara sa kamay mo, i-on ang Debug para makita ang STRUM_ZONE box, o buksan ang Audio & Full Settings para sa Strum Sensitivity.',
    },
    en: {
      title: 'Quick Settings & AR Controls',
      whatFor:
        'Quick toggles for Guitar Position (Fixed vs. Follow), Auto-Fret Sync, Camera On/Off, Dark/Light Theme, Vision (Color-Blind) Mode, and Debug diagnostics.',
      howTo:
        'Click Settings to toggle Fixed/Follow guitar tracking, turn on Debug to inspect the STRUM_ZONE box, or open Audio & Full Settings to adjust Strum Sensitivity.',
    },
  },
  {
    id: 'transport-controls',
    icon: Play,
    selector: '[data-tour="transport-controls"]',
    padding: 8,
    fil: {
      title: 'Practice Transport & Strum Bar',
      whatFor:
        'Kontrol ito para sa practice tempo at pagtugtog: Play/Pause ng drill, BPM speed, Metronome, Prev/Next chord, at manual Strum button.',
      howTo:
        'Pindutin ang Play para sabayan ang beat, i-adjust ang BPM kung masyadong mabilis o mabagal, o pindutin ang Strum button para marinig agad ang tunog ng chord.',
    },
    en: {
      title: 'Practice Transport & Strum Bar',
      whatFor:
        'Controls your practice session: Play/Pause drill progression, BPM tempo, Metronome, Previous/Next chord, and a manual Strum button.',
      howTo:
        'Press Play to practice on beat, adjust BPM to match your pace, or press Strum anytime to preview how the current chord sounds.',
    },
  },
  {
    id: 'chord-diagram',
    icon: BookOpen,
    selector: '[data-tour="chord-diagram"]',
    padding: 8,
    fil: {
      title: 'Live Feedback & 2D Chord Diagram',
      whatFor:
        'Ipinapakita dito ang live strum feedback / streak mo at ang 2D chord chart para makita nang malinaw kung aling string at fret ang pipindutin.',
      howTo:
        'Sulyapan ito habang tumutugtog para masigurong tugma ang daliri mo sa AR fretboard at masubaybayan ang streak mo.',
    },
    en: {
      title: 'Live Feedback & 2D Chord Diagram',
      whatFor:
        'Shows your real-time strum feedback, streak counter, and a clear 2D chord chart of which frets and strings to press.',
      howTo:
        'Glance here while playing to double-check finger placement and track your accuracy streak.',
    },
  },
];

const UI_COPY = {
  fil: {
    whatForLabel: 'Para saan ito?',
    howToLabel: 'Paano gamitin?',
    skip: 'Isara',
    prev: 'Nakaraan',
    next: 'Susunod',
    done: 'Tapos Na!',
  },
  en: {
    whatForLabel: 'What is this for?',
    howToLabel: 'How to use it?',
    skip: 'Skip',
    prev: 'Back',
    next: 'Next',
    done: 'Done!',
  },
};

function getTargetRect(step, vw, vh) {
  if (!step) return null;
  if (step.virtualRect) {
    return step.virtualRect(vw, vh);
  }
  if (step.selector) {
    const el = document.querySelector(step.selector);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    const pad = step.padding ?? 8;
    const left = Math.max(4, r.left - pad);
    const top = Math.max(4, r.top - pad);
    const right = Math.min(vw - 4, r.right + pad);
    const bottom = Math.min(vh - 4, r.bottom + pad);
    return {
      left,
      top,
      width: Math.max(24, right - left),
      height: Math.max(24, bottom - top),
    };
  }
  return null;
}

function computeTooltipStyle(rect, cardW, cardH, vw, vh) {
  const margin = 12;
  const gap = 14;

  if (!rect) {
    return {
      left: Math.max(margin, (vw - cardW) / 2),
      top: Math.max(margin, (vh - cardH) / 2),
      placement: 'center',
    };
  }

  const spaceBelow = vh - (rect.top + rect.height) - margin;
  const spaceAbove = rect.top - margin;
  const spaceRight = vw - (rect.left + rect.width) - margin;
  const spaceLeft = rect.left - margin;

  const centerX = rect.left + rect.width / 2 - cardW / 2;
  const centerY = rect.top + rect.height / 2 - cardH / 2;
  const clampX = (x) => Math.max(margin, Math.min(vw - cardW - margin, x));
  const clampY = (y) => Math.max(margin, Math.min(vh - cardH - margin, y));

  // Pick the first side with enough room
  if (spaceBelow >= cardH + gap) {
    return { left: clampX(centerX), top: rect.top + rect.height + gap, placement: 'bottom' };
  }
  if (spaceAbove >= cardH + gap) {
    return { left: clampX(centerX), top: rect.top - cardH - gap, placement: 'top' };
  }
  if (spaceRight >= cardW + gap) {
    return { left: rect.left + rect.width + gap, top: clampY(centerY), placement: 'right' };
  }
  if (spaceLeft >= cardW + gap) {
    return { left: rect.left - cardW - gap, top: clampY(centerY), placement: 'left' };
  }

  // Fallback on tight screens: place on whichever vertical side has more room
  if (spaceBelow >= spaceAbove) {
    return {
      left: clampX(centerX),
      top: clampY(rect.top + rect.height + gap),
      placement: 'bottom',
    };
  }
  return {
    left: clampX(centerX),
    top: clampY(rect.top - cardH - gap),
    placement: 'top',
  };
}

export function PlayingGuideModal({ isOpen, onClose }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [visibleSteps, setVisibleSteps] = useState(TOUR_STEPS);
  const [viewport, setViewport] = useState(() => ({
    vw: typeof window !== 'undefined' ? window.innerWidth : 1280,
    vh: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));
  const [targetRect, setTargetRect] = useState(null);
  const cardRef = useRef(null);
  const [cardSize, setCardSize] = useState({ w: 340, h: 260 });
  useFocusTrap(isOpen, cardRef, onClose);

  const [lang, setLang] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LANG_KEY);
      return saved === 'en' || saved === 'fil' ? saved : 'fil';
    } catch {
      return 'fil';
    }
  });

  const handleLangChange = (nextLang) => {
    setLang(nextLang);
    try {
      localStorage.setItem(STORAGE_LANG_KEY, nextLang);
    } catch {
      // ignore storage errors
    }
  };

  // Compute which steps have visible targets on current screen size
  const refreshStepsAndRect = useCallback(
    (idxOverride = null) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport({ vw, vh });

      const active = TOUR_STEPS.filter((step) => Boolean(getTargetRect(step, vw, vh)));
      const list = active.length > 0 ? active : TOUR_STEPS;
      setVisibleSteps(list);

      const safeIdx = Math.min(idxOverride ?? stepIndex, list.length - 1);
      if (idxOverride === null && safeIdx !== stepIndex) {
        setStepIndex(safeIdx);
      }
      setTargetRect(getTargetRect(list[safeIdx], vw, vh));
    },
    [stepIndex]
  );

  // Reset to step 0 when opened
  useEffect(() => {
    if (!isOpen) return;
    setStepIndex(0);
    // Measure on next animation frame to ensure layout is settled
    const raf = requestAnimationFrame(() => refreshStepsAndRect(0));
    return () => cancelAnimationFrame(raf);
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-measure when step changes or window resizes
  useEffect(() => {
    if (!isOpen) return;
    refreshStepsAndRect();
    const onResize = () => refreshStepsAndRect();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [isOpen, stepIndex, refreshStepsAndRect]);

  // Measure actual tooltip card height for accurate non-overlapping placement
  useLayoutEffect(() => {
    if (!isOpen || !cardRef.current) return;
    const r = cardRef.current.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      setCardSize((prev) =>
        Math.abs(prev.w - r.width) > 2 || Math.abs(prev.h - r.height) > 2
          ? { w: r.width, h: r.height }
          : prev
      );
    }
  }, [isOpen, stepIndex, lang, viewport.vw, viewport.vh]);

  // Keyboard navigation: Left / Right / Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        setStepIndex((i) => Math.min(visibleSteps.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setStepIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose, visibleSteps.length]);

  if (!isOpen) return null;

  const currentStep = visibleSteps[stepIndex] || visibleSteps[0];
  const content = currentStep[lang] || currentStep.fil;
  const ui = UI_COPY[lang] || UI_COPY.fil;
  const StepIcon = currentStep.icon || HelpCircle;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === visibleSteps.length - 1;

  const cardWidth = Math.min(350, viewport.vw - 24);
  const tooltipPos = computeTooltipStyle(
    targetRect,
    cardWidth,
    cardSize.h,
    viewport.vw,
    viewport.vh
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={content.title}
      className="fixed inset-0 z-[70] select-none"
    >
      {/* 1. Full-Screen Dark Backdrop with SVG Spotlight Cutout */}
      <svg
        className="fixed inset-0 w-full h-full pointer-events-auto"
        onClick={onClose}
        aria-hidden="true"
      >
        <defs>
          <mask id="ar-tour-spotlight-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {targetRect && (
              <rect
                x={targetRect.left}
                y={targetRect.top}
                width={targetRect.width}
                height={targetRect.height}
                rx="14"
                ry="14"
                fill="black"
                style={{ transition: 'all 280ms cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(4, 3, 12, 0.74)"
          mask="url(#ar-tour-spotlight-mask)"
        />
      </svg>

      {/* 2. Glowing Animated Highlight Frame Around Target Element */}
      {targetRect && (
        <div
          aria-hidden="true"
          style={{
            left: `${targetRect.left}px`,
            top: `${targetRect.top}px`,
            width: `${targetRect.width}px`,
            height: `${targetRect.height}px`,
            transition: 'all 280ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className="fixed pointer-events-none rounded-[14px] border-2 border-crimson shadow-[0_0_0_4px_rgba(147,51,234,0.22),0_0_28px_rgba(168,85,247,0.55)]"
        >
          {/* Floating Zone Pill for AR Canvas Regions (Left Neck / Right Soundhole) */}
          {currentStep.zoneTag && (
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-crimson text-white text-[10px] font-bold tracking-wider uppercase whitespace-nowrap shadow-lg">
              {currentStep.zoneTag[lang] || currentStep.zoneTag.fil}
            </div>
          )}
        </div>
      )}

      {/* 3. Floating Coachmark Tooltip Card */}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ar-guide-step-title"
        onClick={(e) => e.stopPropagation()}
        style={{
          left: `${tooltipPos.left}px`,
          top: `${tooltipPos.top}px`,
          width: `${cardWidth}px`,
          transition: 'left 280ms cubic-bezier(0.22, 1, 0.36, 1), top 280ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="fixed z-[75] glass-panel border border-crimson/50 shadow-2xl p-4 space-y-3 pointer-events-auto"
      >
        {/* Header: Step Counter + Title + FIL/EN + Close */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-crimson/20 border border-crimson/40 flex items-center justify-center text-crimson shrink-0 mt-0.5">
              <StepIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-crimson">
                {stepIndex + 1} / {visibleSteps.length}
              </span>
              <h3 id="ar-guide-step-title" className="text-sm font-bold text-white leading-snug">
                {content.title}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <div
              className="flex items-center rounded-md bg-white/5 border border-white/10 p-0.5 text-[10px] font-bold"
              role="group"
              aria-label="Guide Language"
            >
              <button
                type="button"
                onClick={() => handleLangChange('fil')}
                aria-pressed={lang === 'fil'}
                className={`px-1.5 py-0.5 rounded transition-colors ${
                  lang === 'fil' ? 'bg-crimson text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                FIL
              </button>
              <button
                type="button"
                onClick={() => handleLangChange('en')}
                aria-pressed={lang === 'en'}
                className={`px-1.5 py-0.5 rounded transition-colors ${
                  lang === 'en' ? 'bg-crimson text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={ui.skip}
              className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body: 2 clear blocks (Para saan ito? + Paano gamitin?) */}
        <div className="space-y-2 text-xs">
          <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300 mb-0.5">
              {ui.whatForLabel}
            </p>
            <p className="text-zinc-200 leading-relaxed">{content.whatFor}</p>
          </div>

          <div className="p-2.5 rounded-xl bg-crimson/10 border border-crimson/25">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 mb-0.5">
              {ui.howToLabel}
            </p>
            <p className="text-zinc-200 leading-relaxed">{content.howTo}</p>
          </div>
        </div>

        {/* Footer: Progress Dots + Back / Next */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1" aria-hidden="true">
            {visibleSteps.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStepIndex(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIndex
                    ? 'w-4 bg-crimson'
                    : idx < stepIndex
                      ? 'w-1.5 bg-emerald-400/70'
                      : 'w-1.5 bg-white/25 hover:bg-white/45'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="flex items-center gap-0.5 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-zinc-200 transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>{ui.prev}</span>
              </button>
            )}

            {isLast ? (
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-crimson hover:bg-crimson/90 text-white text-xs font-bold shadow-md shadow-crimson/40 transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{ui.done}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.min(visibleSteps.length - 1, i + 1))}
                className="flex items-center gap-0.5 px-3 py-1.5 rounded-lg bg-crimson hover:bg-crimson/90 text-white text-xs font-bold shadow-md shadow-crimson/40 transition-colors"
              >
                <span>{ui.next}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default PlayingGuideModal;
