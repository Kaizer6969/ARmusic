# Real Acoustic Guitar Samples

This directory contains 23 real recorded acoustic guitar multi-samples (`.mp3`) covering every note across all chords in `src/data/chords.js` (`G, C, D, Em, Am, E, A, Dm, A7, D7, E7, G7, E5, A5, F, Bm`) plus Drop D (`D2`) and Half-Step Down (`D#2` / `Eb2`) tunings.

- **Source**: [tonejs-instruments (`guitar-acoustic`)](https://github.com/nbrosowsky/tonejs-instruments)
- **Manifest**: Registered in `public/samples/manifest.json` and dynamically scanned during dev by `vite.config.js`.
- **Playback**: Automatically loaded by `Tone.Sampler` inside `src/services/audioEngine.js` with velocity-staggered string strumming and warm `PluckSynth` fallback.
