import { useState, useCallback, useEffect } from 'react';
import dataLayer from '../services/dataLayer';

const STORAGE_KEY = 'armonize_mobile_dashboard_v2';

function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getMondayIndex() {
  const day = new Date().getDay(); // 0 = Sun ... 6 = Sat
  return (day + 6) % 7; // 0 = Mon ... 6 = Sun
}

function deriveInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function createDefaultState() {
  return {
    profile: {
      fullName: 'Guitarist',
      firstName: 'Guitarist',
      initials: 'AR',
      subtitle: 'ARmonize Studio • Player',
    },
    preferences: {
      virtualGuitarOverlay: true,
      mirrorArCamera: true,
      tuningId: 'standard',
      streakReminders: true,
      lessonAlerts: true,
    },
    streak: {
      days: 0,
      lastGoalDate: null,
      lastStrumDate: null,
      todayStrums: 0,
      weekActiveDays: [false, false, false, false, false, false, false],
    },
    activities: {
      strummingIds: [], // max 5
      chordIds: [], // max 4
      songIds: [], // max 3
    },
    sessions: {
      count: 0,
      practiceSeconds: 0,
      lastSessionDate: null,
    },
  };
}

function loadState() {
  const fallback = createDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const today = getTodayKey();
    const isSameDay = parsed?.streak?.lastStrumDate === today;

    return {
      profile: {
        ...fallback.profile,
        ...(parsed?.profile || {}),
      },
      preferences: {
        ...fallback.preferences,
        ...(parsed?.preferences || {}),
      },
      streak: {
        days: Number(parsed?.streak?.days) || 0,
        lastGoalDate: parsed?.streak?.lastGoalDate || null,
        lastStrumDate: parsed?.streak?.lastStrumDate || null,
        todayStrums: isSameDay ? Number(parsed?.streak?.todayStrums) || 0 : 0,
        weekActiveDays:
          Array.isArray(parsed?.streak?.weekActiveDays) &&
          parsed.streak.weekActiveDays.length === 7
            ? parsed.streak.weekActiveDays
            : fallback.streak.weekActiveDays,
      },
      activities: {
        strummingIds: Array.isArray(parsed?.activities?.strummingIds)
          ? parsed.activities.strummingIds
          : [],
        chordIds: Array.isArray(parsed?.activities?.chordIds)
          ? parsed.activities.chordIds
          : [],
        songIds: Array.isArray(parsed?.activities?.songIds)
          ? parsed.activities.songIds
          : [],
      },
      sessions: {
        count: Number(parsed?.sessions?.count) || 0,
        practiceSeconds: Number(parsed?.sessions?.practiceSeconds) || 0,
        lastSessionDate: parsed?.sessions?.lastSessionDate || null,
      },
    };
  } catch {
    return fallback;
  }
}

