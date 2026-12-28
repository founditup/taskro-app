import { useCallback, useEffect, useRef, useState } from 'react';

export type CallTonePhase = 'incoming' | 'outgoing' | 'connecting' | 'active' | 'idle' | 'ended';

type Voice = { oscillator: OscillatorNode; gain: GainNode };

/** Call unlock directly from a user gesture; a resolved promise is not proof of playback. */
export function useCallTone(phase: CallTonePhase): {
  unlock: () => Promise<void>;
  soundBlocked: boolean;
} {
  const [soundBlocked, setSoundBlocked] = useState(false);
  const engine = useRef<{
    update: (next: CallTonePhase) => void;
    unlock: () => Promise<void>;
  } | null>(null);

  useEffect(() => {
    let context: AudioContext | null = null;
    let disposed = false;
    let current: CallTonePhase = 'idle';
    let timer: ReturnType<typeof setTimeout> | undefined;
    const voices = new Set<Voice>();

    function stop() {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      for (const voice of voices) {
        voice.oscillator.onended = null;
        try { voice.oscillator.stop(); } catch { /* Already stopped. */ }
        voice.oscillator.disconnect();
        voice.gain.disconnect();
      }
      voices.clear();
    }

    function note(frequency: number, delay: number, duration: number, volume = 0.045) {
      if (!context || context.state !== 'running' || disposed) return;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const voice = { oscillator, gain };
      const start = context.currentTime + delay;
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.015);
      gain.gain.setValueAtTime(volume, start + duration - 0.025);
      gain.gain.linearRampToValueAtTime(0, start + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      voices.add(voice);
      oscillator.onended = () => {
        voices.delete(voice);
        oscillator.disconnect();
        gain.disconnect();
      };
      oscillator.start(start);
      oscillator.stop(start + duration + 0.01);
    }

    function play() {
      stop();
      if (disposed || context?.state !== 'running') return;
      if (current === 'incoming') {
        // Two short dual-frequency rings, then a pause.
        for (const delay of [0, 0.6]) {
          note(660, delay, 0.4);
          note(880, delay, 0.4);
        }
        timer = setTimeout(play, 3000);
      } else if (current === 'outgoing') {
        note(440, 0, 2, 0.035);
        note(480, 0, 2, 0.035);
        timer = setTimeout(play, 6000);
      } else if (current === 'active') {
        note(660, 0, 0.12);
        note(880, 0.13, 0.16);
      } else if (current === 'ended') {
        note(440, 0, 0.12);
        note(330, 0.13, 0.18);
      }
      // Connecting and idle are deliberately silent.
    }

    function stateChanged() {
      if (disposed || !context) return;
      const running = context.state === 'running';
      setSoundBlocked(!running);
      if (!running) stop();
      // Resume repeating rings, but never replay a stale one-shot chime.
      else if (current === 'incoming' || current === 'outgoing') play();
    }

    function ensureContext() {
      if (context) return context;
      if (typeof window === 'undefined') {
        setSoundBlocked(true);
        return null;
      }
      const Constructor = window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Constructor) {
        setSoundBlocked(true);
        return null;
      }
      try {
        context = new Constructor();
        context.addEventListener('statechange', stateChanged);
        setSoundBlocked(context.state !== 'running');
        return context;
      } catch {
        setSoundBlocked(true);
        return null;
      }
    }

    const controller = {
      update(next: CallTonePhase) {
        const previous = current;
        current = next;
        stop();
        if (next === 'idle' && (previous === 'active' || previous === 'connecting' || previous === 'outgoing')) {
          ensureContext();
          note(440, 0, 0.12);
          note(330, 0.13, 0.18);
          return;
        }
        if (next === 'idle' || next === 'connecting') return;
        ensureContext();
        play();
      },
      async unlock() {
        const audio = ensureContext();
        if (!audio || disposed) return;
        try {
          // Invoke resume synchronously inside the caller's gesture handler.
          setSoundBlocked(audio.state !== 'running');
          // Some browsers leave resume pending until a later gesture. Never
          // make call startup wait on that promise or propagate its rejection.
          void audio.resume().then(() => {
            if (disposed) return;
            setSoundBlocked(audio.state !== 'running');
            if (audio.state === 'running' && (current === 'incoming' || current === 'outgoing')) play();
          }).catch(() => {
            if (!disposed) setSoundBlocked(true);
          });
        } catch {
          if (!disposed) setSoundBlocked(true);
        }
      },
    };
    engine.current = controller;
    const activate = () => { void controller.unlock(); };
    document.addEventListener("pointerdown", activate);
    document.addEventListener("keydown", activate);
    return () => {
      document.removeEventListener("pointerdown", activate);
      document.removeEventListener("keydown", activate);
      disposed = true;
      engine.current = null;
      stop();
      if (context) {
        context.removeEventListener('statechange', stateChanged);
        void context.close().catch(() => undefined);
      }
    };
  }, []);

  useEffect(() => {
    engine.current?.update(phase);
  }, [phase]);

  const unlock = useCallback(async () => {
    await engine.current?.unlock();
  }, []);

  return { unlock, soundBlocked };
}
