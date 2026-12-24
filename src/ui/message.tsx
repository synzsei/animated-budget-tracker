import { useEffect } from 'react';
import { AccessibilityInfo, Platform, StyleSheet } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';

import { colors } from './theme';

/** Tells how something went. It fades in and is read aloud without being focused. */
export function Message({ kind, children }: { kind: 'problem' | 'news'; children: string }) {
  useEffect(() => {
    // Android reads it because of the live region below, which iOS doesn't have.
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(children);
  }, [children]);

  return (
    <Animated.Text
      key={children}
      accessibilityLiveRegion="assertive"
      accessibilityRole={kind === 'problem' ? 'alert' : 'text'}
      // A fade is what "reduce motion" asks for, so it stays when that is on.
      entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)}
      style={[styles.message, kind === 'problem' && styles.problem]}>
      {children}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  message: { fontSize: 15, lineHeight: 21, color: colors.ink, marginHorizontal: 20 },
  problem: { color: colors.alarm },
});
