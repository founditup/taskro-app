import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, View } from 'react-native';
import { Avatar } from '../profile/Avatar';
export function CallPulse({ name, path, size = 64 }: { name: string; path?: string | null | undefined; size?: number }) {
  const [progress] = useState(() => new Animated.Value(0)), [reduced, setReduced] = useState(true);
  useEffect(() => { let alive = true; void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (alive) setReduced(value); }); const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced); return () => { alive = false; listener.remove(); }; }, []);
  useEffect(() => {
    if (reduced) { progress.setValue(0); return; }
    const animation = Animated.loop(Animated.sequence([Animated.timing(progress, { toValue: 1, duration: 1100, useNativeDriver: Platform.OS !== 'web' }), Animated.timing(progress, { toValue: 0, duration: 1100, useNativeDriver: Platform.OS !== 'web' })]));
    animation.start(); return () => { animation.stop(); progress.setValue(0); };
  }, [progress, reduced]);
  return <View accessibilityLabel="Call status" style={{ width: size + 24, height: size + 24, justifyContent: 'center', alignItems: 'center' }}><Animated.View style={{ position: 'absolute', width: size + 12, height: size + 12, borderRadius: size, borderWidth: 2, borderColor: '#19964f', opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [.15, .45] }), transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.13] }) }] }}/><Avatar name={name} path={path} size={size}/></View>;
}
