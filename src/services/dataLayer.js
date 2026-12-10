/**
 * ARmonize – Data Abstraction Layer
 *
 * Provides a storage-agnostic API for persisting user data (progress,
 * settings, calibration).  The current implementation uses `localStorage`;
 * to swap in a remote backend (Firebase, Supabase, IndexedDB, etc.),
 * **only the internal read/write helpers need to change** — the public
 * method signatures remain identical so the rest of the app is unaffected.
 *
 * @example
 *   import dataLayer from './dataLayer';
 *   const settings = dataLayer.getSettings();
 *   dataLayer.saveSettings({ ...settings, volume: 0.8 });
 */

// ─────────────────────── Default Shapes ───────────────────────

const DEFAULT_PROGRESS = {
  completedLessons: [],
  currentLesson: null,
  totalStrums: 0,
  accuracy: 0,
  achievements: [],
  assessments: [],
  activityAttempts: [],
  completedActivities: [],
  unlockedActivityOrder: 1,
};

const DEFAULT_SETTINGS = {
  instrument: 'acoustic',
  volume: 0.75,
  effects: true,
  strumSensitivity: 0.5,
  theme: 'dark',
  cameraId: null,
  colorBlindMode: 'standard',
  lowVisionMode: false,
  lowVisionDimmer: 0.82,
  voiceGuidance: false,
  audioCues: false,
  hapticFeedback: true,
  voiceRate: 1.05,
  voiceCommandsEnabled: false,
  skillLevel: null, // null | 'new' | 'beginner' | 'experienced'
  completedChordBasics: false,
  electricPedals: null,
};

const DEFAULT_CALIBRATION = {
  strumZone: null,
  handedness: 'right',
  cameraResolution: null,
  lastCalibrated: null,
};

// ─────────────────────── DataLayer Class ──────────────────────

/**
 * Storage-agnostic data layer.
 *
 * **Migration note:** To switch from localStorage to a remote backend:
 *   1. Replace the bodies of `get()`, `set()`, and `delete()` with
 *      the new read / write / delete calls (they may become async).
 *   2. Update `exportData()` / `importData()` accordingly.
 *   3. No other file in the project needs to change.
 *
 * @class
 */
class DataLayer {
  /**
   * Create a DataLayer instance.
   * @param {string} [namespace='armonize_'] - Key prefix used in the
   *   underlying storage engine to avoid collisions.
   */
  constructor(namespace = 'armonize_') {
    /** @private */
    this._ns = namespace;
  }

  // ───────────── Low-level storage primitives ─────────────

  /**
   * Read a value from storage.
   * @param {string} key
   * @returns {*} Parsed value, or `null` if not found.
   */
  get(key) {
    try {
      const raw = localStorage.getItem(this._ns + key);
      return raw === null ? null : JSON.parse(raw);
    } catch {
      return null;
    }
  }

  /**
   * Write a value to storage (JSON-serialized).
   * @param {string} key
   * @param {*} value
   */
  set(key, value) {
    localStorage.setItem(this._ns + key, JSON.stringify(value));
  }

  /**
   * Remove a key from storage.
   * @param {string} key
   */
  delete(key) {
    localStorage.removeItem(this._ns + key);
  }

  // ───────────── Progress ─────────────

  /**
   * Retrieve the user's learning progress.
   * @returns {{ completedLessons: string[], currentLesson: string|null,
   *             totalStrums: number, accuracy: number, achievements: string[] }}
   */
  getProgress() {
    return this.get('progress') ?? { ...DEFAULT_PROGRESS };
  }

  /**
   * Persist updated progress.
   * @param {object} progress
   */
  saveProgress(progress) {
    this.set('progress', progress);
  }

  /**
   * Append a completed chord assessment report (keeps the 20 most recent).
   * @param {object} report
   */
  saveAssessmentResult(report) {
    const progress = this.getProgress();
    const existing = Array.isArray(progress.assessments) ? progress.assessments : [];
    const next = [report, ...existing].slice(0, 20);
    this.saveProgress({ ...progress, assessments: next });
    return next;
  }

