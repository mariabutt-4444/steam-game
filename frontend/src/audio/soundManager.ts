export type BackgroundTrackId = 'arcade_groove' | 'pixel_pulse' | 'cyber_lounge';

export interface BackgroundTrackOption {
  id: BackgroundTrackId;
  label: string;
  subtitle: string;
  src: string;
}

export const BACKGROUND_TRACKS: BackgroundTrackOption[] = [
  {
    id: 'arcade_groove',
    label: 'Arcade Groove',
    subtitle: 'Default · Warm synth pulse',
    src: '/sounds/01_arcade_groove_background_loop.wav',
  },
  {
    id: 'pixel_pulse',
    label: 'Pixel Pulse',
    subtitle: 'Crisp retro digital tempo',
    src: '/sounds/02_pixel_pulse_background_loop.wav',
  },
  {
    id: 'cyber_lounge',
    label: 'Cyber Lounge',
    subtitle: 'Smooth emerald downtempo',
    src: '/sounds/03_cyber_lounge_background_loop.wav',
  },
];

export type SfxKey = 'navBlip' | 'tabTransition' | 'successChime' | 'processingPulse';

const SFX_SOURCES: Record<SfxKey, string> = {
  navBlip: '/sounds/04_matching_navigation_blip.wav',
  tabTransition: '/sounds/05_matching_tab_transition.wav',
  successChime: '/sounds/06_matching_success_chime.wav',
  processingPulse: '/sounds/07_matching_processing_pulse.wav',
};

const SFX_COOLDOWNS_MS: Record<SfxKey, number> = {
  navBlip: 80,
  tabTransition: 90,
  successChime: 250,
  processingPulse: 150,
};

export interface SoundPreferences {
  masterEnabled: boolean;
  musicEnabled: boolean;
  musicVolume: number; // 0.0 - 1.0
  trackId: BackgroundTrackId;
  sfxEnabled: boolean;
  sfxVolume: number; // 0.0 - 1.0
}

export const DEFAULT_SOUND_PREFERENCES: SoundPreferences = {
  masterEnabled: false,
  musicEnabled: true,
  musicVolume: 0.12,
  trackId: 'arcade_groove',
  sfxEnabled: true,
  sfxVolume: 0.45,
};

const STORAGE_KEY = 'steam_predictor_sound_prefs_v1';

function clampVolume(value: number, fallback: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

export function loadSoundPreferences(): SoundPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SOUND_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<SoundPreferences>;
    const validTrack = BACKGROUND_TRACKS.some((t) => t.id === parsed.trackId)
      ? (parsed.trackId as BackgroundTrackId)
      : DEFAULT_SOUND_PREFERENCES.trackId;

    return {
      masterEnabled:
        typeof parsed.masterEnabled === 'boolean'
          ? parsed.masterEnabled
          : DEFAULT_SOUND_PREFERENCES.masterEnabled,
      musicEnabled:
        typeof parsed.musicEnabled === 'boolean'
          ? parsed.musicEnabled
          : DEFAULT_SOUND_PREFERENCES.musicEnabled,
      musicVolume: clampVolume(
        parsed.musicVolume ?? DEFAULT_SOUND_PREFERENCES.musicVolume,
        DEFAULT_SOUND_PREFERENCES.musicVolume
      ),
      trackId: validTrack,
      sfxEnabled:
        typeof parsed.sfxEnabled === 'boolean'
          ? parsed.sfxEnabled
          : DEFAULT_SOUND_PREFERENCES.sfxEnabled,
      sfxVolume: clampVolume(
        parsed.sfxVolume ?? DEFAULT_SOUND_PREFERENCES.sfxVolume,
        DEFAULT_SOUND_PREFERENCES.sfxVolume
      ),
    };
  } catch {
    return { ...DEFAULT_SOUND_PREFERENCES };
  }
}

