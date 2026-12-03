import React, { useState } from 'react';
import {
  Guitar,
  Sparkles,
  Camera,
  Hand,
  Volume2,
  Zap,
  Play,
  Layers,
  ShieldCheck,
  Smartphone,
  ChevronRight,
  Music,
  Activity,
  Sliders,
  Award,
  ArrowRight,
  HelpCircle,
  ExternalLink,
  Cpu,
  Eye,
  Radio,
  Sun,
  Moon,
} from 'lucide-react';
import ChordDiagram from './ChordDiagram';
import { getColorBlindPalette } from '../services/colorBlindConfig';

export default function LandingPage({
  onLaunchSimulator,
  onDirectStrum,
  chords = [],
  activeChordId = 'G',
  onSelectChord,
  activeInstrument = 'acoustic',
  colorBlindMode = 'standard',
  onColorBlindCycle,
  theme = 'dark',
  onThemeToggle,
}) {
  const [previewChord, setPreviewChord] = useState(activeChordId || 'G');
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [activeFaq, setActiveFaq] = useState(null);
  const cbPalette = getColorBlindPalette(colorBlindMode, theme);
  const isCbActive = colorBlindMode !== 'standard';

  const selectedChordObj = chords.find((c) => c.id === previewChord) || chords[0];

  const handleTestStrum = (chordId) => {
    const cid = chordId || previewChord;
    setPreviewChord(cid);
    if (onSelectChord) onSelectChord(cid);
    if (onDirectStrum) {
      setIsPlayingPreview(true);
      onDirectStrum('down', 0.9, cid);
      setTimeout(() => setIsPlayingPreview(false), 400);
    }
  };

  const featureCards = [
    {
      icon: Eye,
      title: 'AI Hand Tracking',
      desc: 'Powered by Google MediaPipe Tasks Vision on GPU. Detects fingertips and gestures in real-time at 60 FPS without specialized gloves.',
      tag: 'MediaPipe AI',
      color: 'from-crimson/20 to-pink-900/10 border-crimson/30',
      badge: 'Zero Hardware',
    },
    {
      icon: Volume2,
      title: 'Tone.js Multi-Voice Engine',
      desc: 'Low-latency Web Audio API synthesis supporting 6-string Acoustic, Classical, Electric with pedalboard, and 4-string Bass.',
      tag: 'Web Audio API',
      color: 'from-amber-500/20 to-orange-900/10 border-amber-500/30',
      badge: 'Studio Quality',
    },
    {
      icon: Layers,
      title: 'Augmented Reality Fretboard',
      desc: 'Horizontally mirrored video feed overlaid with luminous neon strings, fret markers, and real-time vibration feedback.',
      tag: 'HTML5 Canvas',
      color: 'from-purple-500/20 to-indigo-900/10 border-purple-500/30',
      badge: 'Visual Feedback',
    },
    {
      icon: Radio,
      title: 'Dynamic Hand-Following Posture',
      desc: 'The AR guitar intelligently anchors to your arms and tilts with your body for an authentic acoustic playing stance.',
      tag: 'Kinematic Anchor',
      color: 'from-cyan-500/20 to-blue-900/10 border-cyan-500/30',
      badge: 'Adaptive Posture',
    },
    {
      icon: Activity,
      title: 'Lesson Drills & Metronome',
      desc: 'Practice chord transitions with interactive drills, adjustable BPM metronome, streak tracking, and chord guides.',
      tag: 'Interactive Lessons',
      color: 'from-emerald-500/20 to-teal-900/10 border-emerald-500/30',
      badge: 'Gamified Practice',
    },
    {
      icon: Smartphone,
      title: 'Android & Mobile Ready',
      desc: 'Designed mobile-first and packaged for Ionic Capacitor. Runs in landscape mode directly on Android smartphones or web browsers.',
      tag: 'Capacitor Ready',
      color: 'from-rose-500/20 to-red-900/10 border-rose-500/30',
      badge: 'Cross-Platform',
    },
  ];

  const steps = [
    {
      step: '01',
      title: 'Position Your Webcam',
      desc: 'Sit or stand naturally in front of your camera. Ensure both your left hand (fretboard) and right hand (strum zone) are visible.',
      badge: 'Landscape View',
    },
    {
      step: '02',
      title: 'Hold the Virtual Guitar',
      desc: 'Place your left hand on the virtual neck to form chords, or use auto-fretting mode as your hand shifts positions.',
      badge: 'Fret Detection',
    },
    {
      step: '03',
      title: 'Strum in the Air',
      desc: 'Sweep your right index finger or thumb through the transparent strumming zone. Velocity determines loudness and feel.',
      badge: 'Real-time Sound',
    },
  ];

  const faqs = [
    {
      q: 'Do I need a real guitar or special sensors?',
      a: 'No! ARmonize works with standard laptop or phone webcams. Hand tracking runs 100% in your browser using MediaPipe AI vision.',
    },
    {
      q: 'Is video footage uploaded to a server?',
      a: 'Never. Video frames are processed strictly client-side on your device’s GPU memory. Zero video or audio data ever leaves your computer.',
    },
    {
      q: 'Can I connect headphones or Bluetooth speakers?',
      a: 'Yes. ARmonize uses Web Audio API (Tone.js), routing high-fidelity acoustic and electric guitar tones to whatever audio output device you choose.',
    },
    {
      q: 'Can I install this as an Android app?',
      a: 'Yes! The project is structured with Ionic Capacitor specifications and is ready for native Android APK builds in landscape orientation.',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#07070a] dark:text-zinc-100 font-sans selection:bg-crimson selection:text-white overflow-x-hidden transition-colors duration-300">
      {/* ── Background Glow Elements ────────────────────────────────────── */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[850px] h-[550px] bg-gradient-to-b from-crimson/15 via-purple-400/10 dark:from-crimson/25 dark:via-purple-900/15 to-transparent blur-[130px] rounded-full" />
        <div className="absolute top-[40%] -left-32 w-[500px] h-[500px] bg-crimson/10 dark:bg-crimson/15 blur-[120px] rounded-full" />
        <div className="absolute top-[60%] -right-32 w-[600px] h-[600px] bg-blue-400/10 dark:bg-blue-900/15 blur-[140px] rounded-full" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#0f172a08_1px,transparent_1px),linear-gradient(to_bottom,#0f172a08_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]" />
      </div>

      {/* ── Top Navigation Bar ─────────────────────────────────────────── */}
      <nav className="relative z-30 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex items-center justify-between border-b border-slate-200/80 dark:border-white/5 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-crimson to-crimson-dark p-0.5 shadow-lg shadow-crimson/25 dark:shadow-crimson/30 flex items-center justify-center">
            <div className="w-full h-full bg-white dark:bg-[#0a0a0f] rounded-[10px] flex items-center justify-center">
              <Guitar className="w-5 h-5 text-crimson animate-pulse" />
            </div>
          </div>
          <div>
            <span className="text-xl font-black tracking-wider bg-gradient-to-r from-slate-900 via-slate-700 to-slate-500 dark:from-white dark:via-zinc-200 dark:to-zinc-400 bg-clip-text text-transparent">
              AR<span className="text-crimson">monize</span>
            </span>
            <span className="ml-2 text-[10px] uppercase font-bold tracking-widest px-2 py-0.5 rounded-full bg-crimson/15 dark:bg-crimson/20 text-crimson border border-crimson/30">
              v1.0 AR
            </span>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-8 text-sm text-slate-600 dark:text-zinc-400 font-medium">
          <a href="#features" className="hover:text-slate-900 dark:hover:text-white transition-colors">Features</a>
          <a href="#how-it-works" className="hover:text-slate-900 dark:hover:text-white transition-colors">How It Works</a>
          <a href="#soundboard" className="hover:text-slate-900 dark:hover:text-white transition-colors">Soundboard Demo</a>
          <a href="#architecture" className="hover:text-slate-900 dark:hover:text-white transition-colors">Tech Stack</a>
          <a href="#faq" className="hover:text-slate-900 dark:hover:text-white transition-colors">FAQ</a>
        </div>

        <div className="flex items-center gap-2.5">
          {onThemeToggle && (
            <button
              onClick={onThemeToggle}
              aria-pressed={theme === 'light'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border bg-white border-slate-200 text-slate-700 hover:bg-slate-100 dark:bg-white/5 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white transition-all shadow-sm dark:shadow-none"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" /> : <Moon className="w-3.5 h-3.5 text-slate-700" aria-hidden="true" />}
              <span className="hidden lg:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          )}
          {onColorBlindCycle && (
            <button
              onClick={onColorBlindCycle}
              aria-pressed={isCbActive}
              aria-label={`Color-Blind Accessibility Mode: ${cbPalette.label}. Click to cycle.`}
              title={`Color-Blind Mode: ${cbPalette.label}`}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                isCbActive
                  ? 'bg-crimson/15 dark:bg-crimson/20 border-crimson text-slate-900 dark:text-white shadow-md shadow-crimson/20'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 dark:bg-white/5 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white shadow-sm dark:shadow-none'
              }`}
            >
              <Eye className="w-3.5 h-3.5 text-crimson" aria-hidden="true" />
              <span className="hidden sm:inline">
                {isCbActive ? cbPalette.shortLabel : 'Color-Blind Mode'}
              </span>
            </button>
          )}
          <button
            onClick={onLaunchSimulator}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm bg-gradient-to-r from-crimson to-crimson-dark hover:opacity-90 text-white shadow-lg shadow-crimson/30 hover:shadow-crimson/50 hover:scale-[1.02] active:scale-[0.98] transition-all"
          >
            <Camera className="w-4 h-4" aria-hidden="true" />
            <span>Launch AR Guitar</span>
          </button>
        </div>
      </nav>

      {/* ── Hero Section ─────────────────────────────────────────────────── */}
      <header className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 text-center">
        {/* Pill Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-zinc-300 backdrop-blur-md shadow-sm dark:shadow-inner mb-6 hover:border-crimson/50 transition-colors">
          <span className="w-2 h-2 rounded-full bg-crimson animate-ping" />
          <Sparkles className="w-3.5 h-3.5 text-crimson" />
          <span>Web & Android Augmented Reality Guitar Simulator</span>
        </div>

        {/* Main Headline */}
        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight max-w-5xl mx-auto leading-[1.1] text-slate-900 dark:text-white">
          Play Guitar in the Air.
          <br />
          <span className="bg-gradient-to-r from-crimson via-crimson to-amber-500 bg-clip-text text-transparent">
            Augmented Reality.
          </span>{' '}
          Zero Hardware.
        </h1>

        <p className="mt-6 text-lg sm:text-xl text-slate-600 dark:text-zinc-400 max-w-3xl mx-auto font-normal leading-relaxed">
          Turn your webcam into an expressive musical instrument. Utilizing high-performance
          computer vision hand tracking and Web Audio synthesis, strum virtual strings and
          master chords anywhere without a physical guitar.
        </p>

        {/* Hero CTA Buttons */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <button
            onClick={onLaunchSimulator}
            className="flex items-center gap-3 px-8 py-4 rounded-2xl font-black text-base bg-gradient-to-r from-crimson to-crimson-dark hover:opacity-95 text-white shadow-2xl shadow-crimson/35 hover:shadow-crimson/55 hover:-translate-y-0.5 active:translate-y-0 transition-all group"
          >
            <Camera className="w-5 h-5 group-hover:scale-110 transition-transform" />
            <span>Start Playing in AR Camera</span>
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </button>

          <a
            href="#soundboard"
            className="flex items-center gap-2 px-7 py-4 rounded-2xl font-bold text-base bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 shadow-sm dark:bg-zinc-900/80 dark:hover:bg-zinc-800 dark:text-zinc-200 dark:border-white/10 dark:hover:border-white/20 transition-all backdrop-blur-md"
          >
            <Volume2 className="w-5 h-5 text-slate-500 dark:text-zinc-400" />
            <span>Try Audio Demo Below</span>
          </a>
        </div>

        {/* Quick Spec Metrics Bar */}
        <div className="mt-14 max-w-4xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Tracking Speed', val: '60 FPS', sub: 'GPU Accelerated' },
            { label: 'Audio Engine', val: '< 15 ms', sub: 'Ultra-low Latency' },
            { label: 'Instruments', val: '4 Types', sub: 'Acoustic, Electric, Bass' },
            { label: 'Privacy', val: '100% Local', sub: 'No Video Uploaded' },
          ].map((item, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none backdrop-blur-sm text-left hover:border-crimson/40 transition-colors"
            >
              <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">{item.val}</div>
              <div className="text-xs font-semibold text-crimson">{item.label}</div>
              <div className="text-[11px] text-slate-500 dark:text-zinc-500 mt-0.5">{item.sub}</div>
            </div>
          ))}
        </div>

        {/* Interactive AR Preview Showcase Card */}
        <div className="mt-14 relative max-w-4xl mx-auto rounded-3xl overflow-hidden border border-slate-200 dark:border-white/10 bg-white dark:bg-gradient-to-b dark:from-white/[0.06] dark:to-black/60 shadow-xl dark:shadow-2xl p-6 sm:p-8 backdrop-blur-xl">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-4 mb-6">
            <div className="flex items-center gap-3">
              <span className="flex h-3 w-3 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-crimson opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-crimson" />
              </span>
              <span className="font-bold text-sm text-slate-800 dark:text-zinc-200">AR Fretboard & Sound Simulator Live Preview</span>
            </div>
            <div className="text-xs text-slate-500 dark:text-zinc-400 font-mono">
              Active Chord: <span className="text-crimson font-bold">{selectedChordObj?.name || 'G Major'}</span>
            </div>
          </div>

          {/* Interactive Simulated Fretboard & Strings */}
          <div className="relative h-48 sm:h-56 bg-slate-900 dark:bg-zinc-950/80 rounded-2xl border border-slate-800 dark:border-white/10 overflow-hidden flex flex-col justify-center px-6">
            {/* Visual Frets */}
            <div className="absolute inset-y-0 left-[20%] w-[1px] bg-white/10" />
            <div className="absolute inset-y-0 left-[38%] w-[1px] bg-white/10" />
            <div className="absolute inset-y-0 left-[56%] w-[1px] bg-white/10" />
            <div className="absolute inset-y-0 left-[74%] w-[1px] bg-white/10" />

            {/* Fretboard Strings with Strum Effect */}
            <div className="space-y-4 relative z-10">
              {['E4 (High E)', 'B3', 'G3', 'D3', 'A2', 'E2 (Low E)'].map((strName, sIdx) => (
                <div
                  key={sIdx}
                  onClick={() => handleTestStrum()}
                  className="group cursor-pointer flex items-center gap-4 py-0.5 hover:bg-white/[0.02] rounded transition-colors"
                >
                  <span className="text-[10px] font-mono text-zinc-400 w-16 text-right select-none">
                    {strName}
                  </span>
                  <div className="flex-1 h-[2px] bg-gradient-to-r from-amber-500/40 via-crimson/70 to-amber-500/40 group-hover:from-crimson group-hover:to-amber-400 group-hover:h-[3px] transition-all" />
                </div>
              ))}
            </div>

            {/* Quick Strum Banner in Preview */}
            <div className="absolute bottom-3 right-4 flex items-center gap-2">
              <button
                onClick={() => handleTestStrum()}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-lg ${
                  isPlayingPreview
                    ? 'bg-crimson text-white scale-105 shadow-crimson/60'
                    : 'bg-white/15 hover:bg-crimson text-white border border-white/20'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Click String or Strum Chord</span>
              </button>
            </div>
          </div>

          {/* Quick Chord Selector Pills for Preview */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <span className="text-xs text-slate-600 dark:text-zinc-400 mr-2 font-medium">Select Chord:</span>
            {chords.slice(0, 6).map((c) => (
              <button
                key={c.id}
                onClick={() => handleTestStrum(c.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  previewChord === c.id
                    ? 'bg-crimson text-white shadow-md shadow-crimson/40 scale-105'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 dark:bg-white/5 dark:hover:bg-white/10 dark:text-zinc-300 dark:border-white/5'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* ── Feature Highlights Grid ──────────────────────────────────────── */}
      <section id="features" className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-slate-200 dark:border-white/5">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-xs uppercase tracking-widest text-crimson font-bold">Cutting-Edge Features</h2>
          <p className="mt-3 text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Engineered for Real Musical Expression
          </p>
          <p className="mt-4 text-slate-600 dark:text-zinc-400 text-sm sm:text-base">
            Every layer from the computer vision pipeline to the audio synthesis DSP is calibrated
            for zero-latency responsiveness and tactile feedback.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {featureCards.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <div
                key={idx}
                className="group relative p-7 rounded-2xl bg-white dark:bg-zinc-900/40 border border-slate-200 dark:border-white/10 hover:border-crimson/40 shadow-sm dark:shadow-none backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-crimson/10"
              >
                <div className="flex items-center justify-between mb-5">
                  <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex items-center justify-center group-hover:bg-crimson/15 group-hover:border-crimson/40 transition-colors">
                    <Icon className="w-6 h-6 text-crimson" />
                  </div>
                  <span className="text-[11px] font-semibold tracking-wider uppercase px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200 dark:bg-white/5 dark:text-zinc-400 dark:border-white/5">
                    {feat.badge}
                  </span>
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white group-hover:text-crimson transition-colors">
                  {feat.title}
                </h3>
                <p className="mt-3 text-slate-600 dark:text-zinc-400 text-sm leading-relaxed">
                  {feat.desc}
                </p>
                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-xs text-slate-500 dark:text-zinc-500 font-mono">
                  <span>{feat.tag}</span>
                  <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-600 group-hover:text-crimson group-hover:translate-x-1 transition-all" />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── How It Works Section ─────────────────────────────────────────── */}
      <section id="how-it-works" className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-slate-200 dark:border-white/5">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-xs uppercase tracking-widest text-crimson font-bold">Quick Start</h2>
          <p className="mt-3 text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            How to Play ARmonize in 3 Steps
          </p>
          <p className="mt-4 text-slate-600 dark:text-zinc-400 text-sm sm:text-base">
            No installation, no cables, and no learning curve. Just grant camera permission and strum.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {steps.map((st, idx) => (
            <div
              key={idx}
              className="relative p-8 rounded-2xl bg-white dark:bg-gradient-to-b dark:from-white/[0.04] dark:to-transparent border border-slate-200 dark:border-white/10 hover:border-crimson/30 shadow-sm dark:shadow-none transition-all"
            >
              <div className="text-5xl font-black text-slate-200 dark:text-white/10 mb-4 select-none font-mono">
                {st.step}
              </div>
              <span className="text-xs font-bold text-crimson uppercase tracking-wider">
                {st.badge}
              </span>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-1 mb-3">{st.title}</h3>
              <p className="text-slate-600 dark:text-zinc-400 text-sm leading-relaxed">{st.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 text-center">
          <button
            onClick={onLaunchSimulator}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm bg-crimson hover:opacity-90 text-white shadow-lg shadow-crimson/30 transition-all"
          >
            <Camera className="w-4 h-4" />
            <span>Launch AR Mode Now</span>
          </button>
        </div>
      </section>

      {/* ── Interactive Soundboard Demo Section ───────────────────────────── */}
      <section id="soundboard" className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-slate-200 dark:border-white/5">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <h2 className="text-xs uppercase tracking-widest text-crimson font-bold">Interactive Audition</h2>
          <p className="mt-3 text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Audition the Audio Synthesis
          </p>
          <p className="mt-4 text-slate-600 dark:text-zinc-400 text-sm sm:text-base">
            Click any chord card below to audition the Tone.js synthesizer right from your browser.
          </p>
        </div>

        <div className="max-w-4xl mx-auto p-6 sm:p-8 rounded-3xl bg-white dark:bg-zinc-900/60 border border-slate-200 dark:border-white/10 backdrop-blur-xl shadow-xl dark:shadow-2xl">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {chords.slice(0, 6).map((chord) => {
              const isSelected = previewChord === chord.id;
              return (
                <button
                  key={chord.id}
                  onClick={() => handleTestStrum(chord.id)}
                  className={`p-4 rounded-xl border text-center transition-all flex flex-col items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-crimson/15 dark:bg-crimson/20 border-crimson text-slate-900 dark:text-white shadow-lg shadow-crimson/25 scale-105'
                      : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100 dark:bg-white/[0.03] dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/[0.08] dark:hover:border-white/20'
                  }`}
                >
                  <div className="text-lg font-black">{chord.name}</div>
                  <div className="scale-75 origin-center">
                    <ChordDiagram chord={chord} size="sm" colorBlindMode={colorBlindMode} theme={theme} />
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Click to Strum
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Guitar className="w-5 h-5 text-crimson" />
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">Current Instrument: 6-String Acoustic Guitar</div>
                <div className="text-xs text-slate-500 dark:text-zinc-500">Also supports Electric with distortion pedals, Classical, and Bass</div>
              </div>
            </div>

            <button
              onClick={onLaunchSimulator}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-xs bg-slate-900 hover:bg-crimson text-white dark:bg-white/10 dark:hover:bg-crimson border border-slate-300 dark:border-white/15 transition-all"
            >
              <span>Play with Hands in AR</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* ── Architecture & Tech Stack Section ─────────────────────────────── */}
      <section id="architecture" className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-slate-200 dark:border-white/5">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-xs uppercase tracking-widest text-crimson font-bold">Engine Specifications</h2>
          <p className="mt-3 text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            High-Performance Modern Web Stack
          </p>
        </div>

        <div className="max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            {
              title: 'MediaPipe Tasks Vision',
              role: 'Computer Vision & AI Tracking',
              desc: 'Employs Google HandLandmarker with GPU delegate in VIDEO mode, tracking 21 3D hand coordinates at 60Hz.',
              tag: '@mediapipe/tasks-vision',
            },
            {
              title: 'Tone.js / Web Audio API',
              role: 'Audio Engine & DSP Synthesis',
              desc: 'Polyphonic FM/PolySynth voice allocation with non-blocking per-string debounce cooldown (120ms) to kill jitter.',
              tag: 'tone@15.0.4',
            },
            {
              title: 'React 18 & Vite',
              role: 'Reactive Interface & State',
              desc: 'Sub-millisecond React render cycles with Tailwind CSS styling, responsive canvas overlays, and Lucide vector icons.',
              tag: 'react@18 / vite@5',
            },
            {
              title: 'Capacitor Android Packaging',
              role: 'Mobile Architecture',
              desc: 'Pre-configured for Android landscape mode, hardware camera permissions, and touch/gyro integration.',
              tag: '@capacitor/android',
            },
          ].map((item, idx) => (
            <div
              key={idx}
              className="p-6 rounded-2xl bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 shadow-sm dark:shadow-none transition-colors"
            >
              <div className="text-xs font-mono text-crimson font-bold">{item.tag}</div>
              <div className="text-lg font-bold text-slate-900 dark:text-white mt-1">{item.title}</div>
              <div className="text-xs text-slate-600 dark:text-zinc-400 font-medium mb-3">{item.role}</div>
              <p className="text-slate-500 dark:text-zinc-500 text-xs leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── FAQ Section ──────────────────────────────────────────────────── */}
      <section id="faq" className="relative z-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-slate-200 dark:border-white/5">
        <div className="text-center mb-12">
          <h2 className="text-xs uppercase tracking-widest text-crimson font-bold">Frequently Asked Questions</h2>
          <p className="mt-3 text-3xl font-extrabold text-slate-900 dark:text-white">Got Questions? We’ve Got Answers.</p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = activeFaq === idx;
            return (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.02] overflow-hidden shadow-sm dark:shadow-none transition-colors"
              >
                <button
                  onClick={() => setActiveFaq(isOpen ? null : idx)}
                  className="w-full p-5 text-left font-bold text-sm sm:text-base text-slate-800 dark:text-zinc-200 flex items-center justify-between gap-4 hover:text-slate-950 dark:hover:text-white"
                >
                  <span>{faq.q}</span>
                  <span className={`text-slate-400 dark:text-zinc-400 transition-transform ${isOpen ? 'rotate-180 text-crimson' : ''}`}>
                    ▼
                  </span>
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 text-sm text-slate-600 dark:text-zinc-400 leading-relaxed border-t border-slate-100 dark:border-white/5 pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Final Call to Action ─────────────────────────────────────────── */}
      <section className="relative z-20 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <div className="p-10 sm:p-16 rounded-3xl bg-gradient-to-b from-crimson/10 via-white to-slate-50 dark:from-crimson/20 dark:via-zinc-900/80 dark:to-zinc-950 border border-crimson/35 dark:border-crimson/40 shadow-xl dark:shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-crimson/15 dark:bg-crimson/20 blur-[100px] rounded-full pointer-events-none" />
          <h2 className="text-3xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
            Ready to Play?
          </h2>
          <p className="mt-4 text-slate-600 dark:text-zinc-300 max-w-xl mx-auto text-sm sm:text-base">
            Step into the augmented reality studio. Strum your first chord in seconds.
          </p>
          <div className="mt-8 flex justify-center">
            <button
              onClick={onLaunchSimulator}
              className="flex items-center gap-3 px-9 py-4 rounded-2xl font-black text-base bg-crimson hover:opacity-95 text-white shadow-xl shadow-crimson/40 hover:scale-105 active:scale-95 transition-all"
            >
              <Camera className="w-5 h-5" />
              <span>Launch ARmonize Simulator</span>
            </button>
          </div>
        </div>
      </section>

      {/* ── Footer ───────────────────────────────────────────────────────── */}
      <footer className="relative z-20 border-t border-slate-200 dark:border-white/5 py-8 text-center text-xs text-slate-500 dark:text-zinc-500 font-mono">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Guitar className="w-4 h-4 text-crimson" />
            <span className="text-slate-700 dark:text-zinc-400 font-bold">ARmonize</span>
            <span>• Augmented Reality Guitar Simulator</span>
          </div>
          <div>
            Built with React, MediaPipe Tasks Vision, Tone.js & Tailwind CSS
          </div>
        </div>
      </footer>
    </div>
  );
}