export function useMobileDashboardData() {
  const [state, setState] = useState(loadState);

  const persist = useCallback((updater) => {
    setState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore storage quota errors */
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const today = getTodayKey();
    if (state.streak.lastStrumDate && state.streak.lastStrumDate !== today) {
      persist((prev) => ({
        ...prev,
        streak: {
          ...prev.streak,
          todayStrums: 0,
        },
      }));
    }
  }, [state.streak.lastStrumDate, persist]);

  const recordChordStrum = useCallback(
    (chordId = null, drillId = null) => {
      const today = getTodayKey();
      const monIdx = getMondayIndex();

      try {
        const progress = dataLayer.getProgress();
        dataLayer.saveProgress({
          ...progress,
          totalStrums: (progress.totalStrums || 0) + 1,
        });
      } catch {
        /* ignore */
      }

      persist((prev) => {
        const isSameDay = prev.streak.lastStrumDate === today;
        const nextTodayStrums = (isSameDay ? prev.streak.todayStrums : 0) + 1;
        const goalJustReached =
          nextTodayStrums >= 3 && prev.streak.lastGoalDate !== today;

        const nextWeek = [...prev.streak.weekActiveDays];
        if (nextTodayStrums >= 3) {
          nextWeek[monIdx] = true;
        }

        const nextChords =
          chordId && chordId !== 'MUTED' && !prev.activities.chordIds.includes(chordId)
            ? [...prev.activities.chordIds, chordId]
            : prev.activities.chordIds;

        const nextStrumming =
          drillId && !prev.activities.strummingIds.includes(drillId)
            ? [...prev.activities.strummingIds, drillId]
            : prev.activities.strummingIds;

        const isNewSessionToday = prev.sessions.lastSessionDate !== today;

        return {
          ...prev,
          streak: {
            days: goalJustReached ? prev.streak.days + 1 : prev.streak.days,
            lastGoalDate: goalJustReached ? today : prev.streak.lastGoalDate,
            lastStrumDate: today,
            todayStrums: nextTodayStrums,
            weekActiveDays: nextWeek,
          },
          activities: {
            ...prev.activities,
            chordIds: nextChords,
            strummingIds: nextStrumming,
          },
          sessions: {
            count: isNewSessionToday
              ? prev.sessions.count + 1
              : Math.max(1, prev.sessions.count),
            practiceSeconds: prev.sessions.practiceSeconds + 15,
            lastSessionDate: today,
          },
        };
      });
    },
    [persist]
  );

  const recordDrillComplete = useCallback(
    (drillId) => {
      if (!drillId) return;
      persist((prev) => {
        if (prev.activities.strummingIds.includes(drillId)) return prev;
        return {
          ...prev,
          activities: {
            ...prev.activities,
            strummingIds: [...prev.activities.strummingIds, drillId],
          },
        };
      });
    },
    [persist]
  );

  const recordSongComplete = useCallback(
    (songId) => {
      if (!songId) return;
      const today = getTodayKey();
      persist((prev) => {
        const nextSongs = prev.activities.songIds.includes(songId)
          ? prev.activities.songIds
          : [...prev.activities.songIds, songId];
        return {
          ...prev,
          activities: {
            ...prev.activities,
            songIds: nextSongs,
          },
          sessions: {
            count: Math.max(1, prev.sessions.count),
            practiceSeconds: prev.sessions.practiceSeconds + 30,
            lastSessionDate: today,
          },
        };
      });
    },
    [persist]
  );

  const markSimulatorLaunched = useCallback(() => {
    const today = getTodayKey();
    persist((prev) => {
      const isNewSessionToday = prev.sessions.lastSessionDate !== today;
      return {
        ...prev,
        sessions: {
          ...prev.sessions,
          count: isNewSessionToday
            ? prev.sessions.count + 1
            : Math.max(1, prev.sessions.count),
          lastSessionDate: today,
        },
      };
    });
  }, [persist]);

  const updateProfile = useCallback(
    ({ fullName, subtitle }) => {
      const cleanFull = String(fullName || '').trim() || 'Guitarist';
      const firstName = cleanFull.split(/\s+/)[0] || cleanFull;
      const initials = deriveInitials(cleanFull);
      persist((prev) => ({
        ...prev,
        profile: {
          fullName: cleanFull,
          firstName,
          initials,
          subtitle: String(subtitle || '').trim() || prev.profile.subtitle,
        },
      }));
    },
    [persist]
  );

  const updatePreference = useCallback(
    (key, value) => {
      persist((prev) => ({
        ...prev,
        preferences: {
          ...prev.preferences,
          [key]: value,
        },
      }));
    },
    [persist]
  );

  const resetProgress = useCallback(() => {
    persist((prev) => ({
      ...createDefaultState(),
      profile: prev.profile,
      preferences: prev.preferences,
    }));
  }, [persist]);

  const strummingDone = Math.min(5, state.activities.strummingIds.length);
  const chordsDone = Math.min(4, state.activities.chordIds.length);
  const songsDone = Math.min(3, state.activities.songIds.length);
  const totalDone = strummingDone + chordsDone + songsDone;
  const totalTarget = 12;
  const progressPercent = Math.round((totalDone / totalTarget) * 100);
  const practiceMinutes = Math.floor(state.sessions.practiceSeconds / 60);

  return {
    ...state,
    todayIndex: getMondayIndex(),
    strummingDone,
    chordsDone,
    songsDone,
    totalDone,
    totalTarget,
    progressPercent,
    practiceMinutes,
    recordChordStrum,
    recordDrillComplete,
    recordSongComplete,
    markSimulatorLaunched,
    updateProfile,
    updatePreference,
    resetProgress,
  };
}

export default useMobileDashboardData;
