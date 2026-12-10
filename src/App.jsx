import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useCamera } from './hooks/useCamera';
import { useHandTracking } from './hooks/useHandTracking';
import { useAudio } from './hooks/useAudio';
import { usePWAInstall } from './mobile/usePWAInstall';
import { useVoiceCommands, isVoiceRecognitionSupported } from './hooks/useVoiceCommands';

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
import ElectricPedalboard from './components/ElectricPedalboard';
import TuningPanel from './components/TuningPanel';
import StrumZoneCalibrator from './components/StrumZoneCalibrator';
import PlayingGuideModal from './components/PlayingGuideModal';
import SkillOnboardingModal from './components/SkillOnboardingModal';
import LessonsPanel from './components/LessonsPanel';
import LandingPage from './components/LandingPage';
import AssessmentPanel from './components/AssessmentPanel';
import InstallPWABanner from './mobile/InstallPWABanner';

import chords, { getChordById } from './data/chords';
import lessons from './data/lessons';
import { INSTRUMENTS, getInstrument } from './services/instrumentConfig';
import dataLayer from './services/dataLayer';
import { DEFAULT_STRUM_ZONE } from './services/handTracking';
import { getColorBlindPalette, getNextColorBlindMode } from './services/colorBlindConfig';
import accessibilityAudio from './services/accessibilityAudio';
import {
  LEARNING_ACTIVITIES,
  evaluateActivityAttempt,
  computeWrongChordNotes,
} from './services/chordAssessment';

