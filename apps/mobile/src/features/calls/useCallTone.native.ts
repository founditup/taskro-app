/* eslint-disable react-hooks/immutability -- Expo AudioPlayer is a native SharedObject; its documented loop setter mutates the native player, not React state. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';

export type CallTonePhase = 'incoming' | 'outgoing' | 'connecting' | 'active' | 'idle' | 'ended';
type Tone = 'incoming' | 'outgoing' | 'connected' | 'end';

/** Bundled synthesized PCM tones; useAudioPlayer releases players on unmount. */
export function useCallTone(phase: CallTonePhase): {
  unlock: () => Promise<void>;
  soundBlocked: boolean;
} {
  const incoming = useAudioPlayer(require('./assets/incoming.wav'));
  const outgoing = useAudioPlayer(require('./assets/outgoing.wav'));
  const connected = useAudioPlayer(require('./assets/connected.wav'));
  const end = useAudioPlayer(require('./assets/end.wav'));
  const players = useMemo(() => ({ incoming, outgoing, connected, end }), [incoming, outgoing, connected, end]);
  const incomingStatus = useAudioPlayerStatus(incoming);
  const outgoingStatus = useAudioPlayerStatus(outgoing);
  const connectedStatus = useAudioPlayerStatus(connected);
  const endStatus = useAudioPlayerStatus(end);
  const allLoaded = incomingStatus.isLoaded && outgoingStatus.isLoaded && connectedStatus.isLoaded && endStatus.isLoaded;
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [retry, setRetry] = useState(0);
  const mounted = useRef(false);
  const previous = useRef<CallTonePhase>('idle');
  const intended = useRef<Tone | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    const before = previous.current;
    previous.current = phase;
    intended.current = phase === 'incoming' || phase === 'outgoing' ? phase
      : phase === 'active' ? 'connected'
      : phase === 'ended' || (phase === 'idle' && (before === 'active' || before === 'connecting' || before === 'outgoing')) ? 'end'
      : null;
  }, [phase]);

  useEffect(() => {
    let cancelled = false;
    const stop = () => {
      for (const player of Object.values(players)) {
        try { player.pause(); } catch { /* Player may already be released on unmount. */ }
      }
    };
    stop();
    const tone = intended.current;
    if (!tone) return stop;
    if (!allLoaded) return stop;
    const player = players[tone];
    void (async () => {
      try {
        // Mix feedback with call audio without changing microphone or routing settings.
        await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' });
        if (cancelled) return;
        player.loop = tone === 'incoming' || tone === 'outgoing';
        await player.seekTo(0);
        if (cancelled) return;
        player.play();
        if (mounted.current) setSoundBlocked(false);
      } catch {
        if (!cancelled && mounted.current) setSoundBlocked(true);
      }
    })();
    return () => { cancelled = true; stop(); };
  }, [phase, retry, players, allLoaded]);

  const unlock = useCallback(async (): Promise<void> => {
    try {
      await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' });
      if (mounted.current) { setSoundBlocked(false); setRetry(value => value + 1); }
    } catch {
      if (mounted.current) setSoundBlocked(true);
    }
  }, []);

  return { unlock, soundBlocked };
}
