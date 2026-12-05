import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import {
  BackgroundTrackId,
  SoundManager,
  SoundPreferences,
  loadSoundPreferences,
} from '../audio/soundManager';

interface SoundContextValue {
  prefs: SoundPreferences;
  isMusicPlaying: boolean;
  setMasterEnabled: (enabled: boolean) => void;
  setMusicEnabled: (enabled: boolean) => void;
  setMusicVolume: (volume: number) => void;
  setTrackId: (trackId: BackgroundTrackId) => void;
  setSfxEnabled: (enabled: boolean) => void;
  setSfxVolume: (volume: number) => void;
  playTabNavigation: (tabId: string) => void;
  playEdaTableTransition: () => void;
  playSuccessChime: () => void;
  startProcessingPulse: () => void;
  stopProcessingPulse: () => void;
}

const SoundContext = createContext<SoundContextValue | null>(null);

export const SoundProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [prefs, setPrefs] = useState<SoundPreferences>(() => loadSoundPreferences());
  const [isMusicPlaying, setIsMusicPlaying] = useState<boolean>(false);
  const prefsRef = useRef<SoundPreferences>(prefs);
  const managerRef = useRef<SoundManager | null>(null);

  prefsRef.current = prefs;

  const getManager = useCallback((): SoundManager => {
    if (!managerRef.current) {
      managerRef.current = new SoundManager(prefsRef.current, (playing) => {
        setIsMusicPlaying(playing);
      });
    }
    return managerRef.current;
  }, []);

  useEffect(() => {
    const manager = getManager();
    return () => {
      manager.dispose();
      managerRef.current = null;
      setIsMusicPlaying(false);
    };
  }, [getManager]);

  const updatePrefs = useCallback(
    (updater: (prev: SoundPreferences) => SoundPreferences, isUserGesture = true) => {
      setPrefs((prev) => {
        const next = updater(prev);
        prefsRef.current = next;
        getManager().updatePreferences(next, isUserGesture);
        return next;
      });
    },
    [getManager]
  );

  const setMasterEnabled = useCallback(
    (enabled: boolean) => updatePrefs((p) => ({ ...p, masterEnabled: enabled }), true),
    [updatePrefs]
  );

  const setMusicEnabled = useCallback(
    (enabled: boolean) => updatePrefs((p) => ({ ...p, musicEnabled: enabled }), true),
    [updatePrefs]
  );

  const setMusicVolume = useCallback(
    (volume: number) => updatePrefs((p) => ({ ...p, musicVolume: volume }), true),
    [updatePrefs]
  );

  const setTrackId = useCallback(
    (trackId: BackgroundTrackId) => updatePrefs((p) => ({ ...p, trackId }), true),
    [updatePrefs]
  );

  const setSfxEnabled = useCallback(
    (enabled: boolean) => updatePrefs((p) => ({ ...p, sfxEnabled: enabled }), true),
    [updatePrefs]
  );

  const setSfxVolume = useCallback(
    (volume: number) => updatePrefs((p) => ({ ...p, sfxVolume: volume }), true),
    [updatePrefs]
  );

  const playTabNavigation = useCallback(
    (tabId: string) => {
      getManager().playTabNavigation(tabId);
    },
    [getManager]
  );

  const playEdaTableTransition = useCallback(() => {
    getManager().playEdaTableTransition();
  }, [getManager]);

  const playSuccessChime = useCallback(() => {
    getManager().playSuccessChime();
  }, [getManager]);

  const startProcessingPulse = useCallback(() => {
    getManager().startProcessingPulse();
  }, [getManager]);

  const stopProcessingPulse = useCallback(() => {
    getManager().stopProcessingPulse(false);
  }, [getManager]);

  return (
    <SoundContext.Provider
      value={{
        prefs,
        isMusicPlaying,
        setMasterEnabled,
        setMusicEnabled,
        setMusicVolume,
        setTrackId,
        setSfxEnabled,
        setSfxVolume,
        playTabNavigation,
        playEdaTableTransition,
        playSuccessChime,
        startProcessingPulse,
        stopProcessingPulse,
      }}
    >
      {children}
    </SoundContext.Provider>
  );
};

export function useSound(): SoundContextValue {
  const ctx = useContext(SoundContext);
  if (!ctx) {
    throw new Error('useSound must be used within a SoundProvider');
  }
  return ctx;
}