import { Guitar, Sparkles, Volume2, Hand, Zap, Award, HelpCircle, Mic, MicOff } from 'lucide-react';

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
  const [instrumentId, setInstrumentId] = useState(
    INSTRUMENTS[initialSettings?.instrument] ? initialSettings.instrument : 'acoustic'
  );
  const [strumZone, setStrumZone] = useState(initialCalibration?.zone || DEFAULT_STRUM_ZONE);
  const [sensitivity, setSensitivity] = useState(initialSettings?.strumSensitivity || 1.0);
  const [colorBlindMode, setColorBlindMode] = useState(initialSettings?.colorBlindMode || 'standard');
  const [theme, setTheme] = useState(initialSettings?.theme || 'dark');
  const [lowVisionMode, setLowVisionMode] = useState(Boolean(initialSettings?.lowVisionMode));
  const [lowVisionDimmer, setLowVisionDimmer] = useState(
    typeof initialSettings?.lowVisionDimmer === 'number' ? initialSettings.lowVisionDimmer : 0.82
  );
  const [voiceGuidance, setVoiceGuidance] = useState(Boolean(initialSettings?.voiceGuidance));
  const [audioCues, setAudioCues] = useState(Boolean(initialSettings?.audioCues));
  const [hapticFeedback, setHapticFeedback] = useState(
    initialSettings?.hapticFeedback !== undefined ? Boolean(initialSettings.hapticFeedback) : true
  );
  const [voiceRate, setVoiceRate] = useState(
    typeof initialSettings?.voiceRate === 'number' ? initialSettings.voiceRate : 1.05
  );
  const [voiceCommandsEnabled, setVoiceCommandsEnabled] = useState(
    Boolean(initialSettings?.voiceCommandsEnabled)
  );
  const [srPoliteMessage, setSrPoliteMessage] = useState('');
  const [srAssertiveMessage, setSrAssertiveMessage] = useState('');

  const announceSR = useCallback((message, assertive = false) => {
    if (!message) return;
    const setter = assertive ? setSrAssertiveMessage : setSrPoliteMessage;
    // Clear briefly so repeating the same message still triggers NVDA/VoiceOver/TalkBack
    setter('');
    requestAnimationFrame(() => setter(String(message)));
  }, []);

  // Keep Accessibility Audio & Haptics singleton synchronized with user preferences
  useEffect(() => {
    accessibilityAudio.configure({
      voiceEnabled: voiceGuidance,
      earconsEnabled: audioCues,
      hapticsEnabled: hapticFeedback,
      voiceRate,
    });
  }, [voiceGuidance, audioCues, hapticFeedback, voiceRate]);

  // Apply Light/Dark Theme, Color-Blind & Low-Vision Accessibility CSS custom properties globally
  useEffect(() => {
    const resolvedTheme = lowVisionMode ? 'dark' : theme === 'light' ? 'light' : 'dark';
    const palette = getColorBlindPalette(colorBlindMode, resolvedTheme);
    const root = document.documentElement;
    root.dataset.theme = resolvedTheme;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.dataset.cbMode = palette.id;
    root.dataset.lowVision = lowVisionMode ? 'true' : 'false';

    if (lowVisionMode) {
      // WCAG AAA Pure Yellow (#FFD600) on Pure Black (#000000) -> 15.8:1 luminance contrast
      root.style.setProperty('--color-accent-rgb', '255 214 0');
      root.style.setProperty('--color-accent-dark-rgb', '202 138 4');
      root.style.setProperty('--color-on-accent', '#000000');
    } else {
      root.style.setProperty('--color-accent-rgb', palette.accentRgb);
      root.style.setProperty('--color-accent-dark-rgb', palette.accentDarkRgb);
      root.style.setProperty('--color-on-accent', palette.onPrimaryTextHex);
    }
  }, [colorBlindMode, theme, lowVisionMode]);

  const handleLowVisionChange = useCallback((enabled) => {
    const next = Boolean(enabled);
    const canUseSpeechRec = isVoiceRecognitionSupported();
    setLowVisionMode(next);
    if (next) {
      // One-toggle legally blind preset: activate Voice Guidance, Voice Commands, Audio Radar & Haptics
      setVoiceGuidance(true);
      setAudioCues(true);
      setHapticFeedback(true);
      if (canUseSpeechRec) {
        setVoiceCommandsEnabled(true);
      }
      accessibilityAudio.configure({ voiceEnabled: true, earconsEnabled: true, hapticsEnabled: true });
      dataLayer.saveSettings({
        lowVisionMode: true,
        voiceGuidance: true,
        audioCues: true,
        hapticFeedback: true,
        ...(canUseSpeechRec ? { voiceCommandsEnabled: true } : {}),
      });
      accessibilityAudio.vibrate('zoneEnter', true);
      accessibilityAudio.playAligned(true);
      accessibilityAudio.speak('Low Vision Mode enabled. Voice guidance and voice commands active.', {
        priority: 'high',
        force: true,
      });
      announceSR('Low Vision Mode enabled with voice guidance and voice commands.');
    } else {
      dataLayer.saveSettings({ lowVisionMode: false });
      accessibilityAudio.vibrate('tap');
      accessibilityAudio.speak('Low Vision Mode turned off.', { priority: 'high' });
      announceSR('Low Vision Mode turned off.');
    }
  }, [announceSR]);

  const handleToggleLowVision = useCallback(() => {
    handleLowVisionChange(!lowVisionMode);
  }, [handleLowVisionChange, lowVisionMode]);

  const handleVoiceGuidanceChange = useCallback((enabled) => {
    const next = Boolean(enabled);
    setVoiceGuidance(next);
    accessibilityAudio.configure({ voiceEnabled: next });
    dataLayer.saveSettings({ voiceGuidance: next });
    accessibilityAudio.vibrate('tap');
    announceSR(next ? 'Spoken voice guidance enabled.' : 'Spoken voice guidance disabled.');
    if (next) {
      accessibilityAudio.speak('Voice guidance enabled.', { priority: 'high', force: true });
    }
  }, [announceSR]);

  const handleToggleVoiceGuidance = useCallback(() => {
    handleVoiceGuidanceChange(!voiceGuidance);
  }, [handleVoiceGuidanceChange, voiceGuidance]);

  const handleVoiceCommandsChange = useCallback(
    (enabled) => {
      const next = Boolean(enabled);
      setVoiceCommandsEnabled(next);
      dataLayer.saveSettings({ voiceCommandsEnabled: next });
      accessibilityAudio.vibrate('tap');
      if (next && !isVoiceRecognitionSupported()) {
        const unsupportedMsg =
          'Voice commands are not supported in this browser. Please open ARmonize in Google Chrome or Microsoft Edge.';
        announceSR(unsupportedMsg, true);
        accessibilityAudio.speak(unsupportedMsg, { priority: 'high', force: true });
        return;
      }
      announceSR(
        next
          ? 'Hands-free voice commands listening. Say next chord, play G major, strum, or help.'
          : 'Hands-free voice commands stopped.'
      );
      if (next) {
        accessibilityAudio.speak('Voice commands ready.', { priority: 'high', force: true });
      } else {
        accessibilityAudio.speak('Voice commands off.', { priority: 'high' });
      }
    },
    [announceSR]
  );

  const handleToggleVoiceCommands = useCallback(() => {
    handleVoiceCommandsChange(!voiceCommandsEnabled);
  }, [handleVoiceCommandsChange, voiceCommandsEnabled]);

  const handleAudioCuesChange = useCallback((enabled) => {
    const next = Boolean(enabled);
    setAudioCues(next);
    accessibilityAudio.configure({ earconsEnabled: next });
    dataLayer.saveSettings({ audioCues: next });
    accessibilityAudio.vibrate('tap');
    if (next) {
      accessibilityAudio.unlockAudioForTest().then(() => accessibilityAudio.playZoneEnter(true));
    }
  }, []);

  const handleHapticFeedbackChange = useCallback((enabled) => {
    const next = Boolean(enabled);
    setHapticFeedback(next);
    accessibilityAudio.configure({ hapticsEnabled: next });
    dataLayer.saveSettings({ hapticFeedback: next });
    if (next) accessibilityAudio.vibrate('zoneEnter', true);
  }, []);

  const handleVoiceRateChange = useCallback((rate) => {
    const clamped = Math.max(0.75, Math.min(1.5, Number(rate) || 1.05));
    setVoiceRate(clamped);
    accessibilityAudio.configure({ voiceRate: clamped });
    dataLayer.saveSettings({ voiceRate: clamped });
  }, []);

  const handleLowVisionDimmerChange = useCallback((value) => {
    const clamped = Math.max(0.4, Math.min(0.95, Number(value) || 0.82));
    setLowVisionDimmer(clamped);
    dataLayer.saveSettings({ lowVisionDimmer: clamped });
  }, []);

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

  // ── 6-Step Guided Learning & Assessment Flow State ──────────────────────────
  // Stages: 'closed' | 'tutorial' (Step 1) | 'practice' (Step 2) | 'assessment' (Step 3) | 'results' (Steps 4-5) | 'progress' (Step 6)
  const [assessmentStage, setAssessmentStage] = useState('closed');
  const [selectedActivityId, setSelectedActivityId] = useState(LEARNING_ACTIVITIES[0].id);
  const [assessmentLiveEval, setAssessmentLiveEval] = useState(null);
  const [assessmentResetNonce, setAssessmentResetNonce] = useState(0);
  const [assessmentWrongNotice, setAssessmentWrongNotice] = useState(null);
  const [practiceDurationSec, setPracticeDurationSec] = useState(0);
  const [practiceStrumCount, setPracticeStrumCount] = useState(0);
  const [assessmentStrumLogs, setAssessmentStrumLogs] = useState([]);
  const [assessmentBeatPulse, setAssessmentBeatPulse] = useState(0);
  const [assessmentMetronomeOn, setAssessmentMetronomeOn] = useState(true);
  const [latestActivityReport, setLatestActivityReport] = useState(null);
  const [activityAttempts, setActivityAttempts] = useState(initialProgress?.activityAttempts || []);
  const [completedActivities, setCompletedActivities] = useState(
    initialProgress?.completedActivities || []
  );
  const [unlockedActivityOrder, setUnlockedActivityOrder] = useState(
    Number(initialProgress?.unlockedActivityOrder) || 1
  );

  const assessmentWrongTimerRef = useRef(null);
  const assessmentLiveEvalRef = useRef(null);
  const assessmentStrumLogsRef = useRef([]);
  const practiceDurationRef = useRef(0);
  const assessmentFinishingRef = useRef(false);

  const currentActivity =
    LEARNING_ACTIVITIES.find((a) => a.id === selectedActivityId) || LEARNING_ACTIVITIES[0];
  const isInteractiveAssessmentView =
    assessmentStage === 'practice' || assessmentStage === 'assessment';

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
    playWrongChordStrum,
    setEffect,
    toggleEffect,
    effects,
    tuning,
    setTuning,
    loadTuningPreset,
    transposeChordNote,
    transposeChordNotes,
    playMetronomeClick,
  } = useAudio(instrumentId);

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

  // ── Assessment Wrong-Position Audio Feedback ────────────────────────────────
  const triggerAssessmentWrongSound = useCallback(
    (direction = 'down', velocity = 0.85, evalSnapshot = null, customNotice = null) => {
      const targetChord = getChordById(currentActivity?.chordId) || activeChord;
      const evalRef = evalSnapshot || assessmentLiveEvalRef.current;
      const wrongNotes = computeWrongChordNotes(
        evalRef,
        targetChord,
        currentInstrument?.stringCount || 6
      );
      playWrongChordStrum(wrongNotes, direction, velocity);

      setLastStrumFeedback({
        stringIndex: 0,
        direction,
        velocity,
        isChordStrum: true,
        isMuted: false,
        isCorrect: false,
        playedChordId: null,
        playedChordName: 'Wrong Position',
        timestamp: performance.now(),
      });

      setAssessmentWrongNotice(customNotice || 'Wrong finger position — adjust the red circles!');
      accessibilityAudio.announceStrumOutcome({
        isCorrect: false,
        isAssessment: true,
        wrongNotice: customNotice || 'Wrong finger position. Adjust your fingers.',
      });
      if (assessmentWrongTimerRef.current) clearTimeout(assessmentWrongTimerRef.current);
      assessmentWrongTimerRef.current = setTimeout(() => {
        setAssessmentWrongNotice(null);
      }, 1500);
    },
    [currentActivity, activeChord, currentInstrument, playWrongChordStrum]
  );

  const playAssessmentTrueChord = useCallback(
    (chordObj, direction = 'down', velocity = 0.88) => {
      if (!chordObj || !chordObj.strings) return;
      const activeNotes = transposeChordNotes(chordObj.strings);
      playStrum(activeNotes, direction, velocity);
      setLastStrumFeedback({
        stringIndex: 0,
        direction,
        velocity,
        isChordStrum: true,
        isMuted: false,
        isCorrect: true,
        playedChordId: chordObj.id,
        playedChordName: chordObj.name,
        timestamp: performance.now(),
      });
    },
    [transposeChordNotes, playStrum]
  );

  // ── Unified Strum Handler for Step 2 (Guided Practice) & Step 3 (Assessment) ─
  const handleActivityStrum = useCallback(
    (direction = 'down', velocity = 0.85) => {
      if (assessmentFinishingRef.current) return;
      const evalSnap = assessmentLiveEvalRef.current;
      const isFingerCorrect = Boolean(evalSnap?.isChordCorrect);
      const isSelectedChordCorrect = activeChordId === currentActivity.chordId;
      const isFullyCorrectForActivity = isFingerCorrect && isSelectedChordCorrect;

      if (assessmentStage === 'practice') {
        setPracticeStrumCount((c) => c + 1);
        if (isFingerCorrect) {
          setAssessmentWrongNotice(null);
          playAssessmentTrueChord(activeChord, direction, velocity);
        } else {
          triggerAssessmentWrongSound(direction, velocity, evalSnap);
        }
        return;
      }

      if (assessmentStage === 'assessment') {
        const expectedIdx = assessmentStrumLogsRef.current.length;
        const expectedDir = currentActivity.pattern[expectedIdx] || 'down';
        const logEntry = {
          selectedChordId: activeChordId,
          fingerPlacementCorrect: isFingerCorrect,
          direction,
          timestamp: performance.now(),
        };

        const nextLogs = [...assessmentStrumLogsRef.current, logEntry];
        assessmentStrumLogsRef.current = nextLogs;
        setAssessmentStrumLogs(nextLogs);

        if (isFullyCorrectForActivity) {
          playAssessmentTrueChord(activeChord, direction, velocity);
          if (direction !== expectedDir) {
            setAssessmentWrongNotice(
              `Beat ${expectedIdx + 1}: Expected ${expectedDir.toUpperCase()} strum (got ${direction.toUpperCase()})`
            );
            if (assessmentWrongTimerRef.current) clearTimeout(assessmentWrongTimerRef.current);
            assessmentWrongTimerRef.current = setTimeout(() => setAssessmentWrongNotice(null), 1300);
          } else {
            setAssessmentWrongNotice(null);
          }
        } else {
          const reason = !isSelectedChordCorrect
            ? `Wrong chord selected (${activeChordId}) — select ${currentActivity.chordId}!`
            : 'Wrong finger position — adjust the red circles!';
          triggerAssessmentWrongSound(direction, velocity, evalSnap, reason);
        }

        // Completed all required strums in the pattern -> Step 4 (System Evaluation) -> Step 5 (Result) & Step 6 (Progress)
        if (nextLogs.length >= currentActivity.pattern.length) {
          assessmentFinishingRef.current = true;
          const report = evaluateActivityAttempt(
            currentActivity,
            nextLogs,
            practiceDurationRef.current
          );
          const saved = dataLayer.saveActivityAttempt(report);
          setActivityAttempts(saved.activityAttempts);
          setCompletedActivities(saved.completedActivities);
          setUnlockedActivityOrder(saved.unlockedActivityOrder);
          setLatestActivityReport(saved.latestAttempt);

          setTimeout(() => {
            assessmentFinishingRef.current = false;
            setAssessmentStage('results');
            if (report.passed) {
              accessibilityAudio.playSuccess();
              accessibilityAudio.vibrate('success');
              accessibilityAudio.speak(
                `Activity passed! Accuracy ${report.accuracyPercent} percent.`,
                { priority: 'high', key: 'assessment:result', cooldownMs: 1000 }
              );
            } else {
              accessibilityAudio.playWarning();
              accessibilityAudio.vibrate('warning');
              accessibilityAudio.speak(
                `Assessment finished. Accuracy ${report.accuracyPercent} percent. Try again.`,
                { priority: 'high', key: 'assessment:result', cooldownMs: 1000 }
              );
            }
          }, 420);
        }
      }
    },
    [
      assessmentStage,
      activeChordId,
      activeChord,
      currentActivity,
      playAssessmentTrueChord,
      triggerAssessmentWrongSound,
    ]
  );

  // ── Direct Strum Trigger (Mouse, Touch, Spacebar, Button) ───────────────────
  const handleDirectStrum = useCallback(
    (direction = 'down', velocity = 0.85, chordIdOverride = null) => {
      // In Step 2 (Guided Practice) & Step 3 (Assessment): gate audio strictly on finger placement & log strums
      if (assessmentStage === 'practice' || assessmentStage === 'assessment') {
        handleActivityStrum(direction, velocity);
        return;
      }

      const targetChord = chordIdOverride ? getChordById(chordIdOverride) || activeChord : activeChord;
      if (!targetChord || !targetChord.strings) return;
      const activeNotes = transposeChordNotes(targetChord.strings);
      playStrum(activeNotes, direction, velocity);
      accessibilityAudio.announceStrumOutcome({ isCorrect: true, isAssessment: false });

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
    [
      assessmentStage,
      handleActivityStrum,
      activeChord,
      playStrum,
      transposeChordNotes,
      recordLessonStrum,
    ]
  );

  // ── 6-Step Assessment Lifecycle Handlers ────────────────────────────────────
  const clearAssessmentTimer = useCallback(() => {
    if (assessmentWrongTimerRef.current) {
      clearTimeout(assessmentWrongTimerRef.current);
      assessmentWrongTimerRef.current = null;
    }
  }, []);

  const openAssessmentSetup = useCallback(() => {
    clearAssessmentTimer();
    setIsPlaying(false);
    setShowLessons(false);
    setShowSettings(false);
    setShowEffects(false);
    setShowTuning(false);
    setShowCalibrator(false);
    setActiveTab('assess');
    setAssessmentStage('tutorial');
  }, [clearAssessmentTimer]);

  const handleExitAssessment = useCallback(() => {
    clearAssessmentTimer();
    assessmentFinishingRef.current = false;
    assessmentLiveEvalRef.current = null;
    assessmentStrumLogsRef.current = [];
    setAssessmentStrumLogs([]);
    setAssessmentWrongNotice(null);
    setAssessmentLiveEval(null);
    setAssessmentStage('closed');
    setActiveTab(null);
  }, [clearAssessmentTimer]);

  const handleSelectActivity = useCallback(
    (activityId) => {
      const act = LEARNING_ACTIVITIES.find((a) => a.id === activityId);
      if (!act || act.order > unlockedActivityOrder) return;
      setSelectedActivityId(act.id);
      setActiveChordId(act.chordId);
      setPracticeDurationSec(0);
      practiceDurationRef.current = 0;
      setPracticeStrumCount(0);
      setAssessmentStrumLogs([]);
      assessmentStrumLogsRef.current = [];
      setLatestActivityReport(null);
      setAssessmentStage('tutorial');
    },
    [unlockedActivityOrder]
  );

  const handleStartGuidedPractice = useCallback(async () => {
    await initAudio();
    setIsPlaying(false);
    setAutoChordEnabled(false);
    setActiveChordId(currentActivity.chordId);
    setAssessmentWrongNotice(null);
    setAssessmentResetNonce((n) => n + 1);
    setAssessmentStage('practice');
  }, [initAudio, currentActivity]);

  const handleStartActivityAssessment = useCallback(async () => {
    await initAudio();
    setIsPlaying(false);
    setAutoChordEnabled(false);
    setActiveChordId(currentActivity.chordId);
    assessmentFinishingRef.current = false;
    assessmentStrumLogsRef.current = [];
    setAssessmentStrumLogs([]);
    setAssessmentWrongNotice(null);
    setAssessmentResetNonce((n) => n + 1);
    setAssessmentStage('assessment');
  }, [initAudio, currentActivity]);

  const handleRestartAssessmentPattern = useCallback(() => {
    assessmentFinishingRef.current = false;
    assessmentStrumLogsRef.current = [];
    setAssessmentStrumLogs([]);
    setAssessmentWrongNotice(null);
  }, []);

  const handleAssessmentEval = useCallback((evalResult) => {
    assessmentLiveEvalRef.current = evalResult;
    setAssessmentLiveEval(evalResult);
  }, []);

  const handleAssessmentFingerDrop = useCallback(
    async ({ fingerResult, evalData }) => {
      if (
        (assessmentStage !== 'practice' && assessmentStage !== 'assessment') ||
        assessmentFinishingRef.current
      ) {
        return;
      }
      if (!isAudioReady) {
        await initAudio();
      }
      if (evalData?.isChordCorrect) {
        setAssessmentWrongNotice(null);
        // Play the real chord preview once all fingertips land on green!
        playAssessmentTrueChord(activeChord, 'down', 0.85);
      } else if (fingerResult && fingerResult.status !== 'correct') {
        triggerAssessmentWrongSound('down', 0.82, evalData);
      }
    },
    [
      assessmentStage,
      isAudioReady,
      initAudio,
      activeChord,
      playAssessmentTrueChord,
      triggerAssessmentWrongSound,
    ]
  );

  // Track Step 2 Guided Practice duration (persisted in Step 6 Progress Monitoring)
  useEffect(() => {
    if (assessmentStage !== 'practice') return;
    const timer = setInterval(() => {
      practiceDurationRef.current += 1;
      setPracticeDurationSec(practiceDurationRef.current);
    }, 1000);
    return () => clearInterval(timer);
  }, [assessmentStage]);

  // Step 3 Assessment tempo pulse / metronome for timing reference
  useEffect(() => {
    if (assessmentStage !== 'assessment') return;
    const intervalMs = Math.round(60000 / (currentActivity?.bpm || 75));
    let beat = 0;
    setAssessmentBeatPulse(0);
    const timer = setInterval(() => {
      beat = (beat + 1) % (currentActivity?.pattern?.length || 4);
      setAssessmentBeatPulse(beat);
      if (assessmentMetronomeOn) {
        playMetronomeClick(beat === 0);
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }, [assessmentStage, currentActivity, assessmentMetronomeOn, playMetronomeClick]);

  useEffect(() => () => clearAssessmentTimer(), [clearAssessmentTimer]);

  // ── Hand Tracking Strum Handler (Two-Hand Chord Sign + String-Crossing Strum) ──
  const handleHandStrum = useCallback(
    (strumEvent) => {
      // In Step 2 (Practice) & Step 3 (Assessment): use unified strict audio & pattern evaluation
      if (assessmentStage === 'practice' || assessmentStage === 'assessment') {
        handleActivityStrum(strumEvent.direction || 'down', strumEvent.velocity || 0.82);
        return;
      }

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
        accessibilityAudio.announceStrumOutcome({ isCorrect: false, isMuted: true });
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
      accessibilityAudio.announceStrumOutcome({ isCorrect: matchedTarget, isMuted: false });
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
    [
      activeChord,
      playString,
      playStrum,
      playMutedStrum,
      transposeChordNote,
      transposeChordNotes,
      recordLessonStrum,
      assessmentStage,
      handleActivityStrum,
    ]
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
    (id, options = {}) => {
      setActiveChordId(id);
      const chordObj = getChordById(id);
      if (chordObj) {
        accessibilityAudio.announceChord(chordObj, { isDrillAuto: Boolean(options.isDrillAuto) });
        announceSR(`Chord ${chordObj.name || chordObj.id} selected`);
      }
    },
    [announceSR]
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
            handleSelectChord(targetChordId, { isDrillAuto: true });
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

  const savedElectricPedalsRef = useRef(initialSettings?.electricPedals || null);

  const applySavedElectricPedals = useCallback(
    (pedalsMap) => {
      if (!pedalsMap) return;
      Object.entries(pedalsMap).forEach(([fxId, cfg]) => {
        if (cfg?.params) setEffect(fxId, cfg.params);
        if (typeof cfg?.enabled === 'boolean') toggleEffect(fxId, cfg.enabled);
      });
    },
    [setEffect, toggleEffect]
  );

  // Restore saved electric pedal settings once audio initializes on electric
  useEffect(() => {
    if (isAudioReady && instrumentId === 'electric' && savedElectricPedalsRef.current) {
      applySavedElectricPedals(savedElectricPedalsRef.current);
    }
  }, [isAudioReady, instrumentId, applySavedElectricPedals]);

  const persistElectricPedals = useCallback((nextMap) => {
    savedElectricPedalsRef.current = nextMap;
    dataLayer.saveSettings({ electricPedals: nextMap });
  }, []);

  const handleElectricEffectChange = useCallback(
    (name, params) => {
      setEffect(name, params);
      const current = savedElectricPedalsRef.current || {
        distortion: effects.distortion || { enabled: true, params: { distortion: 0.28, wet: 0.22 } },
        reverb: effects.reverb || { enabled: true, params: { wet: 0.15 } },
        delay: effects.delay || { enabled: true, params: { wet: 0.1, feedback: 0.15 } },
      };
      persistElectricPedals({
        ...current,
        [name]: {
          enabled: current[name]?.enabled ?? effects[name]?.enabled ?? true,
          params: { ...(current[name]?.params || effects[name]?.params || {}), ...params },
        },
      });
    },
    [setEffect, effects, persistElectricPedals]
  );

  const handleElectricEffectToggle = useCallback(
    (name, enabled) => {
      toggleEffect(name, enabled);
      const current = savedElectricPedalsRef.current || {
        distortion: effects.distortion || { enabled: true, params: { distortion: 0.28, wet: 0.22 } },
        reverb: effects.reverb || { enabled: true, params: { wet: 0.15 } },
        delay: effects.delay || { enabled: true, params: { wet: 0.1, feedback: 0.15 } },
      };
      persistElectricPedals({
        ...current,
        [name]: {
          enabled,
          params: { ...(current[name]?.params || effects[name]?.params || {}) },
        },
      });
    },
    [toggleEffect, effects, persistElectricPedals]
  );

  const handleApplyElectricPreset = useCallback(
    (pedalsMap) => {
      applySavedElectricPedals(pedalsMap);
      persistElectricPedals(pedalsMap);
    },
    [applySavedElectricPedals, persistElectricPedals]
  );

  // ── Instrument Switching ────────────────────────────────────────────────────
  const handleInstrumentChange = useCallback(
    async (newInstId) => {
      setInstrumentId(newInstId);
      await setInstrument(newInstId);
      if (newInstId === 'electric' && savedElectricPedalsRef.current) {
        applySavedElectricPedals(savedElectricPedalsRef.current);
      }
      dataLayer.saveSettings({ instrument: newInstId });
      const instName = INSTRUMENTS[newInstId]?.name || newInstId;
      accessibilityAudio.announceInstrument(instName);
      announceSR(`${instName} selected`);
    },
    [setInstrument, applySavedElectricPedals, announceSR]
  );

  // ── Repeat Active Chord & Finger Tip Aloud (Voice "Repeat" or Key: R) ───────
  const handleRepeatStatus = useCallback(() => {
    const chordName = activeChord?.name || activeChordId;
    const tipText = activeChord?.tip ? ` ${activeChord.tip}` : '';
    const instName = currentInstrument?.name || 'Acoustic Guitar';
    const fullText = `Current chord is ${chordName} on ${instName}.${tipText}`;
    announceSR(fullText);
    accessibilityAudio.vibrate('tap');
    accessibilityAudio.speak(fullText, { priority: 'high', force: true });
  }, [activeChord, activeChordId, currentInstrument, announceSR]);

  // ── Hands-Free Voice Command Execution (Phase 3 HCI) ────────────────────────
  const handleVoiceCommand = useCallback(
    async (cmd) => {
      if (!cmd) return;
      await initAudio();
      switch (cmd.type) {
        case 'START_AR': {
          setShowWelcome(false);
          if (viewMode !== 'simulator') {
            setViewMode('simulator');
          }
          if (!isCameraOn && !stream) {
            startStream(activeCameraId);
          }
          announceSR('AR guitar simulator started');
          accessibilityAudio.speak('AR simulator started', { priority: 'high' });
          break;
        }
        case 'NEXT_CHORD': {
          const idx = chords.findIndex((c) => c.id === activeChordId);
          handleSelectChord(chords[(idx + 1) % chords.length].id);
          break;
        }
        case 'PREV_CHORD': {
          const idx = chords.findIndex((c) => c.id === activeChordId);
          handleSelectChord(chords[(idx - 1 + chords.length) % chords.length].id);
          break;
        }
        case 'SELECT_CHORD': {
          if (getChordById(cmd.chordId)) {
            handleSelectChord(cmd.chordId);
          }
          break;
        }
        case 'SELECT_AND_STRUM': {
          if (cmd.chordId && getChordById(cmd.chordId)) {
            setActiveChordId(cmd.chordId);
            handleDirectStrum(cmd.direction || 'down', 0.9, cmd.chordId);
            const chordName = getChordById(cmd.chordId)?.name || cmd.chordId;
            const msg = cmd.reply || `Playing ${chordName}`;
            announceSR(msg);
            if (cmd.fromAI || voiceGuidance) {
              accessibilityAudio.speak(msg, { priority: 'high', force: Boolean(cmd.fromAI) });
            }
          }
          break;
        }
        case 'STRUM': {
          handleDirectStrum(cmd.direction || 'down', 0.9);
          announceSR(`Strummed ${activeChord?.name || activeChordId} ${cmd.direction || 'down'}`);
          break;
        }
        case 'PLAY_DRILL': {
          setIsPlaying(true);
          announceSR('Drill started');
          accessibilityAudio.speak('Drill started', { priority: 'high' });
          break;
        }
        case 'PAUSE_DRILL': {
          setIsPlaying(false);
          announceSR('Drill paused');
          accessibilityAudio.speak('Drill paused', { priority: 'high' });
          break;
        }
        case 'TEMPO_DELTA': {
          setBpm((prev) => {
            const next = Math.max(40, Math.min(220, prev + cmd.delta));
            announceSR(`Tempo ${next} beats per minute`);
            accessibilityAudio.speak(`Tempo ${next} BPM`, { priority: 'high' });
            return next;
          });
          break;
        }
        case 'SET_TEMPO': {
          if (typeof cmd.bpm === 'number') {
            const next = Math.max(40, Math.min(220, Math.round(cmd.bpm)));
            setBpm(next);
            const msg = cmd.reply || `Tempo set to ${next} BPM`;
            announceSR(msg);
            accessibilityAudio.speak(msg, { priority: 'high', force: Boolean(cmd.fromAI) });
          }
          break;
        }
        case 'SET_INSTRUMENT': {
          handleInstrumentChange(cmd.instrumentId);
          break;
        }
        case 'VOLUME_DELTA': {
          const nextVol = Math.max(0.1, Math.min(1.0, Number((volume + cmd.delta).toFixed(2))));
          setVolume(nextVol);
          dataLayer.saveSettings({ volume: nextVol });
          const pct = Math.round(nextVol * 100);
          announceSR(`Volume ${pct} percent`);
          accessibilityAudio.speak(`Volume ${pct} percent`, { priority: 'high' });
          break;
        }
        case 'SET_LOW_VISION': {
          handleLowVisionChange(cmd.enabled);
          break;
        }
        case 'REPEAT_STATUS': {
          handleRepeatStatus();
          break;
        }
        case 'HELP': {
          const helpMsg =
            cmd.reply ||
            'Available voice commands: next chord, previous chord, play G major, strum, acoustic, electric, louder, quieter, start drill, pause, or repeat.';
          announceSR(helpMsg);
          accessibilityAudio.speak(helpMsg, { priority: 'high', force: true });
          break;
        }
        case 'SPEAK_ONLY': {
          if (cmd.reply) {
            announceSR(cmd.reply);
            accessibilityAudio.speak(cmd.reply, { priority: 'high', force: true });
          }
          break;
        }
        default:
          break;
      }
    },
    [
      initAudio,
      activeChordId,
      activeChord,
      handleSelectChord,
      handleDirectStrum,
      handleInstrumentChange,
      volume,
      setVolume,
      handleLowVisionChange,
      handleRepeatStatus,
      announceSR,
      viewMode,
      isCameraOn,
      stream,
      startStream,
      activeCameraId,
      voiceGuidance,
    ]
  );

  const voiceCommands = useVoiceCommands({
    enabled: voiceCommandsEnabled,
    onCommand: handleVoiceCommand,
    appContext: {
      activeChordId,
      activeChordName: activeChord?.name || activeChordId,
      activeChordTip: activeChord?.tip || '',
      instrumentId,
      bpm,
      volume,
      lowVisionMode,
      viewMode,
    },
  });

  // ── Tab Handler ─────────────────────────────────────────────────────────────
  const handleTabChange = useCallback(
    (tab) => {
      if (tab === 'assess') {
        openAssessmentSetup();
        return;
      }
      setActiveTab(tab);
      setShowLessons(tab === 'chords');
      setShowEffects(tab === 'effects');
      setShowTuning(tab === 'tuning');
      setShowSettings(tab === 'settings');
      setShowCalibrator(tab === 'strum');
    },
    [openAssessmentSetup]
  );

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
        if (assessmentStage !== 'closed') {
          handleExitAssessment();
        }
        setActiveTab(null);
        return;
      }

      const activeTag = document.activeElement?.tagName;
      const isFormField =
        activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
      if (
        isFormField ||
        showSettings ||
        showGuide ||
        showSkillOnboarding ||
        assessmentStage === 'tutorial' ||
        assessmentStage === 'results' ||
        assessmentStage === 'progress'
      ) {
        return;
      }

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
      } else if (e.key === 'l' || e.key === 'L') {
        handleToggleLowVision();
      } else if (e.key === 'v' || e.key === 'V') {
        handleToggleVoiceGuidance();
      } else if (e.key === 'm' || e.key === 'M') {
        handleToggleVoiceCommands();
      } else if (e.key === 'r' || e.key === 'R') {
        handleRepeatStatus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeChordId,
    handleDirectStrum,
    handleSelectChord,
    showSettings,
    showGuide,
    showSkillOnboarding,
    assessmentStage,
    handleExitAssessment,
    handleToggleLowVision,
    handleToggleVoiceGuidance,
    handleToggleVoiceCommands,
    handleRepeatStatus,
  ]);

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
          lowVisionMode={lowVisionMode}
          onLowVisionToggle={handleToggleLowVision}
          voiceCommandsEnabled={voiceCommandsEnabled}
          voiceCommandsState={voiceCommands}
          onVoiceCommandsToggle={handleToggleVoiceCommands}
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
      {/* Screen Reader Skip Link & Global ARIA Live Announcers (NVDA / VoiceOver / TalkBack) */}
      <a
        href="#main-transport-controls"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[#FFD600] focus:text-black focus:font-extrabold focus:shadow-2xl"
      >
        Skip to Guitar Controls
      </a>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {srPoliteMessage}
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="true" className="sr-only">
        {srAssertiveMessage}
      </div>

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
          theme={lowVisionMode ? 'dark' : theme}
          lowVisionMode={lowVisionMode}
          lowVisionDimmer={lowVisionDimmer}
          voiceGuidance={voiceGuidance}
          audioCues={audioCues}
          hapticFeedback={hapticFeedback}
          anchorMode={anchorMode}
          lastStrumFeedback={lastStrumFeedback}
          onStringPositionsCalculated={setStringPositions}
          onDirectStrum={handleDirectStrum}
          assessmentConfig={
            isInteractiveAssessmentView
              ? {
                  isActive: true,
                  hideDots: false,
                  holdProgress: 0,
                }
              : null
          }
          onAssessmentEval={handleAssessmentEval}
          onAssessmentFingerDrop={handleAssessmentFingerDrop}
          assessmentResetNonce={assessmentResetNonce}
        />
      </div>

      {/* 2. Top Bar: Responsive ChordSelector + Right Studio Menu */}
      <header className="pointer-events-none">
        {!isInteractiveAssessmentView && (
          <div
            data-tour="chord-selector"
            className="absolute top-14 inset-x-2 md:top-3 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 z-30 pointer-events-auto md:w-[min(calc(100vw-22rem),34rem)] md:min-w-[260px]"
          >
            <ChordSelector
              chords={chords}
              activeChordId={activeChordId}
              onChordSelect={handleSelectChord}
              lessonTitle={activeLesson.title}
              onLessonClick={() => handleTabChange('chords')}
              lowVisionMode={lowVisionMode}
            />
          </div>
        )}

        {/* Quick AR Guitar Switcher (Acoustic / Electric) + Electric Pedals Button */}
        {!isInteractiveAssessmentView && (
          <div
            data-tour="instrument-switcher"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-[7.75rem] left-2 sm:left-4 md:top-14 z-30 pointer-events-auto flex flex-wrap items-center gap-1.5"
          >
            <div
              role="group"
              aria-label="AR Guitar Instrument"
              className={`glass-panel inline-flex items-center gap-1 p-1 border shadow-xl ${
                theme === 'light'
                  ? 'border-slate-900/15 bg-white/85'
                  : 'border-white/15 bg-black/65'
              }`}
            >
              {[
                { id: 'acoustic', label: 'Acoustic', Icon: Guitar },
                { id: 'electric', label: 'Electric', Icon: Zap },
              ].map(({ id, label, Icon }) => {
                const isSelected = instrumentId === id;
                const isElectric = id === 'electric';
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={isSelected}
                    title={`Switch AR guitar to ${INSTRUMENTS[id]?.name || label}`}
                    onClick={() => handleInstrumentChange(id)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold tracking-wide transition-all duration-200 ${
                      isSelected
                        ? isElectric
                          ? 'bg-purple-600 text-white shadow-md shadow-purple-500/40 ring-1 ring-purple-300/60'
                          : 'bg-crimson text-on-accent shadow-md shadow-crimson/40'
                        : theme === 'light'
                          ? 'text-slate-700 hover:text-slate-950 hover:bg-slate-900/10'
                          : 'text-zinc-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isElectric && isSelected ? 'text-amber-300' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {instrumentId === 'electric' && (
              <button
                type="button"
                aria-expanded={showEffects}
                onClick={() => {
                  setShowEffects((prev) => {
                    const next = !prev;
                    setActiveTab(next ? 'effects' : null);
                    return next;
                  });
                }}
                title="Open Electric Guitar Pedalboard (Distortion, Reverb, Delay)"
                className={`glass-panel flex items-center gap-2 px-3 py-2 border shadow-xl text-[11px] font-bold tracking-wide transition-all duration-200 ${
                  showEffects
                    ? 'border-purple-400/75 bg-purple-600/35 text-white shadow-[0_0_16px_rgba(168,85,247,0.4)]'
                    : theme === 'light'
                      ? 'border-purple-500/35 bg-white/85 text-purple-900 hover:bg-purple-50'
                      : 'border-purple-400/35 bg-black/65 text-purple-200 hover:border-purple-400/65 hover:text-white'
                }`}
              >
                <span>Pedals</span>
                <span className="flex items-center gap-1" aria-hidden="true">
                  {['distortion', 'reverb', 'delay'].map((fxId) => {
                    const isOn = effects[fxId]?.enabled !== false;
                    return (
                      <span
                        key={fxId}
                        className={`w-1.5 h-1.5 rounded-full transition-all ${
                          isOn
                            ? 'bg-emerald-400 shadow-[0_0_6px_#4ADE80]'
                            : 'bg-zinc-600'
                        }`}
                      />
                    );
                  })}
                </span>
              </button>
            )}
            {/* Always-Visible Hands-Free Voice Command Mic Pill (1-tap toggle + live hearing & transcript) */}
            <button
              type="button"
              role="switch"
              aria-checked={voiceCommandsEnabled}
              onClick={() => {
                if (voiceCommandsEnabled && voiceCommands.error) {
                  voiceCommands.retry();
                } else {
                  handleToggleVoiceCommands();
                }
              }}
              aria-label={
                voiceCommandsEnabled
                  ? voiceCommands.error
                    ? `Voice command error: ${voiceCommands.error}. Click to retry.`
                    : 'Voice commands listening. Click to turn off.'
                  : 'Enable hands-free voice commands'
              }
              title={
                voiceCommandsEnabled
                  ? 'Hands-Free Voice Commands Active (Click to turn off, or press M)'
                  : 'Turn ON Hands-Free Voice Commands (Say "Next chord", "Strum", "Play G Major" — Key: M)'
              }
              className={`glass-panel flex items-center gap-2 px-3 py-1.5 border shadow-xl text-[11px] font-bold tracking-wide transition-all ${
                !voiceCommandsEnabled
                  ? theme === 'light'
                    ? 'border-slate-900/15 bg-white/85 text-slate-700 hover:text-slate-950'
                    : 'border-white/15 bg-black/65 text-zinc-300 hover:text-white'
                  : voiceCommands.error
                    ? 'border-rose-400 bg-rose-950/90 text-rose-200'
                    : voiceCommands.isHearing
                      ? 'border-[#00FF7F] bg-emerald-950/95 text-[#00FF7F] shadow-[0_0_16px_rgba(0,255,127,0.45)]'
                      : 'border-emerald-400 bg-black/85 text-emerald-300'
              }`}
            >
              {!voiceCommandsEnabled || voiceCommands.error ? (
                <MicOff
                  className={`w-3.5 h-3.5 shrink-0 ${
                    voiceCommandsEnabled && voiceCommands.error ? 'text-rose-400' : 'text-zinc-400'
                  }`}
                  aria-hidden="true"
                />
              ) : (
                <Mic
                  className={`w-3.5 h-3.5 text-emerald-400 shrink-0 ${
                    voiceCommands.isHearing ? 'scale-125 text-[#00FF7F]' : voiceCommands.isListening ? 'animate-pulse' : ''
                  } transition-transform`}
                  aria-hidden="true"
                />
              )}
              <span className="max-w-[220px] truncate">
                {!voiceCommandsEnabled
                  ? 'Voice Mic: Off'
                  : voiceCommands.error
                    ? 'Mic Error • Retry'
                    : voiceCommands.isAIThinking
                      ? 'AI Thinking...'
                      : voiceCommands.lastCommandLabel
                        ? `✓ ${voiceCommands.lastCommandLabel}`
                        : voiceCommands.mode === 'ai-auto'
                          ? voiceCommands.isAIRecording
                            ? '● Hearing you...'
                            : voiceCommands.lastTranscript
                              ? `AI: "${voiceCommands.lastTranscript}"`
                              : voiceCommands.isListening
                                ? 'AI Mic ON • Speak now'
                                : 'Starting AI Mic...'
                          : voiceCommands.mode === 'pulse'
                            ? voiceCommands.isHearing
                              ? 'PULSE DETECTED!'
                              : 'Offline Voice/Clap ON'
                            : voiceCommands.lastTranscript
                              ? `Heard: "${voiceCommands.lastTranscript}"`
                              : voiceCommands.isHearing
                                ? 'Hearing voice...'
                                : voiceCommands.isListening
                                  ? 'Speak: "Strum" / "Next"'
                                  : 'Starting Mic...'}
              </span>
              {voiceCommandsEnabled &&
                (voiceCommands.mode === 'ai-auto' || voiceCommands.mode === 'pulse') &&
                !voiceCommands.error && (
                  <span className="w-9 h-2 rounded-full bg-white/15 overflow-hidden shrink-0" aria-hidden="true">
                    <span
                      className={`block h-full transition-all duration-75 ${
                        voiceCommands.isAIRecording ? 'bg-rose-400' : 'bg-[#00FF7F]'
                      }`}
                      style={{ width: `${Math.max(10, Math.round(voiceCommands.micLevel * 100))}%` }}
                    />
                  </span>
                )}
            </button>

            {/* Multimodal Gemini AI Direct Voice Button (shown for Setup or manual Tap-to-Talk when Hands-Free AI Mic isn't already active) */}
            {!(voiceCommandsEnabled && voiceCommands.mode === 'ai-auto') && (
              <button
                type="button"
                onClick={() => {
                  if (!voiceCommands.aiStatus?.ready && !voiceCommands.isAIRecording) {
                    setShowSettings(true);
                    return;
                  }
                  voiceCommands.toggleAIRecording();
                }}
                aria-pressed={voiceCommands.isAIRecording}
                title={
                  voiceCommands.aiStatus?.ready
                    ? 'Tap to speak naturally in Tagalog, Taglish, or English to Gemini AI (tap again to send)'
                    : 'Set up Gemini 2.5 Flash Voice AI in Settings (understands natural Tagalog/Taglish audio directly!)'
                }
                className={`glass-panel flex items-center gap-1.5 px-3 py-1.5 border shadow-xl text-[11px] font-bold tracking-wide transition-all ${
                  voiceCommands.isAIRecording
                    ? 'border-rose-400 bg-rose-600/90 text-white shadow-[0_0_16px_rgba(244,63,94,0.6)] animate-pulse'
                    : voiceCommands.isAIThinking
                      ? 'border-amber-400 bg-amber-950/90 text-amber-200'
                      : voiceCommands.aiStatus?.ready
                        ? 'border-purple-400/75 bg-purple-950/80 text-purple-200 hover:text-white'
                        : theme === 'light'
                          ? 'border-slate-900/15 bg-white/85 text-slate-700 hover:text-slate-950'
                          : 'border-white/15 bg-black/65 text-zinc-300 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">
                  {voiceCommands.isAIRecording
                    ? '● Recording... Tap to Send'
                    : voiceCommands.isAIThinking
                      ? 'AI Thinking...'
                      : voiceCommands.aiStatus?.ready
                        ? 'Ask AI Voice'
                        : 'Setup AI Voice'}
                </span>
              </button>
            )}
          </div>
        )}

        {/* Actionable Voice Command / AI Diagnostic Banner */}
        {(voiceCommands.error || voiceCommands.aiMessage) && (
          <div
            role={voiceCommands.error ? 'alert' : 'status'}
            onPointerDown={(e) => e.stopPropagation()}
            className={`pointer-events-auto absolute top-[11rem] md:top-[6.75rem] left-1/2 -translate-x-1/2 z-40 flex flex-col sm:flex-row items-start sm:items-center gap-2.5 px-4 py-3 rounded-2xl border-2 text-white shadow-2xl max-w-[94vw] sm:max-w-xl text-xs font-semibold ${
              voiceCommands.error
                ? 'bg-rose-950/95 border-rose-400'
                : 'bg-black/95 border-purple-400'
            }`}
          >
            <div className="flex items-start gap-2 flex-1">
              {voiceCommands.error ? (
                <MicOff className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <Sparkles className="w-4 h-4 text-purple-300 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span className="leading-snug">{voiceCommands.error || voiceCommands.aiMessage}</span>
            </div>
            {voiceCommands.error && (
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {voiceCommands.canUsePulseFallback && (
                  <button
                    type="button"
                    onClick={() => voiceCommands.enablePulseFallback()}
                    className="px-3 py-1.5 rounded-lg bg-emerald-400 text-black font-extrabold hover:bg-emerald-300 shrink-0"
                  >
                    Offline Voice/Clap Mode
                  </button>
                )}
                {voiceCommands.isSupported && (
                  <button
                    type="button"
                    onClick={() => voiceCommands.retry()}
                    className="px-2.5 py-1.5 rounded-lg bg-white text-black font-bold hover:opacity-90 shrink-0"
                  >
                    Retry
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleVoiceCommandsChange(false)}
                  className="px-2 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold shrink-0"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        )}

        <div className="absolute top-2.5 right-2 sm:top-3 sm:right-4 z-40 flex items-start gap-1.5 sm:gap-2 pointer-events-auto">
          {!isInteractiveAssessmentView && (
            <>
              <button
                type="button"
                onClick={() => setShowGuide(true)}
                title="Open AR System Guide (Paano Gamitin ang AR)"
                aria-label="Open AR Guide"
                className="glass-panel flex items-center gap-1.5 px-2.5 sm:px-3 py-2 border border-white/15 hover:border-crimson/50 hover:bg-crimson/15 text-zinc-200 hover:text-white shadow-xl transition-all duration-200"
              >
                <HelpCircle className="w-4 h-4 text-crimson" />
                <span className="hidden sm:inline text-xs font-bold tracking-wide">AR Guide</span>
              </button>
              <button
                type="button"
                data-tour="assess-btn"
                onClick={openAssessmentSetup}
                title="Start Chord & Finger Placement Assessment"
                className="glass-panel flex items-center gap-1.5 px-3 py-2 border border-crimson/50 bg-crimson/20 hover:bg-crimson/35 text-white shadow-xl transition-all duration-200"
              >
                <Award className="w-4 h-4 text-crimson" />
                <span className="text-xs font-bold tracking-wide">Assess</span>
              </button>
            </>
          )}
          <div data-tour="studio-menu">
            <Toolbar activeTab={activeTab} onTabChange={handleTabChange} />
          </div>
          <div data-tour="quick-settings">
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
            lowVisionMode={lowVisionMode}
            onLowVisionToggle={handleToggleLowVision}
            voiceGuidance={voiceGuidance}
            onVoiceGuidanceToggle={handleToggleVoiceGuidance}
            voiceCommandsEnabled={voiceCommandsEnabled}
            voiceCommandsListening={voiceCommands.isListening}
            voiceCommandsSupported={voiceCommands.isSupported}
            onVoiceCommandsToggle={handleToggleVoiceCommands}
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
        </div>
      </header>

      {/* 3. Bottom Row: Responsive Contextual Instruction, Transport Controls, Feedback & Chord Diagram */}
      {!isInteractiveAssessmentView && (
        <footer className="absolute bottom-2 sm:bottom-3 inset-x-2 sm:inset-x-4 flex flex-col md:flex-row items-center md:items-end justify-end md:justify-between gap-2 z-30 pointer-events-none">
        {/* Bottom Left: Instruction Card (desktop lg+ to keep camera clear on phone/tablet; hidden in Low Vision Zen HUD) */}
        {!lowVisionMode && (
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
        )}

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
        <div
          id="main-transport-controls"
          tabIndex={-1}
          data-tour="transport-controls"
          className="pointer-events-auto max-w-full"
        >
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
            lowVisionMode={lowVisionMode}
          />
        </div>

        {/* Bottom Right (Tablet/Desktop md+): Real-time Feedback & SVG Chord Diagram */}
        <div data-tour="chord-diagram" className="hidden md:flex pointer-events-auto flex-col items-end gap-2">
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
      )}

      {/* 4. 6-Step Guided Learning & Chord Assessment Panel */}
      <AssessmentPanel
        stage={assessmentStage}
        onClose={handleExitAssessment}
        activities={LEARNING_ACTIVITIES}
        currentActivity={currentActivity}
        unlockedActivityOrder={unlockedActivityOrder}
        completedActivities={completedActivities}
        onSelectActivity={handleSelectActivity}
        onStartPractice={handleStartGuidedPractice}
        onStartAssessment={handleStartActivityAssessment}
        onBackToTutorial={() => setAssessmentStage('tutorial')}
        onOpenProgress={() => setAssessmentStage('progress')}
        onPreviewChord={async (chordId) => {
          if (!isAudioReady) await initAudio();
          const cObj = getChordById(chordId);
          if (cObj) playAssessmentTrueChord(cObj, 'down', 0.85);
        }}
        chords={chords}
        activeChordId={activeChordId}
        onSelectChord={handleSelectChord}
        targetChord={getChordById(currentActivity.chordId) || activeChord}
        liveEval={assessmentLiveEval}
        wrongNotice={assessmentWrongNotice}
        practiceDurationSec={practiceDurationSec}
        practiceStrumCount={practiceStrumCount}
        strumLogs={assessmentStrumLogs}
        beatPulse={assessmentBeatPulse}
        metronomeOn={assessmentMetronomeOn}
        onToggleMetronome={() => setAssessmentMetronomeOn((m) => !m)}
        onStrumDown={() => handleDirectStrum('down', 0.88)}
        onStrumUp={() => handleDirectStrum('up', 0.85)}
        onRestartPattern={handleRestartAssessmentPattern}
        onResetFingers={() => {
          setAssessmentWrongNotice(null);
          setAssessmentResetNonce((n) => n + 1);
        }}
        isCameraOn={isCameraOn}
        onEnableCamera={() => startStream(activeCameraId)}
        latestReport={latestActivityReport}
        attemptsHistory={activityAttempts}
        onNextUnlockedActivity={() => {
          const nextAct = LEARNING_ACTIVITIES.find((a) => a.order === currentActivity.order + 1);
          if (nextAct && nextAct.order <= unlockedActivityOrder) {
            handleSelectActivity(nextAct.id);
          } else {
            setAssessmentStage('progress');
          }
        }}
        colorBlindMode={colorBlindMode}
        theme={theme}
      />

      {/* 5. Modals & Drawers */}
      <SettingsPanel
        isOpen={showSettings}
        onClose={() => {
          setShowSettings(false);
          setActiveTab(null);
        }}
        settings={{
          instrument: instrumentId,
          volume,
          strumSensitivity: sensitivity,
          colorBlindMode,
          theme,
          lowVisionMode,
          lowVisionDimmer,
          voiceGuidance,
          audioCues,
          hapticFeedback,
          voiceRate,
          voiceCommandsEnabled,
        }}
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
          if (newSettings.lowVisionMode !== undefined) {
            handleLowVisionChange(newSettings.lowVisionMode);
          }
          if (newSettings.lowVisionDimmer !== undefined) {
            handleLowVisionDimmerChange(newSettings.lowVisionDimmer);
          }
          if (newSettings.voiceGuidance !== undefined) {
            handleVoiceGuidanceChange(newSettings.voiceGuidance);
          }
          if (newSettings.audioCues !== undefined) {
            handleAudioCuesChange(newSettings.audioCues);
          }
          if (newSettings.hapticFeedback !== undefined) {
            handleHapticFeedbackChange(newSettings.hapticFeedback);
          }
          if (newSettings.voiceRate !== undefined) {
            handleVoiceRateChange(newSettings.voiceRate);
          }
          if (newSettings.voiceCommandsEnabled !== undefined) {
            handleVoiceCommandsChange(newSettings.voiceCommandsEnabled);
          }
          if (
            !newSettings.theme &&
            !newSettings.colorBlindMode &&
            newSettings.lowVisionMode === undefined &&
            newSettings.lowVisionDimmer === undefined &&
            newSettings.voiceGuidance === undefined &&
            newSettings.audioCues === undefined &&
            newSettings.hapticFeedback === undefined &&
            newSettings.voiceRate === undefined &&
            newSettings.voiceCommandsEnabled === undefined
          ) {
            dataLayer.saveSettings(newSettings);
          }
        }}
        onTestAccessibilityAudio={async () => {
          await initAudio();
          await accessibilityAudio.runSelfTest();
        }}
        voiceCommandsState={voiceCommands}
        availableCameras={availableCameras}
        currentCameraId={activeCameraId}
        onCameraChange={switchCamera}
      />

      <TelemetryPanel
        isOpen={showTelemetry}
        onClose={() => setShowTelemetry(false)}
        stats={telemetryStats}
      />

      {instrumentId === 'electric' ? (
        <ElectricPedalboard
          isOpen={showEffects}
          onClose={() => {
            setShowEffects(false);
            setActiveTab(null);
          }}
          effects={effects}
          onEffectChange={handleElectricEffectChange}
          onEffectToggle={handleElectricEffectToggle}
          onApplyPreset={handleApplyElectricPreset}
          theme={theme}
        />
      ) : (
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
      )}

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