  /**
   * Step 6: Progress Monitoring — record an activity attempt (attempts, errors,
   * completion status, practice duration, date & time) and unlock next activity on pass.
   * @param {object} attemptReport
   */
  saveActivityAttempt(attemptReport) {
    const progress = this.getProgress();
    const existingAttempts = Array.isArray(progress.activityAttempts)
      ? progress.activityAttempts
      : [];
    const attemptNumber =
      existingAttempts.filter((a) => a.activityId === attemptReport.activityId).length + 1;
    const enriched = {
      ...attemptReport,
      attemptNumber,
    };

    const nextAttempts = [enriched, ...existingAttempts].slice(0, 50);
    const completedSet = new Set(
      Array.isArray(progress.completedActivities) ? progress.completedActivities : []
    );
    let unlockedOrder = Number(progress.unlockedActivityOrder) || 1;

    if (attemptReport.passed) {
      completedSet.add(attemptReport.activityId);
      unlockedOrder = Math.max(unlockedOrder, (attemptReport.activityOrder || 1) + 1);
    }

    const nextProgress = {
      ...progress,
      activityAttempts: nextAttempts,
      completedActivities: Array.from(completedSet),
      unlockedActivityOrder: unlockedOrder,
    };
    this.saveProgress(nextProgress);
    return {
      activityAttempts: nextAttempts,
      completedActivities: nextProgress.completedActivities,
      unlockedActivityOrder: unlockedOrder,
      latestAttempt: enriched,
    };
  }

  // ───────────── Settings ─────────────

  /**
   * Retrieve app settings.
   * @returns {{ instrument: string, volume: number, effects: boolean,
   *             strumSensitivity: number, theme: string, cameraId: string|null }}
   */
  getSettings() {
    return this.get('settings') ?? { ...DEFAULT_SETTINGS };
  }

  /**
   * Persist updated settings. Merges with defaults so partial updates
   * never lose keys.
   * @param {object} settings
   */
  saveSettings(settings) {
    const current = this.get('settings') || {};
    this.set('settings', { ...DEFAULT_SETTINGS, ...current, ...settings });
  }

  // ───────────── Calibration ─────────────

  /**
   * Retrieve strum-zone calibration data.
   * @returns {{ strumZone: object|null, handedness: string,
   *             cameraResolution: object|null, lastCalibrated: string|null }}
   */
  getCalibration() {
    return this.get('calibration') ?? { ...DEFAULT_CALIBRATION };
  }

  /**
   * Persist calibration data.
   * @param {object} data
   */
  saveCalibration(data) {
    this.set('calibration', { ...DEFAULT_CALIBRATION, ...data, lastCalibrated: new Date().toISOString() });
  }

  // ───────────── Import / Export ─────────────

  /**
   * Export **all** namespaced data as a plain JSON string (for backup or
   * migration).
   * @returns {string} JSON string.
   */
  exportData() {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) {
      const fullKey = localStorage.key(i);
      if (fullKey.startsWith(this._ns)) {
        const shortKey = fullKey.slice(this._ns.length);
        data[shortKey] = this.get(shortKey);
      }
    }
    return JSON.stringify(data, null, 2);
  }

  /**
   * Import data from a JSON string previously produced by `exportData()`.
   * Existing keys are overwritten; keys not present in the import are
   * left untouched.
   * @param {string} json
   * @throws {Error} If the JSON is invalid.
   */
  importData(json) {
    const data = JSON.parse(json);
    if (typeof data !== 'object' || data === null) {
      throw new Error('importData expects a JSON object string.');
    }
    for (const [key, value] of Object.entries(data)) {
      this.set(key, value);
    }
  }

  // ───────────── Housekeeping ─────────────

  /**
   * Remove **all** data under the current namespace. Use with caution.
   */
  clear() {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const fullKey = localStorage.key(i);
      if (fullKey.startsWith(this._ns)) {
        keysToRemove.push(fullKey);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  }
}

/**
 * Singleton instance used throughout the app.
 * Import this default export — avoid creating additional instances unless
 * you need an isolated namespace (e.g. for tests).
 */
const dataLayer = new DataLayer();
export default dataLayer;

export { DataLayer };
