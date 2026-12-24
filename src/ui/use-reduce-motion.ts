import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

/** Whether "reduce motion" is on. Unlike Reanimated's hook, it notices changes while running. */
export function useReduceMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(useReducedMotion());
  useEffect(() => {
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => subscription.remove();
  }, []);
  return reduceMotion;
}