export function saveSoundPreferences(prefs: SoundPreferences): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export class SoundManager {
  private prefs: SoundPreferences;
  private bgAudio: HTMLAudioElement | null = null;
  private fadeOutAudio: HTMLAudioElement | null = null;
  private currentTrackId: BackgroundTrackId | null = null;
  private bgPlaying = false;
  private bgRafId: number | null = null;
  private pulseRafId: number | null = null;
  private pendingTransitionTimer: number | null = null;
  private processingActive = false;

  private sfxElements: Partial<Record<SfxKey, HTMLAudioElement>> = {};
  private failedSources = new Set<string>();
  private lastPlayedAt: Partial<Record<SfxKey, number>> = {};
  private awaitingUserGesture = false;
  private unlockListenersAttached = false;
  private onPlaybackChange?: (isPlaying: boolean) => void;

  constructor(initialPrefs: SoundPreferences, onPlaybackChange?: (isPlaying: boolean) => void) {
    this.prefs = { ...initialPrefs };
    this.onPlaybackChange = onPlaybackChange;
    this.attachGestureUnlockIfNeeded();
  }

  private getTrackSrc(trackId: BackgroundTrackId): string {
    return (
      BACKGROUND_TRACKS.find((t) => t.id === trackId)?.src ?? BACKGROUND_TRACKS[0].src
    );
  }

  private createAudioElement(src: string, loop: boolean): HTMLAudioElement {
    const audio = new Audio(src);
    audio.loop = loop;
    audio.preload = 'auto';
    audio.addEventListener('error', () => {
      this.failedSources.add(src);
      if (this.bgAudio === audio) {
        this.bgPlaying = false;
        this.onPlaybackChange?.(false);
      }
    });
    return audio;
  }

  private attachGestureUnlockIfNeeded(): void {
    if (this.unlockListenersAttached || typeof window === 'undefined') return;
    if (!this.prefs.masterEnabled || !this.prefs.musicEnabled) return;

    this.awaitingUserGesture = true;
    this.unlockListenersAttached = true;

    const handleGesture = () => {
      this.detachGestureUnlock();
      if (this.prefs.masterEnabled && this.prefs.musicEnabled && !this.bgPlaying) {
        this.startOrResumeBackground();
      }
    };

    window.addEventListener('pointerdown', handleGesture, { once: true, passive: true });
    window.addEventListener('keydown', handleGesture, { once: true, passive: true });
    this.gestureHandler = handleGesture;
  }

  private gestureHandler: (() => void) | null = null;

  private detachGestureUnlock(): void {
    if (!this.unlockListenersAttached || typeof window === 'undefined') return;
    if (this.gestureHandler) {
      window.removeEventListener('pointerdown', this.gestureHandler);
      window.removeEventListener('keydown', this.gestureHandler);
      this.gestureHandler = null;
    }
    this.unlockListenersAttached = false;
    this.awaitingUserGesture = false;
  }

  private cancelBgFade(): void {
    if (this.bgRafId !== null) {
      cancelAnimationFrame(this.bgRafId);
      this.bgRafId = null;
    }
    if (this.fadeOutAudio) {
      this.fadeOutAudio.pause();
      this.fadeOutAudio.src = '';
      this.fadeOutAudio = null;
    }
  }

  private animateVolume(
    audio: HTMLAudioElement,
    from: number,
    to: number,
    durationMs: number,
    onDone?: () => void
  ): void {
    if (this.bgRafId !== null) {
      cancelAnimationFrame(this.bgRafId);
      this.bgRafId = null;
    }

    const start = performance.now();
    audio.volume = clampVolume(from, 0);

    const step = (now: number) => {
      const elapsed = now - start;
      const progress = durationMs <= 0 ? 1 : Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 2);
      audio.volume = clampVolume(from + (to - from) * eased, to);

      if (progress < 1) {
        this.bgRafId = requestAnimationFrame(step);
      } else {
        this.bgRafId = null;
        onDone?.();
      }
    };

    this.bgRafId = requestAnimationFrame(step);
  }

  private startOrResumeBackground(): void {
    const targetTrack = this.prefs.trackId;
    const src = this.getTrackSrc(targetTrack);
    if (this.failedSources.has(src)) return;

    const targetVolume = clampVolume(this.prefs.musicVolume, 0.12);

    if (!this.bgAudio || this.currentTrackId !== targetTrack) {
      this.bgAudio?.pause();
      this.bgAudio = this.createAudioElement(src, true);
      this.currentTrackId = targetTrack;
    }

    const audio = this.bgAudio;
    audio.volume = 0;

    const playPromise = audio.play();
    if (playPromise) {
      playPromise
        .then(() => {
          this.bgPlaying = true;
          this.awaitingUserGesture = false;
          this.onPlaybackChange?.(true);
          this.animateVolume(audio, 0, targetVolume, 360);
        })
        .catch(() => {
          this.bgPlaying = false;
          this.onPlaybackChange?.(false);
          this.attachGestureUnlockIfNeeded();
        });
    } else {
      this.bgPlaying = true;
      this.onPlaybackChange?.(true);
      this.animateVolume(audio, 0, targetVolume, 360);
    }
  }

  private fadeOutAndPauseBackground(): void {
    this.cancelBgFade();
    const audio = this.bgAudio;
    if (!audio || !this.bgPlaying) {
      this.bgPlaying = false;
      this.onPlaybackChange?.(false);
      return;
    }

    const startVol = audio.volume;
    this.bgPlaying = false;
    this.onPlaybackChange?.(false);

    this.animateVolume(audio, startVol, 0, 240, () => {
      audio.pause();
    });
  }

  private crossfadeToTrack(nextTrackId: BackgroundTrackId): void {
    const nextSrc = this.getTrackSrc(nextTrackId);
    if (this.failedSources.has(nextSrc)) return;

    this.cancelBgFade();

    const outgoing = this.bgAudio;
    const incoming = this.createAudioElement(nextSrc, true);
    const targetVolume = clampVolume(this.prefs.musicVolume, 0.12);

    incoming.volume = 0;
    this.bgAudio = incoming;
    this.currentTrackId = nextTrackId;

    if (outgoing && !outgoing.paused) {
      this.fadeOutAudio = outgoing;
      const outStartVol = outgoing.volume;
      const start = performance.now();
      const durationMs = 450;

      const playPromise = incoming.play();
      if (playPromise) {
        playPromise
          .then(() => {
            this.bgPlaying = true;
            this.onPlaybackChange?.(true);

            const step = (now: number) => {
              const progress = Math.min(1, (now - start) / durationMs);
              incoming.volume = clampVolume(targetVolume * progress, targetVolume);
              outgoing.volume = clampVolume(outStartVol * (1 - progress), 0);

              if (progress < 1) {
                this.bgRafId = requestAnimationFrame(step);
              } else {
                this.bgRafId = null;
                outgoing.pause();
                outgoing.src = '';
                this.fadeOutAudio = null;
              }
            };

            this.bgRafId = requestAnimationFrame(step);
          })
          .catch(() => {
            outgoing.pause();
            outgoing.src = '';
            this.fadeOutAudio = null;
            this.bgPlaying = false;
            this.onPlaybackChange?.(false);
          });
      }
    } else {
      this.startOrResumeBackground();
    }
  }

  public updatePreferences(nextPrefs: SoundPreferences, isUserGesture = false): void {
    const prevPrefs = this.prefs;
    this.prefs = { ...nextPrefs };
    saveSoundPreferences(this.prefs);

    const shouldPlayMusic = this.prefs.masterEnabled && this.prefs.musicEnabled;
    const wasPlaying = this.bgPlaying;

    if (!this.prefs.masterEnabled || !this.prefs.sfxEnabled) {
      this.stopProcessingPulse(true);
    }

    if (!shouldPlayMusic) {
      this.detachGestureUnlock();
      if (wasPlaying) {
        this.fadeOutAndPauseBackground();
      }
      return;
    }

    // Track changed while music should be playing
    if (prevPrefs.trackId !== this.prefs.trackId) {
      if (wasPlaying || isUserGesture) {
        this.crossfadeToTrack(this.prefs.trackId);
      } else {
        this.currentTrackId = null;
      }
      return;
    }

    // Music needs to start/resume
    if (!wasPlaying) {
      if (isUserGesture || !this.awaitingUserGesture) {
        this.startOrResumeBackground();
      } else {
        this.attachGestureUnlockIfNeeded();
      }
      return;
    }

    // Volume updated on active playing background track
    if (this.bgAudio && prevPrefs.musicVolume !== this.prefs.musicVolume) {
      this.cancelBgFade();
      this.bgAudio.volume = clampVolume(this.prefs.musicVolume, 0.12);
    }
  }

  private getOrCreateSfx(key: SfxKey, loop = false): HTMLAudioElement | null {
    const src = SFX_SOURCES[key];
    if (this.failedSources.has(src)) return null;

    let audio = this.sfxElements[key];
    if (!audio) {
      audio = this.createAudioElement(src, loop);
      this.sfxElements[key] = audio;
    }
    audio.loop = loop;
    return audio;
  }

  public playSfx(key: SfxKey, volumeMultiplier = 1): void {
    if (!this.prefs.masterEnabled || !this.prefs.sfxEnabled) return;

    const now = performance.now();
    const last = this.lastPlayedAt[key] ?? 0;
    if (now - last < SFX_COOLDOWNS_MS[key]) return;
    this.lastPlayedAt[key] = now;

    const audio = this.getOrCreateSfx(key, false);
    if (!audio) return;

    try {
      audio.pause();
      audio.currentTime = 0;
      audio.volume = clampVolume(this.prefs.sfxVolume * volumeMultiplier, 0.45);
      const p = audio.play();
      if (p) {
        p.catch(() => {
          // Ignore autoplay/gesture blocks cleanly
        });
      }
    } catch {
      // Ignore playback errors cleanly
    }
  }

  public playTabNavigation(tabId: string): void {
    if (this.pendingTransitionTimer !== null) {
      window.clearTimeout(this.pendingTransitionTimer);
      this.pendingTransitionTimer = null;
    }

    if (!this.prefs.masterEnabled || !this.prefs.sfxEnabled) return;

    this.playSfx('navBlip', 1);

    if (tabId === 'eda') {
      this.pendingTransitionTimer = window.setTimeout(() => {
        this.pendingTransitionTimer = null;
        this.playSfx('tabTransition', 0.65);
      }, 65);
    }
  }

  public playEdaTableTransition(): void {
    this.playSfx('tabTransition', 0.6);
  }

  public playSuccessChime(): void {
    this.playSfx('successChime', 1);
  }

  public startProcessingPulse(): void {
    this.processingActive = true;
    if (!this.prefs.masterEnabled || !this.prefs.sfxEnabled) return;

    if (this.pulseRafId !== null) {
      cancelAnimationFrame(this.pulseRafId);
      this.pulseRafId = null;
    }

    const audio = this.getOrCreateSfx('processingPulse', true);
    if (!audio) return;

    try {
      audio.currentTime = 0;
      audio.volume = clampVolume(this.prefs.sfxVolume * 0.72, 0.3);
      const p = audio.play();
      if (p) {
        p.catch(() => {
          // Ignore autoplay restrictions cleanly
        });
      }
    } catch {
      // Ignore playback errors
    }
  }

  public stopProcessingPulse(immediate = false): void {
    this.processingActive = false;
    const audio = this.sfxElements.processingPulse;
    if (!audio || audio.paused) return;

    if (this.pulseRafId !== null) {
      cancelAnimationFrame(this.pulseRafId);
      this.pulseRafId = null;
    }

    if (immediate) {
      audio.pause();
      audio.currentTime = 0;
      return;
    }

    const startVol = audio.volume;
    const start = performance.now();
    const durationMs = 240;

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      audio.volume = clampVolume(startVol * (1 - progress), 0);
      if (progress < 1) {
        this.pulseRafId = requestAnimationFrame(step);
      } else {
        this.pulseRafId = null;
        audio.pause();
        audio.currentTime = 0;
      }
    };

    this.pulseRafId = requestAnimationFrame(step);
  }

  public isBackgroundPlaying(): boolean {
    return this.bgPlaying;
  }

  public isProcessingActive(): boolean {
    return this.processingActive;
  }

  public dispose(): void {
    this.detachGestureUnlock();
    this.cancelBgFade();

    if (this.pulseRafId !== null) {
      cancelAnimationFrame(this.pulseRafId);
      this.pulseRafId = null;
    }

    if (this.pendingTransitionTimer !== null) {
      window.clearTimeout(this.pendingTransitionTimer);
      this.pendingTransitionTimer = null;
    }

    if (this.bgAudio) {
      this.bgAudio.pause();
      this.bgAudio.src = '';
      this.bgAudio = null;
    }

    Object.values(this.sfxElements).forEach((el) => {
      if (el) {
        el.pause();
        el.src = '';
      }
    });
    this.sfxElements = {};
    this.bgPlaying = false;
  }
}
