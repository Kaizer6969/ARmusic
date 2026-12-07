import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useCamera } from './hooks/useCamera';
import { useHandTracking } from './hooks/useHandTracking';
import { useAudio } from './hooks/useAudio';
import { usePWAInstall } from './mobile/usePWAInstall';

import ARView from './components/ARView';
import Toolbar from './components/Toolbar';
import ChordSelector from './components/ChordSelector';
import ChordDiagram from './components/ChordDiagram';
import TransportControls from './components/TransportControls';
import InstructionCard from './components/InstructionCard';
import FeedbackBadge from './components/FeedbackBadge';
import QuickActions from './components/QuickActions';
import SettingsPanel from './components/SettingsPanel';
import TelemetryPanel from './components/TelemetryPanel';
import EffectsPanel from './components/EffectsPanel';
import TuningPanel from './components/TuningPanel';
import StrumZoneCalibrator from './components/StrumZoneCalibrator';
import PlayingGuideModal from './components/PlayingGuideModal';
import SkillOnboardingModal from './components/SkillOnboardingModal';
import LessonsPanel from './components/LessonsPanel';
import LandingPage from './components/LandingPage';
import InstallPWABanner from './mobile/InstallPWABanner';

import chords, { getChordById } from './data/chords';
import lessons from './data/lessons';
import { INSTRUMENTS, getInstrument } from './services/instrumentConfig';
import dataLayer from './services/dataLayer';
import { DEFAULT_STRUM_ZONE } from './services/handTracking';
import { getColorBlindPalette, getNextColorBlindMode } from './services/colorBlindConfig';

import { Guitar, Sparkles, Volume2, Hand, Zap } from 'lucide-react';

