import { LinearGradient } from 'expo-linear-gradient';
import type { PropsWithChildren, ReactNode } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { accentGlow, elevation, radius, space, type as typeScale, type Palette } from '@/constants/palette';
import { useTheme, useThemedStyles } from '@/lib/theme';

/** Bottom inset so content clears the floating tab bar. */
export const TAB_BAR_CLEARANCE = 96;

type ScreenProps = PropsWithChildren<{
  centered?: boolean;
  /** Renders a spinner instead of children. */
  loading?: boolean;
  /** Renders a retry state instead of children — a failed fetch must never look like "empty". */
  error?: boolean;
  onRetry?: () => void;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Screens with their own tab bar clearance can opt out. */
  flush?: boolean;
}>;

export function Screen({
  children,
  centered,
  loading,
  error,
  onRetry,
  refreshing,
  onRefresh,
  flush,
}: ScreenProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  let body: ReactNode = children;
  if (error) {
    body = (
      <View style={styles.stateWrap}>
        <Text style={styles.stateIcon}>⚠️</Text>
        <Text style={styles.stateTitle}>We couldn&apos;t load this</Text>
        <Text style={styles.stateBody}>
          Check your connection — nothing has been lost.
        </Text>
        {onRetry && <Button title="Try again" onPress={onRetry} variant="ghost" />}
      </View>
    );
  } else if (loading) {
    body = (
      <View style={styles.stateWrap}>
        <ActivityIndicator color={palette.accent} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.screenContent,
        {
          paddingTop: insets.top + space.md,
          paddingBottom: flush ? space.xl : TAB_BAR_CLEARANCE,
        },
        centered && styles.screenCentered,
      ]}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={!!refreshing}
            onRefresh={onRefresh}
            tintColor={palette.accent}
          />
        ) : undefined
      }
      keyboardShouldPersistTaps="handled">
      {body}
    </ScrollView>
  );
}

/**
 * Grouping device. Flat by default — whitespace separates content, not
 * shadows. `sunken` is the quiet grey fill; `wash` the accent tint.
 */
export function Card({
  children,
  tone = 'surface',
  style,
}: PropsWithChildren<{ tone?: 'surface' | 'sunken' | 'wash'; style?: ViewStyle }>) {
  const styles = useThemedStyles(createStyles);
  return (
    <View
      style={[
        styles.card,
        tone === 'sunken' && styles.cardSunken,
        tone === 'wash' && styles.cardWash,
        style,
      ]}>
      {children}
    </View>
  );
}

/**
 * The hero moment — used once per screen. Falls back to the accent gradient,
 * or carries the couple's own photo under a scrim when they've set one.
 */
export function HeroCard({
  children,
  imageUrl,
}: PropsWithChildren<{ imageUrl?: string | null }>) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);

  if (imageUrl) {
    return (
      <ImageBackground
        source={{ uri: imageUrl }}
        style={[styles.hero, elevation.md]}
        imageStyle={styles.heroImage}>
        <View style={styles.heroScrim} />
        <View style={styles.heroInner}>{children}</View>
      </ImageBackground>
    );
  }

  return (
    <LinearGradient
      colors={palette.gradient as unknown as readonly [string, string, string]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.hero, accentGlow(palette.accentMid)]}>
      {children}
    </LinearGradient>
  );
}

export function Title({ children }: PropsWithChildren) {
  const styles = useThemedStyles(createStyles);
  return <Text style={styles.title}>{children}</Text>;
}

export function Subtitle({ children }: PropsWithChildren) {
  const styles = useThemedStyles(createStyles);
  return <Text style={styles.subtitle}>{children}</Text>;
}

export function SectionLabel({ children, color }: PropsWithChildren<{ color?: string }>) {
  const styles = useThemedStyles(createStyles);
  return <Text style={[styles.sectionLabel, color ? { color } : null]}>{children}</Text>;
}

export function ErrorText({ children }: PropsWithChildren) {
  const styles = useThemedStyles(createStyles);
  if (!children) return null;
  return <Text style={styles.error}>{children}</Text>;
}

/** Pill chip — the app's segmented control and filter primitive. */
export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      hitSlop={4}
      style={({ pressed }) => [styles.chip, active && styles.chipOn, pressed && styles.pressed]}>
      <Text style={[styles.chipLabel, active && styles.chipLabelOn]}>{label}</Text>
    </Pressable>
  );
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
      <Pressable
        onPress={onPress}
        disabled={inactive}
        accessibilityRole="button"
        hitSlop={8}
        style={styles.textButtonWrap}>
        <Text style={[styles.textButton, inactive && styles.dim]}>{loading ? '…' : title}</Text>
      </Pressable>
    );
  }

  const fill =
    variant === 'ghost'
      ? palette.accentWash
      : variant === 'danger'
        ? palette.danger
        : palette.accent;
  const labelColor = variant === 'ghost' ? palette.accent : palette.onAccent;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive }}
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

/**
 * The "＋ type something / submit" pattern, which was hand-rolled five
 * separate times across the app with drifted styling.
 */
