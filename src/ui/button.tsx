import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { colors } from './theme';

type Look = 'main' | 'plain' | 'link';

export function Button({
  title,
  onPress,
  look = 'main',
  busy = false,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  look?: Look;
  /** Shows progress, tells a screen reader about it and ignores presses. */
  busy?: boolean;
  disabled?: boolean;
}) {
  const inactive = busy || disabled;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ busy, disabled: inactive }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        look === 'main' && styles.main,
        look === 'plain' && styles.plain,
        (pressed || disabled) && styles.faded,
      ]}>
      {busy ? (
        <ActivityIndicator color={look === 'main' ? colors.control : colors.ink} />
      ) : (
        <Text style={[styles.title, look === 'main' && styles.mainTitle]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: 26,
    paddingHorizontal: 24,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  main: { backgroundColor: colors.ink },
  plain: { backgroundColor: colors.control },
  faded: { opacity: 0.5 },
  title: { fontSize: 16, fontWeight: '600', color: colors.ink, textAlign: 'center' },
  mainTitle: { color: colors.control },
});
