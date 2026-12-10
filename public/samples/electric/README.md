# Real Electric Guitar Samples

This directory contains 12 real recorded electric guitar multi-samples (`.mp3`) spanning `C#2` through `A4` in minor-third intervals, covering every note across all chords in `src/data/chords.js` (`G, C, D, Em, Am, E, A, Dm, A7, D7, E7, G7, E5, A5, F, Bm`) plus Drop D (`D2`), Half-Step Down (`Eb2`), and Open G tunings.

- **Source**: [tonejs-instruments (`guitar-electric`)](https://github.com/nbrosowsky/tonejs-instruments)
- **Manifest**: Registered in `public/samples/manifest.json` and dynamically scanned during dev by `vite.config.js`.
- **Playback**: Automatically loaded by `Tone.Sampler` inside `src/services/audioEngine.js` and routed through the live Electric Guitar amp/effects chain (`Distortion -> FeedbackDelay -> Reverb`) with `MonoSynth` fallback.