export function Composer({
  value,
  onChangeText,
  onSubmit,
  placeholder,
  submitLabel = 'Post',
  pending,
  maxLength = 200,
  multiline = true,
}: {
  value: string;
  onChangeText: (next: string) => void;
  onSubmit: () => void;
  placeholder?: string;
  submitLabel?: string;
  pending?: boolean;
  maxLength?: number;
  multiline?: boolean;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const ready = value.trim().length > 0;
  return (
    <View style={styles.composer}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={palette.muted}
        style={styles.composerInput}
        multiline={multiline}
        maxLength={maxLength}
      />
      {ready && (
        <Pressable
          onPress={onSubmit}
          disabled={pending}
          accessibilityRole="button"
          hitSlop={8}
          style={({ pressed }) => [styles.composerSend, pressed && styles.pressed]}>
          <Text style={styles.composerSendLabel}>{pending ? '…' : submitLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** Settings-style row with a tinted icon tile. */
export function IconTileRow({
  icon,
  label,
  value,
  onPress,
  tone,
}: {
  icon: string;
  label: string;
  value?: string;
  onPress?: () => void;
  tone?: 'danger';
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [styles.tileRow, pressed && onPress && styles.pressed]}>
      <View style={styles.tile}>
        <Text style={styles.tileIcon}>{icon}</Text>
      </View>
      <Text style={[styles.tileLabel, tone === 'danger' && styles.tileLabelDanger]}>{label}</Text>
      {value ? <Text style={styles.tileValue}>{value} ›</Text> : null}
    </Pressable>
  );
}

/** Empty state with an optional call to action — visually distinct from an error. */
export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: string;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.stateWrap}>
      <Text style={styles.stateIcon}>{icon}</Text>
      <Text style={styles.stateTitle}>{title}</Text>
      {body ? <Text style={styles.stateBody}>{body}</Text> : null}
      {action && <Button title={action.label} onPress={action.onPress} variant="ghost" />}
    </View>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: palette.page,
    },
    screenContent: {
      paddingHorizontal: space.lg,
      gap: space.md,
    },
    screenCentered: {
      flexGrow: 1,
      justifyContent: 'center',
    },
    card: {
      backgroundColor: palette.surface,
      borderRadius: radius.card,
      paddingVertical: space.md,
      gap: space.sm,
    },
    cardSunken: {
      backgroundColor: palette.surfaceSunken,
      paddingHorizontal: space.md + 2,
      paddingVertical: space.md + 2,
    },
    cardWash: {
      backgroundColor: palette.accentWash,
      paddingHorizontal: space.md + 2,
      paddingVertical: space.md + 2,
    },
    hero: {
      borderRadius: radius.hero,
      padding: space.lg + 2,
      gap: space.xs,
      overflow: 'hidden',
    },
    heroImage: {
      borderRadius: radius.hero,
    },
    heroScrim: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: palette.scrim,
    },
    heroInner: {
      gap: space.xs,
    },
    title: {
      ...typeScale.title,
      color: palette.ink,
    },
    subtitle: {
      ...typeScale.caption,
      fontSize: 13,
      color: palette.muted,
      lineHeight: 19,
    },
    sectionLabel: {
      ...typeScale.micro,
      color: palette.muted,
      textTransform: 'uppercase',
    },
    error: {
      ...typeScale.label,
      fontWeight: '500',
      color: palette.danger,
    },
    chip: {
      borderRadius: radius.pill,
      backgroundColor: 'transparent',
      paddingHorizontal: space.md,
      paddingVertical: space.sm + 1,
      minHeight: 38,
      justifyContent: 'center',
    },
    chipOn: {
      backgroundColor: palette.accentWash,
    },
    chipLabel: {
      fontSize: 14,
      fontWeight: '600',
      color: palette.muted,
    },
    chipLabelOn: {
      color: palette.accent,
      fontWeight: '700',
    },
    button: {
      borderRadius: radius.control,
      paddingVertical: space.md + 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttonLabel: {
      ...typeScale.bodyStrong,
      fontWeight: '700',
    },
    textButtonWrap: {
      alignSelf: 'flex-start',
      paddingVertical: space.xs,
    },
    textButton: {
      ...typeScale.label,
      color: palette.accent,
    },
    dim: {
      opacity: 0.55,
    },
    pressed: {
      opacity: 0.8,
    },
    field: {
      gap: space.xs + 2,
    },
    input: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: palette.line,
      paddingVertical: space.sm + 1,
      fontSize: 16,
      color: palette.ink,
    },
    composer: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: space.sm,
    },
    composerInput: {
      flex: 1,
      fontSize: 14.5,
      color: palette.ink,
      paddingVertical: space.sm,
      minHeight: 38,
    },
    composerSend: {
      backgroundColor: palette.accentWash,
      minHeight: 38,
      justifyContent: 'center',
      borderRadius: radius.pill,
      paddingHorizontal: space.md,
      paddingVertical: space.sm,
    },
    composerSendLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: palette.accent,
    },
    tileRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.md - 1,
      backgroundColor: palette.surface,
      borderRadius: radius.control,
      paddingVertical: space.md - 3,
      minHeight: 52,
    },
    tile: {
      width: 38,
      height: 38,
      borderRadius: radius.sm + 2,
      backgroundColor: palette.surfaceSunken,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tileIcon: {
      fontSize: 14,
    },
    tileLabel: {
      flex: 1,
      ...typeScale.label,
      color: palette.ink,
    },
    tileLabelDanger: {
      color: palette.danger,
    },
    tileValue: {
      fontSize: 12.5,
      color: palette.muted,
    },
    stateWrap: {
      alignItems: 'center',
      gap: space.sm,
      paddingVertical: space.xxl,
    },
    stateIcon: {
      fontSize: 30,
    },
    stateTitle: {
      ...typeScale.heading,
      color: palette.ink,
      textAlign: 'center',
    },
    stateBody: {
      ...typeScale.caption,
      fontSize: 13.5,
      color: palette.muted,
      textAlign: 'center',
      lineHeight: 19,
      maxWidth: 280,
    },
  });
