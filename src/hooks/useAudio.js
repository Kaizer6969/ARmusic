import { useState, useCallback, useEffect, useRef } from 'react';
import audioEngine, { AudioEngine } from '../services/audioEngine';

export function useAudio(initialInstrument = 'acoustic') {
  const [isReady, setIsReady] = useState(false);
  const [currentInstrument, setCurrentInstrumentState] = useState(initialInstrument);
  const [volume, setVolumeState] = useState(0.85);
  const [tuning, setTuningState] = useState(['E2', 'A2', 'D3', 'G3', 'B3', 'E4']);
  const [effects, setEffectsState] = useState({});
  const desiredInstrumentRef = useRef(initialInstrument);

  useEffect(() => {
    desiredInstrumentRef.current = currentInstrument;
  }, [currentInstrument]);

  const initAudio = useCallback(async (instrumentOverride = null) => {
    try {
      const wasReady = audioEngine.isReady;
      const targetInstrument = instrumentOverride || desiredInstrumentRef.current || 'acoustic';
      // Always call audioEngine.init() inside the user click gesture so Tone.start()
      // resumes the AudioContext and verifies Tone.context.state === 'running'
      await audioEngine.init();
      if (!wasReady) {
        audioEngine.loadInstrument(targetInstrument);
        audioEngine.setMasterVolume(volume);
        setCurrentInstrumentState(targetInstrument);
        desiredInstrumentRef.current = targetInstrument;
        setTuningState(audioEngine.getTuning());
        setEffectsState(audioEngine.getEffects());
      }
      setIsReady(audioEngine.isReady && audioEngine.getContextState() === 'running');
      return audioEngine.getContextState() === 'running';
    } catch (err) {
      console.error('AudioEngine initialization error:', err);
      return false;
    }
  }, [volume]);

  const setInstrument = useCallback(async (instrumentId) => {
    desiredInstrumentRef.current = instrumentId;
    setCurrentInstrumentState(instrumentId);
    if (!audioEngine.isReady) {
      await initAudio(instrumentId);
    }
    try {
      if (audioEngine.getCurrentInstrument() !== instrumentId) {
        audioEngine.loadInstrument(instrumentId);
      }
      setCurrentInstrumentState(instrumentId);
      setTuningState(audioEngine.getTuning());
      setEffectsState(audioEngine.getEffects());
    } catch (err) {
      console.error(`Failed to load instrument ${instrumentId}:`, err);
    }
  }, [initAudio]);

  const setVolume = useCallback((val) => {
    setVolumeState(val);
    if (audioEngine.isReady) {
      audioEngine.setMasterVolume(val);
    }
  }, []);

  const playString = useCallback((stringIndex, note, velocity = 0.8) => {
    if (audioEngine.isReady) {
      audioEngine.playString(stringIndex, note, velocity);
    }
  }, []);

  const playStrum = useCallback((notes, direction = 'down', velocity = 0.8, strumDelay = null) => {
    if (audioEngine.isReady) {
      audioEngine.playStrum(notes, direction, velocity, strumDelay);
    }
  }, []);

  const playMutedStrum = useCallback((direction = 'down', velocity = 0.75) => {
    if (audioEngine.isReady) {
      audioEngine.playMutedStrum(direction, velocity);
    }
  }, []);

  const playWrongChordStrum = useCallback((wrongNotes = null, direction = 'down', velocity = 0.8) => {
    if (audioEngine.isReady) {
      audioEngine.playWrongChordStrum(wrongNotes, direction, velocity);
    }
  }, []);

  const muteAll = useCallback(() => {
    if (audioEngine.isReady) {
      audioEngine.muteAll();
    }
  }, []);

  const setEffect = useCallback((name, params) => {
    if (audioEngine.isReady) {
      audioEngine.setEffect(name, params);
      setEffectsState(audioEngine.getEffects());
    }
  }, []);

  const toggleEffect = useCallback((name, enabled) => {
    if (audioEngine.isReady) {
      audioEngine.toggleEffect(name, enabled);
      setEffectsState(audioEngine.getEffects());
    }
  }, []);

  const setTuning = useCallback((newTuning) => {
    setTuningState([...newTuning]);
    audioEngine.setTuning(newTuning);
  }, []);

  const loadTuningPreset = useCallback((presetName) => {
    audioEngine.loadTuningPreset(presetName);
    setTuningState(audioEngine.getTuning());
  }, []);

  const transposeChordNote = useCallback((stringIndex, note) => {
    return audioEngine.transposeChordNote(stringIndex, note);
  }, []);

  const transposeChordNotes = useCallback((chordStrings) => {
    return audioEngine.transposeChordNotes(chordStrings);
  }, []);

  const playMetronomeClick = useCallback((isAccent = false) => {
    if (audioEngine.isReady) {
      audioEngine.playMetronomeClick(isAccent);
    }
  }, []);

  useEffect(() => {
    return () => {
      // Keep audioEngine singleton alive across renders
    };
  }, []);

  return {
    isReady,
    initAudio,
    currentInstrument,
    setInstrument,
    volume,
    setVolume,
    playString,
    playStrum,
    playMutedStrum,
    playWrongChordStrum,
    muteAll,
    setEffect,
    toggleEffect,
    effects,
    tuning,
    setTuning,
    loadTuningPreset,
    transposeChordNote,
    transposeChordNotes,
    playMetronomeClick,
  };
}

export default useAudio;
