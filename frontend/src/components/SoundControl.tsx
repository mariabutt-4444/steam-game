import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Music,
  Zap,
  Disc3,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { BACKGROUND_TRACKS, BackgroundTrackId } from '../audio/soundManager';
import { useSound } from '../context/SoundContext';

export const SoundControl: React.FC = () => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const {
    prefs,
    isMusicPlaying,
    setMasterEnabled,
    setMusicEnabled,
    setMusicVolume,
    setTrackId,
    setSfxEnabled,
    setSfxVolume,
  } = useSound();

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const musicPct = Math.round(prefs.musicVolume * 100);
  const sfxPct = Math.round(prefs.sfxVolume * 100);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`em-sound-trigger ${prefs.masterEnabled ? 'em-sound-trigger-active' : ''}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Audio and sound settings"
        title="Sound & Music Settings"
      >
        {prefs.masterEnabled ? (
          <Volume2 className="w-4 h-4 text-[#34D399]" />
        ) : (
          <VolumeX className="w-4 h-4 text-[#76958A]" />
        )}
        <span className="hidden sm:inline">
          {prefs.masterEnabled ? 'Audio On' : 'Audio Off'}
        </span>
        {prefs.masterEnabled && isMusicPlaying && (
          <span className="em-eq-bars" aria-hidden="true">
            <span className="em-eq-bar" />
            <span className="em-eq-bar" />
            <span className="em-eq-bar" />
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Audio Settings"
          className="em-sound-popover space-y-4"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[#294B42]">
            <div className="flex items-center gap-2">
              <div className="em-icon-well em-icon-well-primary">
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-[#ECFDF5] tracking-tight">
                  Emerald Tech Audio
                </h3>
                <p className="text-[10px] text-[#76958A] font-medium">
                  Neon Arcade × Emerald Tech
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg text-[#76958A] hover:text-[#ECFDF5] hover:bg-[#1B3933] transition-colors"
              aria-label="Close sound settings"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 1. Master Sound ON/OFF */}
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#102320] border border-[#294B42]">
            <div className="flex items-center gap-2.5">
              {prefs.masterEnabled ? (
                <Volume2 className="w-4 h-4 text-[#34D399]" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#76958A]" />
              )}
              <div>
                <span className="text-xs font-bold text-[#ECFDF5] block">
                  Master Sound
                </span>
                <span className="text-[10px] text-[#76958A]">
                  {prefs.masterEnabled ? 'All audio active' : 'Muted across platform'}
                </span>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.masterEnabled}
              aria-label="Toggle master sound"
              onClick={() => setMasterEnabled(!prefs.masterEnabled)}
              className={`em-switch ${prefs.masterEnabled ? 'em-switch-on' : ''}`}
            >
              <span className="em-switch-thumb" />
            </button>
          </div>

          {/* 2 & 3 & 4. Background Music Controls */}
          <div className="space-y-3 p-3 rounded-xl bg-[#1B3933]/55 border border-[#294B42]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Music className="w-3.5 h-3.5 text-[#2DD4BF]" />
                <span className="text-xs font-semibold text-[#ECFDF5]">
                  Background Music
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefs.musicEnabled}
                aria-label="Toggle background music"
                onClick={() => setMusicEnabled(!prefs.musicEnabled)}
                className={`em-switch ${prefs.musicEnabled ? 'em-switch-on' : ''}`}
              >
                <span className="em-switch-thumb" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="bg-volume-slider" className="text-[#A7C4B8] font-medium">
                  Music Volume
                </label>
                <span className="font-mono font-semibold text-[#34D399] tabular-nums">
                  {musicPct}%
                </span>
              </div>
              <input
                id="bg-volume-slider"
                type="range"
                min={0}
                max={100}
                step={1}
                value={musicPct}
                disabled={!prefs.masterEnabled || !prefs.musicEnabled}
                onChange={(e) => setMusicVolume(Number(e.target.value) / 100)}
                className="em-range"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="bg-track-select"
                className="flex items-center gap-1.5 text-[11px] text-[#A7C4B8] font-medium"
              >
                <Disc3 className="w-3 h-3 text-[#A3E635]" />
                Background Track
              </label>
              <select
                id="bg-track-select"
                value={prefs.trackId}
                onChange={(e) => setTrackId(e.target.value as BackgroundTrackId)}
                className="em-select"
              >
                {BACKGROUND_TRACKS.map((track) => (
                  <option key={track.id} value={track.id}>
                    {track.label} — {track.subtitle}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 5 & 6. Interface Sound Effects */}
          <div className="space-y-3 p-3 rounded-xl bg-[#1B3933]/55 border border-[#294B42]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="w-3.5 h-3.5 text-[#A3E635]" />
                <span className="text-xs font-semibold text-[#ECFDF5]">
                  Interface Sound Effects
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefs.sfxEnabled}
                aria-label="Toggle interface sound effects"
                onClick={() => setSfxEnabled(!prefs.sfxEnabled)}
                className={`em-switch ${prefs.sfxEnabled ? 'em-switch-on' : ''}`}
              >
                <span className="em-switch-thumb" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="sfx-volume-slider" className="text-[#A7C4B8] font-medium">
                  Effects Volume
                </label>
                <span className="font-mono font-semibold text-[#2DD4BF] tabular-nums">
                  {sfxPct}%
                </span>
              </div>
              <input
                id="sfx-volume-slider"
                type="range"
                min={0}
                max={100}
                step={1}
                value={sfxPct}
                disabled={!prefs.masterEnabled || !prefs.sfxEnabled}
                onChange={(e) => setSfxVolume(Number(e.target.value) / 100)}
                className="em-range"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