export default function App() {
  // ── Persistent Settings & Initial State ─────────────────────────────────────
  const initialSettings = useRef(dataLayer.getSettings()).current;
  const initialCalibration = useRef(dataLayer.getCalibration()).current;
  const initialProgress = useRef(dataLayer.getProgress()).current;

  // ── Core State ──────────────────────────────────────────────────────────────
  const [viewMode, setViewMode] = useState('landing'); // 'landing' | 'simulator'
  const [activeTab, setActiveTab] = useState(null);
  const [activeChordId, setActiveChordId] = useState('G');
  const [currentLessonIndex, setCurrentLessonIndex] = useState(0);

  // Drill transport state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentBeat, setCurrentBeat] = useState(0);
  const [bpm, setBpm] = useState(80);

  // Instrument, Calibration & Accessibility
  const [instrumentId, setInstrumentId] = useState(initialSettings?.instrument || 'acoustic');
  const [strumZone, setStrumZone] = useState(initialCalibration?.zone || DEFAULT_STRUM_ZONE);
  const [sensitivity, setSensitivity] = useState(initialSettings?.strumSensitivity || 1.0);
  const [colorBlindMode, setColorBlindMode] = useState(initialSettings?.colorBlindMode || 'standard');
  const [theme, setTheme] = useState(initialSettings?.theme || 'dark');

  // Apply Light/Dark Theme & Color-Blind Accessibility CSS custom properties globally
  useEffect(() => {
    const resolvedTheme = theme === 'light' ? 'light' : 'dark';
    const palette = getColorBlindPalette(colorBlindMode, resolvedTheme);
    const root = document.documentElement;
    root.dataset.theme = resolvedTheme;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.dataset.cbMode = palette.id;
    root.style.setProperty('--color-accent-rgb', palette.accentRgb);
    root.style.setProperty('--color-accent-dark-rgb', palette.accentDarkRgb);
    root.style.setProperty('--color-on-accent', palette.onPrimaryTextHex);
  }, [colorBlindMode, theme]);

  const handleThemeChange = useCallback((nextTheme) => {
    const resolved = nextTheme === 'light' ? 'light' : 'dark';
    setTheme(resolved);
    dataLayer.saveSettings({ theme: resolved });
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      dataLayer.saveSettings({ theme: next });
      return next;
    });
  }, []);

  const handleColorBlindModeChange = useCallback((nextMode) => {
    setColorBlindMode(nextMode);
    dataLayer.saveSettings({ colorBlindMode: nextMode });
  }, []);

  const handleCycleColorBlindMode = useCallback(() => {
    setColorBlindMode((prev) => {
      const next = getNextColorBlindMode(prev);
      dataLayer.saveSettings({ colorBlindMode: next });
      return next;
    });
  }, []);

  // Overlay Panels
  const [showSettings, setShowSettings] = useState(false);
  const [showTelemetry, setShowTelemetry] = useState(false);
  const [showEffects, setShowEffects] = useState(false);
  const [showTuning, setShowTuning] = useState(false);
  const [showCalibrator, setShowCalibrator] = useState(false);
  const [showLessons, setShowLessons] = useState(false);
  const [debugMode, setDebugMode] = useState(false);
  const [showWelcome, setShowWelcome] = useState(true);
  const [showGuide, setShowGuide] = useState(false);
  const [skillLevel, setSkillLevel] = useState(initialSettings?.skillLevel || null);
  const [showSkillOnboarding, setShowSkillOnboarding] = useState(false);
  const [skillOnboardingMode, setSkillOnboardingMode] = useState('question');
  const [autoChordEnabled, setAutoChordEnabled] = useState(false);
  const [anchorMode, setAnchorMode] = useState('fixed'); // 'fixed' (locked guitar) | 'dynamic' (follows hands)
  const [metronomeEnabled, setMetronomeEnabled] = useState(true);
  const [completedLessons, setCompletedLessons] = useState(initialProgress?.completedLessons || []);

  // Feedback & Telemetry
  const [lastStrumFeedback, setLastStrumFeedback] = useState(null);
  const [streak, setStreak] = useState(0);
  const [stringPositions, setStringPositions] = useState([]);
  const [telemetryStats, setTelemetryStats] = useState(() => {
    const savedTotal = initialProgress?.totalStrums || 0;
    const savedAccuracy = typeof initialProgress?.accuracy === 'number' ? initialProgress.accuracy : 100;
    return {
      totalStrums: savedTotal,
      correctStrums: Math.round(savedTotal * (savedAccuracy / 100)),
      bestStreak: 0,
      currentStreak: 0,
      avgVelocity: 0.8,
      sessionDuration: '00:00',
    };
  });
  const lessonSessionRef = useRef({ total: 0, correct: 0 });

  // Timers
  const sessionStartTimeRef = useRef(Date.now());
  const drillTimerRef = useRef(null);

  // Active Objects
  const activeChord = getChordById(activeChordId) || chords[0];
  const activeLesson = lessons[currentLessonIndex] || lessons[0];
  const currentInstrument = getInstrument(instrumentId);

  // ── Custom Hooks ────────────────────────────────────────────────────────────
  const {
    videoRef,
    canvasRef,
    stream,
    isLoading: cameraLoading,
    error: cameraError,
    isCameraOn,
    startStream,
    stopStream,
    restart: restartCamera,
    toggleCamera,
    availableCameras,
    activeCameraId,
    switchCamera,
  } = useCamera({ autoStart: false });

  const {
    isReady: isAudioReady,
    initAudio,
    setInstrument,
    volume,
    setVolume,
    playString,
    playStrum,
    playMutedStrum,
    setEffect,
    toggleEffect,
    effects,
    tuning,
    setTuning,
    loadTuningPreset,
    transposeChordNote,
    transposeChordNotes,
    playMetronomeClick,
  } = useAudio();

  const {
    isIOS,
    canInstallNatively,
    showInstallBanner,
    promptInstall,
    dismissPrompt,
  } = usePWAInstall();

  // ── Lesson Completion Helper ────────────────────────────────────────────────
  const recordLessonStrum = useCallback(
    (isCorrect) => {
      lessonSessionRef.current.total += 1;
      if (isCorrect) lessonSessionRef.current.correct += 1;

      const { total, correct } = lessonSessionRef.current;
      const accuracyPct = total > 0 ? Math.round((correct / total) * 100) : 0;
      const minCorrect = activeLesson?.completionCriteria?.minCorrectStrums || 8;
      const minAccuracy = activeLesson?.completionCriteria?.minAccuracyPercent || 60;

      if (activeLesson?.id && correct >= minCorrect && accuracyPct >= minAccuracy) {
        setCompletedLessons((prev) => {
          if (prev.includes(activeLesson.id)) return prev;
          const next = [...prev, activeLesson.id];
          dataLayer.saveProgress({
            ...dataLayer.getProgress(),
            completedLessons: next,
            currentLesson: activeLesson.id,
          });
          return next;
        });
      }
    },
    [activeLesson]
  );

  // ── Direct Strum Trigger (Mouse, Touch, Spacebar, Button) ───────────────────
  const handleDirectStrum = useCallback(
    (direction = 'down', velocity = 0.85, chordIdOverride = null) => {
      const targetChord = chordIdOverride ? getChordById(chordIdOverride) || activeChord : activeChord;
      if (!targetChord || !targetChord.strings) return;
      const activeNotes = transposeChordNotes(targetChord.strings);
      playStrum(activeNotes, direction, velocity);

      setLastStrumFeedback({
        stringIndex: 0,
        direction,
        velocity,
        isChordStrum: true,
        isMuted: false,
        isCorrect: true,
        playedChordId: targetChord.id,
        playedChordName: targetChord.name,
        timestamp: performance.now(),
      });

      recordLessonStrum(true);
      setStreak((prev) => {
        const next = prev + 1;
        setTelemetryStats((stats) => ({
          ...stats,
          totalStrums: stats.totalStrums + 1,
          correctStrums: stats.correctStrums + 1,
          currentStreak: next,
          bestStreak: Math.max(stats.bestStreak, next),
          avgVelocity: stats.avgVelocity * 0.9 + velocity * 0.1,
        }));
        return next;
      });
    },
    [activeChord, playStrum, transposeChordNotes, recordLessonStrum]
  );

  // ── Hand Tracking Strum Handler (Two-Hand Chord Sign + String-Crossing Strum) ──
  const handleHandStrum = useCallback(
    (strumEvent) => {
      const {
        stringIndex,
        direction,
        velocity,
        isChordStrum,
        detectedChordId,
        detectedChordName,
        isMuted,
        timestamp,
      } = strumEvent;

      // Closed fist or no fretting hand -> Muted percussive string slap ("chk")
      if (isMuted || !detectedChordId) {
        playMutedStrum(direction, velocity);
        setLastStrumFeedback({
          stringIndex: stringIndex || 0,
          direction,
          velocity,
          isChordStrum: true,
          isMuted: true,
          isCorrect: false,
          playedChordId: null,
          playedChordName: detectedChordName || 'Muted ("chk")',
          timestamp,
        });
        setStreak(0);
        setTelemetryStats((stats) => ({
          ...stats,
          totalStrums: stats.totalStrums + 1,
          currentStreak: 0,
          avgVelocity: stats.avgVelocity * 0.9 + velocity * 0.1,
        }));
        return;
      }

      const playedChord = getChordById(detectedChordId) || activeChord;
      if (!playedChord || !playedChord.strings) return;

      if (isChordStrum) {
        // Velocity-staggered (15–25ms) acoustic chord strum across unmuted strings
        const activeNotes = transposeChordNotes(playedChord.strings);
        playStrum(activeNotes, direction, velocity);
      } else {
        // Deliberate single-string pluck on the held chord (tuning-transposed)
        const stringObj = playedChord.strings[stringIndex];
        const transposedNote =
          stringObj && stringObj.fret !== -1 && stringObj.note
            ? transposeChordNote(stringIndex, stringObj.note)
            : null;
        if (transposedNote) {
          playString(stringIndex, transposedNote, velocity);
        } else {
          // Crossed a muted string of the held chord -> subtle percussive mute tick
          playMutedStrum(direction, velocity * 0.65);
        }
      }

      const matchedTarget = Boolean(activeChord && playedChord.id === activeChord.id);
      recordLessonStrum(matchedTarget);

      setLastStrumFeedback({
        stringIndex: stringIndex || 0,
        direction,
        velocity,
        isChordStrum: !!isChordStrum,
        isMuted: false,
        isCorrect: matchedTarget,
        playedChordId: playedChord.id,
        playedChordName: playedChord.name,
        timestamp,
      });

      if (matchedTarget) {
        setStreak((prev) => {
          const next = prev + 1;
          setTelemetryStats((stats) => ({
            ...stats,
            totalStrums: stats.totalStrums + 1,
            correctStrums: stats.correctStrums + 1,
            currentStreak: next,
            bestStreak: Math.max(stats.bestStreak, next),
            avgVelocity: stats.avgVelocity * 0.9 + velocity * 0.1,
          }));
          return next;
        });
      } else {
        setStreak(0);
        setTelemetryStats((stats) => ({
          ...stats,
          totalStrums: stats.totalStrums + 1,
          currentStreak: 0,
          avgVelocity: stats.avgVelocity * 0.9 + velocity * 0.1,
        }));
      }
    },
    [activeChord, playString, playStrum, playMutedStrum, transposeChordNote, transposeChordNotes, recordLessonStrum]
  );

  // Hand tracking hook (Google MediaPipe HandLandmarker, active inside AR Simulator)
  const {
    handData,
    handDataRef,
    trackingStatus,
    trackingError,
    delegate: trackingDelegate,
    setSensitivity: updateSensitivity,
    calibrate,
    retryTracking,
  } = useHandTracking(
    videoRef,
    {
      enabled: isCameraOn && viewMode === 'simulator',
      onStrum: handleHandStrum,
      stringPositions,
      strumZone,
      handedness: initialSettings?.handedness || 'right',
      sensitivity,
      debugMode,
    }
  );

  // ── Select Chord (Silent - Left hand fretting is strictly silent) ────────────
  const handleSelectChord = useCallback(
    (id) => {
      setActiveChordId(id);
    },
    []
  );

  // ── Select Guided Lesson ────────────────────────────────────────────────────
  const handleSelectLesson = useCallback(
    (lessonIdx) => {
      const targetLesson = lessons[lessonIdx];
      if (!targetLesson) return;
      setCurrentLessonIndex(lessonIdx);
      setCurrentBeat(0);
      setIsPlaying(false);
      lessonSessionRef.current = { total: 0, correct: 0 };
      const firstChordId = targetLesson.sequence?.[0]?.chordId || targetLesson.chords?.[0];
      if (firstChordId) setActiveChordId(firstChordId);
      dataLayer.saveProgress({
        ...dataLayer.getProgress(),
        currentLesson: targetLesson.id,
      });
    },
    []
  );

  // ── Session Duration Clock ──────────────────────────────────────────────────
  useEffect(() => {
    const interval = setInterval(() => {
      const elapsedSec = Math.floor((Date.now() - sessionStartTimeRef.current) / 1000);
      const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
      const secs = String(elapsedSec % 60).padStart(2, '0');
      setTelemetryStats((s) => ({ ...s, sessionDuration: `${mins}:${secs}` }));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // ── Drill Metronome Loop (full lesson sequence + optional metronome click) ──
  useEffect(() => {
    if (!isPlaying) {
      if (drillTimerRef.current) clearInterval(drillTimerRef.current);
      return;
    }

    if (metronomeEnabled) {
      playMetronomeClick(true);
    }

    const totalBeats = Math.max(4, (activeLesson?.sequence?.length || 4) * 4);
    const intervalMs = (60 / bpm) * 1000;
    drillTimerRef.current = setInterval(() => {
      setCurrentBeat((prev) => {
        const nextBeat = (prev + 1) % totalBeats;
        const beatInBar = nextBeat % 4;
        if (metronomeEnabled) {
          playMetronomeClick(beatInBar === 0);
        }
        if (beatInBar === 0 && activeLesson?.sequence) {
          const seqIndex = Math.floor(nextBeat / 4) % activeLesson.sequence.length;
          const targetChordId = activeLesson.sequence[seqIndex]?.chordId;
          if (targetChordId) {
            handleSelectChord(targetChordId);
          }
        }
        return nextBeat;
      });
    }, intervalMs);

    return () => {
      if (drillTimerRef.current) clearInterval(drillTimerRef.current);
    };
  }, [isPlaying, bpm, activeLesson, handleSelectChord, metronomeEnabled, playMetronomeClick]);

  // ── Optional Free-Follow Mode (when Auto-Fret toggle is enabled in toolbar) ──
  useEffect(() => {
    if (!autoChordEnabled) return;
    const detectedId = handData?.detectedChord?.id;
    if (detectedId && detectedId !== activeChordId) {
      handleSelectChord(detectedId);
    }
  }, [handData?.detectedChord?.id, autoChordEnabled, activeChordId, handleSelectChord]);

  // ── Instrument Switching ────────────────────────────────────────────────────
  const handleInstrumentChange = useCallback(
    (newInstId) => {
      setInstrumentId(newInstId);
      setInstrument(newInstId);
      dataLayer.saveSettings({ instrument: newInstId });
    },
    [setInstrument]
  );

  // ── Tab Handler ─────────────────────────────────────────────────────────────
  const handleTabChange = useCallback((tab) => {
    setActiveTab(tab);
    setShowLessons(tab === 'chords');
    setShowEffects(tab === 'effects');
    setShowTuning(tab === 'tuning');
    setShowSettings(tab === 'settings');
    setShowCalibrator(tab === 'strum');
  }, []);

  // ── Welcome Screen Dismiss & Audio Unlock ───────────────────────────────────
  const handleStartApp = async () => {
    await initAudio();
    setShowWelcome(false);
    if (!isCameraOn && !stream) {
      startStream(activeCameraId);
    }
    if (!skillLevel) {
      setSkillOnboardingMode('question');
      setShowSkillOnboarding(true);
    }
  };

  // ── Skill Level & Chord-Reading Onboarding Completion ───────────────────────
  const handleSkillOnboardingComplete = useCallback(
    (level, action) => {
      setSkillLevel(level);
      dataLayer.saveSettings({
        skillLevel: level,
        ...(action === 'start-basics-done' ? { completedChordBasics: true } : {}),
      });

      if (action === 'start-basics-done') {
        handleSelectLesson(0);
        setActiveChordId('Em');
      } else if (action === 'start-beginner') {
        handleSelectLesson(0);
      } else if (action === 'barre-challenge') {
        handleSelectLesson(Math.min(4, lessons.length - 1));
      }

      setShowSkillOnboarding(false);
    },
    [handleSelectLesson]
  );

  // ── Keyboard Shortcuts (Super Responsive) ───────────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowSettings(false);
        setShowTelemetry(false);
        setShowEffects(false);
        setShowTuning(false);
        setShowCalibrator(false);
        setShowLessons(false);
        setShowSkillOnboarding(false);
        setActiveTab(null);
        return;
      }

      if (showSkillOnboarding) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleDirectStrum('down', 0.9);
      } else if (e.code === 'Enter' || e.code === 'ArrowDown') {
        e.preventDefault();
        handleDirectStrum('down', 0.9);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        handleDirectStrum('up', 0.85);
      } else if (e.code === 'ArrowRight') {
        const idx = chords.findIndex((c) => c.id === activeChordId);
        const nextIdx = (idx + 1) % chords.length;
        handleSelectChord(chords[nextIdx].id);
      } else if (e.code === 'ArrowLeft') {
        const idx = chords.findIndex((c) => c.id === activeChordId);
        const prevIdx = (idx - 1 + chords.length) % chords.length;
        handleSelectChord(chords[prevIdx].id);
      } else if (e.key === 'p' || e.key === 'P') {
        setIsPlaying((prev) => !prev);
      } else if (e.key === 'd' || e.key === 'D') {
        setDebugMode((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeChordId, handleDirectStrum, handleSelectChord, showSkillOnboarding]);

  const handleLaunchSimulator = useCallback(async () => {
    await initAudio();
    setShowWelcome(false);
    setViewMode('simulator');
    startStream(activeCameraId);
    if (!skillLevel) {
      setSkillOnboardingMode('question');
      setShowSkillOnboarding(true);
    }
  }, [initAudio, startStream, activeCameraId, skillLevel]);

  const handleReturnHome = useCallback(() => {
    setIsPlaying(false);
    stopStream();
    setViewMode('landing');
  }, [stopStream]);

  // ── 0. Render Webpage / Landing Page ───────────────────────────────────────
  if (viewMode === 'landing') {
    return (
      <>
        <LandingPage
          onLaunchSimulator={handleLaunchSimulator}
          onDirectStrum={async (dir, vel, chordId) => {
            await initAudio();
            if (chordId === 'MUTED') {
              playMutedStrum(dir || 'down', vel || 0.8);
            } else {
              handleDirectStrum(dir, vel, chordId);
            }
          }}
          chords={chords}
          activeChordId={activeChordId}
          onSelectChord={handleSelectChord}
          activeInstrument={instrumentId}
          theme={theme}
          onThemeToggle={handleToggleTheme}
          colorBlindMode={colorBlindMode}
          onColorBlindCycle={handleCycleColorBlindMode}
          onColorBlindSelect={handleColorBlindModeChange}
        />
        <InstallPWABanner
          showInstallBanner={showInstallBanner}
          canInstallNatively={canInstallNatively}
          isIOS={isIOS}
          onInstall={promptInstall}
          onDismiss={dismissPrompt}
          inSimulator={false}
        />
      </>
    );
  }

  return (
    <div
      className={`relative w-screen h-[100dvh] overflow-hidden font-sans select-none transition-colors duration-300 ${
        theme === 'light' ? 'bg-slate-100 text-slate-900' : 'bg-black text-white'
      }`}
    >
      {/* 1. Full-screen AR Camera & Canvas Layer (Interactive Click/Drag to Strum) */}
      <div className="absolute inset-0 z-0">
        <ARView
          videoRef={videoRef}
          canvasRef={canvasRef}
          stream={stream}
          isCameraOn={isCameraOn}
          cameraLoading={cameraLoading}
          cameraError={cameraError}
          onRetryCamera={restartCamera}
          trackingStatus={trackingStatus}
          trackingError={trackingError}
          trackingDelegate={trackingDelegate}
          onRetryTracking={retryTracking}
          handData={handData}
          handDataRef={handDataRef}
          activeChord={activeChord}
          instrument={currentInstrument}
          strumZone={strumZone}
          debugMode={debugMode}
          colorBlindMode={colorBlindMode}
          theme={theme}
          anchorMode={anchorMode}
          lastStrumFeedback={lastStrumFeedback}
          onStringPositionsCalculated={setStringPositions}
          onDirectStrum={handleDirectStrum}
        />
      </div>

      {/* 2. Top Bar: Responsive ChordSelector + Right Studio Menu */}
      <header className="pointer-events-none">
        <div className="absolute top-14 inset-x-2 md:top-3 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 z-30 pointer-events-auto md:w-[min(calc(100vw-22rem),34rem)] md:min-w-[260px]">
          <ChordSelector
            chords={chords}
            activeChordId={activeChordId}
            onChordSelect={handleSelectChord}
            lessonTitle={activeLesson.title}
            onLessonClick={() => handleTabChange('chords')}
          />
        </div>

        <div className="absolute top-2.5 right-2 sm:top-3 sm:right-4 z-40 flex items-start gap-1.5 sm:gap-2 pointer-events-auto">
          <Toolbar activeTab={activeTab} onTabChange={handleTabChange} />
          <QuickActions
            isCameraOn={isCameraOn}
            onCameraToggle={toggleCamera}
            onCalibrate={() => setShowCalibrator(true)}
            debugMode={debugMode}
            onDebugToggle={() => setDebugMode((prev) => !prev)}
            telemetryVisible={showTelemetry}
            onTelemetryToggle={() => setShowTelemetry((prev) => !prev)}
            autoChordEnabled={autoChordEnabled}
            onAutoChordToggle={() => setAutoChordEnabled((prev) => !prev)}
            anchorMode={anchorMode}
            onAnchorModeToggle={() => setAnchorMode((prev) => (prev === 'dynamic' ? 'fixed' : 'dynamic'))}
            theme={theme}
            onThemeToggle={handleToggleTheme}
            colorBlindMode={colorBlindMode}
            onColorBlindCycle={handleCycleColorBlindMode}
            onGuideClick={() => setShowGuide(true)}
            onHomeClick={handleReturnHome}
            onSettingsClick={() => setShowSettings(true)}
            skillLevel={skillLevel}
            onSkillCheckClick={() => {
              setSkillOnboardingMode('question');
              setShowSkillOnboarding(true);
            }}
            onChordBasicsClick={() => {
              setSkillOnboardingMode('chord-basics');
              setShowSkillOnboarding(true);
            }}
          />
        </div>
      </header>

      {/* 3. Bottom Row: Responsive Contextual Instruction, Transport Controls, Feedback & Chord Diagram */}
      <footer className="absolute bottom-2 sm:bottom-3 inset-x-2 sm:inset-x-4 flex flex-col md:flex-row items-center md:items-end justify-end md:justify-between gap-2 z-30 pointer-events-none">
        {/* Bottom Left: Instruction Card (desktop lg+ to keep camera clear on phone/tablet) */}
        <div className="hidden lg:block pointer-events-auto">
          <InstructionCard
            chord={activeChord}
            instruction={
              activeLesson?.sequence?.[
                Math.floor(currentBeat / 4) % (activeLesson?.sequence?.length || 1)
              ]?.instruction
            }
            type="tip"
          />
        </div>

        {/* Mobile/Tablet Floating Feedback Pill directly above TransportControls */}
        <div className="md:hidden pointer-events-auto">
          <FeedbackBadge
            lastStrum={lastStrumFeedback}
            targetChord={activeChord}
            isCorrect={lastStrumFeedback?.isCorrect ?? true}
            streak={streak}
            colorBlindMode={colorBlindMode}
            theme={theme}
          />
        </div>

        {/* Bottom Center: Transport Drill Controls with prominent Strum Button */}
        <div className="pointer-events-auto max-w-full">
          <TransportControls
            isPlaying={isPlaying}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onPrevious={() => {
              const idx = chords.findIndex((c) => c.id === activeChordId);
              handleSelectChord(chords[(idx - 1 + chords.length) % chords.length].id);
            }}
            onNext={() => {
              const idx = chords.findIndex((c) => c.id === activeChordId);
              handleSelectChord(chords[(idx + 1) % chords.length].id);
            }}
            onReset={() => setCurrentBeat(0)}
            onStrum={handleDirectStrum}
            currentBeat={currentBeat}
            totalBeats={Math.max(4, (activeLesson?.sequence?.length || 4) * 4)}
            bpm={bpm}
            onBpmChange={setBpm}
            metronomeEnabled={metronomeEnabled}
            onMetronomeToggle={() => setMetronomeEnabled((prev) => !prev)}
          />
        </div>

        {/* Bottom Right (Tablet/Desktop md+): Real-time Feedback & SVG Chord Diagram */}
        <div className="hidden md:flex pointer-events-auto flex-col items-end gap-2">
          <FeedbackBadge
            lastStrum={lastStrumFeedback}
            targetChord={activeChord}
            isCorrect={lastStrumFeedback?.isCorrect ?? true}
            streak={streak}
            colorBlindMode={colorBlindMode}
            theme={theme}
          />
          <ChordDiagram chord={activeChord} size="sm" colorBlindMode={colorBlindMode} theme={theme} />
        </div>
      </footer>

      {/* 5. Modals & Drawers */}
      <SettingsPanel
        isOpen={showSettings}
        onClose={() => {
          setShowSettings(false);
          setActiveTab(null);
        }}
        settings={{ instrument: instrumentId, volume, strumSensitivity: sensitivity, colorBlindMode, theme }}
        onSettingsChange={(newSettings) => {
          if (newSettings.instrument) handleInstrumentChange(newSettings.instrument);
          if (newSettings.volume !== undefined) setVolume(newSettings.volume);
          if (newSettings.strumSensitivity !== undefined) {
            setSensitivity(newSettings.strumSensitivity);
            updateSensitivity(newSettings.strumSensitivity);
          }
          if (newSettings.theme) {
            handleThemeChange(newSettings.theme);
          }
          if (newSettings.colorBlindMode) {
            handleColorBlindModeChange(newSettings.colorBlindMode);
          }
          if (!newSettings.theme && !newSettings.colorBlindMode) {
            dataLayer.saveSettings(newSettings);
          }
        }}
        availableCameras={availableCameras}
        currentCameraId={activeCameraId}
        onCameraChange={switchCamera}
      />

      <TelemetryPanel
        isOpen={showTelemetry}
        onClose={() => setShowTelemetry(false)}
        stats={telemetryStats}
      />

      <EffectsPanel
        isOpen={showEffects}
        onClose={() => {
          setShowEffects(false);
          setActiveTab(null);
        }}
        effects={effects}
        onEffectChange={setEffect}
        onEffectToggle={toggleEffect}
      />

      <TuningPanel
        isOpen={showTuning}
        onClose={() => {
          setShowTuning(false);
          setActiveTab(null);
        }}
        tuning={tuning}
        onTuningChange={setTuning}
        onPresetSelect={loadTuningPreset}
        onTestString={async (strIdx, note) => {
          if (!isAudioReady) await initAudio();
          playString(strIdx, note, 0.85);
        }}
        instrument={currentInstrument}
      />

      <LessonsPanel
        isOpen={showLessons}
        onClose={() => {
          setShowLessons(false);
          setActiveTab(null);
        }}
        lessons={lessons}
        currentLessonIndex={currentLessonIndex}
        completedLessons={completedLessons}
        onSelectLesson={handleSelectLesson}
        chords={chords}
        activeChordId={activeChordId}
        onSelectChord={handleSelectChord}
        onPreviewChord={(chordId) => handleDirectStrum('down', 0.85, chordId)}
        onOpenChordBasics={() => {
          setSkillOnboardingMode('chord-basics');
          setShowSkillOnboarding(true);
        }}
        colorBlindMode={colorBlindMode}
        theme={theme}
      />

      <StrumZoneCalibrator
        isOpen={showCalibrator}
        onClose={() => {
          setShowCalibrator(false);
          setActiveTab(null);
        }}
        zone={strumZone}
        onZoneChange={(newZone) => {
          setStrumZone(newZone);
          dataLayer.saveCalibration({ zone: newZone });
        }}
      />

      <PlayingGuideModal
        isOpen={showGuide}
        onClose={() => setShowGuide(false)}
      />

      <SkillOnboardingModal
        isOpen={showSkillOnboarding}
        initialMode={skillOnboardingMode}
        currentSkillLevel={skillLevel}
        onComplete={handleSkillOnboardingComplete}
        onPreviewChord={async (chordId) => {
          if (!isAudioReady) await initAudio();
          handleDirectStrum('down', 0.85, chordId);
        }}
        onClose={() => setShowSkillOnboarding(false)}
        colorBlindMode={colorBlindMode}
        theme={theme}
      />

      {/* 6. First-Launch Splash / Audio Context Unlock Screen */}
      {showWelcome && (
        <div
          onClick={handleStartApp}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-900/45 dark:bg-black/85 backdrop-blur-md cursor-pointer animate-fade-in"
        >
          <div className="glass-panel p-8 max-w-md mx-4 text-center border border-white/15 shadow-2xl space-y-5">
            <div className="w-16 h-16 mx-auto rounded-full bg-crimson/20 border border-crimson/40 flex items-center justify-center text-crimson shadow-lg shadow-crimson/30">
              <Guitar className="w-8 h-8" />
            </div>

            <div>
              <h1 className="text-3xl font-black tracking-tight text-white mb-1 flex items-center justify-center gap-2">
                ARmonize
                <Sparkles className="w-5 h-5 text-crimson animate-pulse" />
              </h1>
              <p className="text-xs text-zinc-400 font-mono tracking-wider uppercase">
                Augmented Reality Guitar Simulator
              </p>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">
              Play real guitar chords in Augmented Reality! Strum with natural hand gestures in the highlighted strum box, or tap / swipe the strings directly.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                className="w-full sm:w-auto px-6 py-3 rounded-full bg-crimson hover:bg-crimson/90 text-on-accent font-bold text-sm tracking-wide shadow-lg shadow-crimson/50 animate-pulse"
              >
                Tap to Start AR Experience
              </button>
              <button
                type="button"
                onClick={async (e) => {
                  e.stopPropagation();
                  await handleStartApp();
                  setShowCalibrator(true);
                }}
                className="w-full sm:w-auto px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-zinc-200 font-semibold text-xs tracking-wide transition-colors"
              >
                Calibrate Strum Box
              </button>
            </div>

            <p className="text-[11px] text-zinc-500">
              Tip: You can also press <span className="text-white font-mono bg-white/10 px-1 rounded">Space</span> to strum anytime!
            </p>
          </div>
        </div>
      )}

      <InstallPWABanner
        showInstallBanner={false}
        canInstallNatively={canInstallNatively}
        isIOS={isIOS}
        onInstall={promptInstall}
        onDismiss={dismissPrompt}
        inSimulator={true}
      />
    </div>
  );
}
