import { useEffect, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const colors = {
  canvas: '#f2f2f2',
  surface: '#ffffff',
  ink: '#1c1c1e',
  quiet: '#5f5f64',
  danger: '#a3261a',
};

export function Screen({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={styles.canvas}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.canvas}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="header" style={styles.title}>
      {children}
    </Text>
  );
}

export function Paragraph({ children }: { children: ReactNode }) {
  return <Text style={styles.paragraph}>{children}</Text>;
}

export function Field({ label, ...input }: { label: string } & TextInputProps) {
  return (
    <View style={styles.field}>
      {/* The input carries the label for screen readers, so they don't read it twice. */}
      <Text
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.label}>
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.input}
        {...input}
      />
    </View>
  );
}

export function EmailField(input: Pick<TextInputProps, 'value' | 'onChangeText'>) {
  return (
    <Field
      label="Email"
      autoComplete="email"
      // Lets the phone save and fill in the address together with the password.
      textContentType="username"
      keyboardType="email-address"
      {...input}
    />
  );
}

export function PillButton({
  title,
  onPress,
  busy = false,
  quiet = false,
}: {
  title: string;
  onPress: () => void;
  busy?: boolean;
  quiet?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        quiet ? styles.quietPill : styles.darkPill,
        pressed && styles.pressed,
      ]}>
      {busy ? (
        <ActivityIndicator color={quiet ? colors.ink : colors.surface} />
      ) : (
        <Text style={quiet ? styles.quietPillText : styles.darkPillText}>{title}</Text>
      )}
    </Pressable>
  );
}

/** A line that appears after the user did something. Screen readers read it out when it changes. */
export function Notice({ text, problem = false }: { text: string; problem?: boolean }) {
  useEffect(() => {
    // Android announces live regions by itself.
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(text);
  }, [text]);

  return (
    <Text
      accessibilityLiveRegion="polite"
      accessibilityRole={problem ? 'alert' : undefined}
      style={[styles.paragraph, problem && styles.problem]}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  canvas: { flex: 1, backgroundColor: colors.canvas },
  content: { flexGrow: 1, justifyContent: 'center', gap: 16, padding: 24 },
  title: { fontSize: 32, fontWeight: '700', color: colors.ink },
  paragraph: { fontSize: 17, lineHeight: 24, color: colors.quiet },
  problem: { color: colors.danger },
  field: { gap: 6 },
  label: { fontSize: 15, fontWeight: '600', color: colors.ink },
  input: {
    minHeight: 52,
    borderRadius: 26,
    paddingHorizontal: 20,
    fontSize: 17,
    color: colors.ink,
    backgroundColor: colors.surface,
  },
  pill: {
    minHeight: 52,
    borderRadius: 26,
    paddingHorizontal: 24,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  darkPill: { backgroundColor: colors.ink },
  quietPill: { backgroundColor: colors.surface },
  pressed: { opacity: 0.7 },
  darkPillText: { fontSize: 17, fontWeight: '600', color: colors.surface },
  quietPillText: { fontSize: 17, fontWeight: '600', color: colors.ink },
});
