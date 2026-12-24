import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors } from './theme';

export function TextField({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & Omit<TextInputProps, 'style'>) {
  return (
    <View style={styles.field}>
      {/* The input carries the label and hint itself, so a screen reader needn't stop here too. */}
      <Text accessible={false} importantForAccessibility="no" style={styles.label}>
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        autoCorrect={false}
        placeholderTextColor={colors.quietInk}
        {...input}
        style={styles.input}
      />
      {hint && (
        <Text accessible={false} importantForAccessibility="no" style={styles.hint}>
          {hint}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 15, fontWeight: '600', color: colors.ink, marginLeft: 20 },
  input: {
    minHeight: 52,
    borderRadius: 26,
    paddingHorizontal: 20,
    fontSize: 17,
    color: colors.ink,
    backgroundColor: colors.control,
  },
  hint: { fontSize: 13, color: colors.quietInk, marginLeft: 20 },
});
