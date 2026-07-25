import type { PropsWithChildren } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { serif, type Palette } from '@/constants/palette';
import { useTheme, useThemedStyles } from '@/lib/theme';

export function Screen({ children, centered }: PropsWithChildren<{ centered?: boolean }>) {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.screenContent,
        { paddingTop: insets.top + 16, paddingBottom: 32 },
        centered && styles.screenCentered,
      ]}
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

/** Hairline-topped block — the app's grouping device (no boxes, no borders). */
export function Card({ children }: PropsWithChildren) {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.block}>{children}</View>;
}

export function Title({ children }: PropsWithChildren) {
  const styles = useThemedStyles(createStyles);
  return <Text style={styles.title}>{children}</Text>;
}

export function Subtitle({ children }: PropsWithChildren) {
  const styles = useThemedStyles(createStyles);
  return <Text style={styles.subtitle}>{children}</Text>;
}

/** Small-caps tracked label. */
export function SectionLabel({ children, color }: PropsWithChildren<{ color?: string }>) {
  const styles = useThemedStyles(createStyles);
  return <Text style={[styles.sectionLabel, color ? { color } : null]}>{children}</Text>;
}

export function ErrorText({ children }: PropsWithChildren) {
  const styles = useThemedStyles(createStyles);
  if (!children) return null;
  return <Text style={styles.error}>{children}</Text>;
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'blue' | 'ghost' | 'text' | 'danger';
};

export function Button({ title, onPress, loading, disabled, variant = 'primary' }: ButtonProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const inactive = disabled || loading;
  if (variant === 'text') {
    return (
      <Pressable onPress={onPress} disabled={inactive} hitSlop={6}>
        <Text style={[styles.textButton, inactive && styles.dim]}>{loading ? '…' : title}</Text>
      </Pressable>
    );
  }
  const fill =
    variant === 'blue' ? palette.blue : variant === 'ghost' ? palette.blush : palette.cherry;
  const labelColor = variant === 'ghost' ? palette.cherry : '#fff';
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: fill },
        (pressed || inactive) && styles.dim,
      ]}>
      {loading ? (
        <ActivityIndicator color={labelColor} />
      ) : (
        <Text style={[styles.buttonLabel, { color: labelColor }]}>{title}</Text>
      )}
    </Pressable>
  );
}

type FieldProps = TextInputProps & { label?: string };

/** Minimal input: caps label + hairline underline, no box. */
export function Field({ label, ...inputProps }: FieldProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.field}>
      {label ? <Text style={styles.sectionLabel}>{label}</Text> : null}
      <TextInput placeholderTextColor={palette.muted} style={styles.input} {...inputProps} />
    </View>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: palette.bg,
    },
    screenContent: {
      paddingHorizontal: 24,
      gap: 14,
    },
    screenCentered: {
      flexGrow: 1,
      justifyContent: 'center',
    },
    block: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: palette.line,
      paddingTop: 14,
      marginTop: 6,
      gap: 10,
    },
    title: {
      fontFamily: serif.medium,
      fontSize: 30,
      color: palette.ink,
    },
    subtitle: {
      fontSize: 13,
      color: palette.muted,
      lineHeight: 19,
    },
    sectionLabel: {
      fontSize: 10.5,
      fontWeight: '600',
      color: palette.muted,
      textTransform: 'uppercase',
      letterSpacing: 1.3,
    },
    error: {
      color: palette.cherry,
      fontSize: 13.5,
    },
    button: {
      borderRadius: 999,
      paddingVertical: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttonLabel: {
      fontSize: 15,
      fontWeight: '600',
    },
    textButton: {
      color: palette.cherry,
      fontSize: 13.5,
      fontWeight: '600',
      paddingVertical: 6,
    },
    dim: {
      opacity: 0.55,
    },
    field: {
      gap: 6,
    },
    input: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: palette.line,
      paddingVertical: 9,
      fontSize: 16,
      color: palette.ink,
    },
  });
