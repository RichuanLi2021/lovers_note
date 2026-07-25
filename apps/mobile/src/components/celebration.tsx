import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { serif, type Palette } from '@/constants/palette';
import { useThemedStyles } from '@/lib/theme';

type CelebrationProps = {
  visible: boolean;
  title: string;
  message: string;
  onClose: () => void;
};

const HEART_COUNT = 14;
const GLYPHS = ['♥', '♥', '♥', '✦'];

/** Full-screen moment of delight: floating hearts + a serif headline. */
export function Celebration({ visible, title, message, onClose }: CelebrationProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        {visible && <Hearts />}
        <View style={styles.sheet}>
          <Text style={styles.amp}>&</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <Text style={styles.dismiss}>tap anywhere to close</Text>
        </View>
      </Pressable>
    </Modal>
  );
}

function Hearts() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: HEART_COUNT }, (_, i) => (
        <FloatingHeart key={i} index={i} />
      ))}
    </View>
  );
}

function FloatingHeart({ index }: { index: number }) {
  const styles = useThemedStyles(createStyles);
  const [progress] = useState(() => new Animated.Value(0));

  // Deterministic variety per heart — no Math.random needed.
  const left = ((index * 61) % 90) + 5;
  const delay = (index * 137) % 900;
  const duration = 2600 + ((index * 97) % 1200);
  const size = 16 + ((index * 53) % 18);
  const glyph = GLYPHS[index % GLYPHS.length];

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration,
        delay,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [progress, duration, delay]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [40, -520] });
  const opacity = progress.interpolate({
    inputRange: [0, 0.12, 0.75, 1],
    outputRange: [0, 1, 0.9, 0],
  });
  const scale = progress.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.4, 1, 1.1] });

  return (
    <Animated.Text
      style={[
        styles.heart,
        {
          left: `${left}%`,
          fontSize: size,
          opacity,
          transform: [{ translateY }, { scale }],
        },
      ]}>
      {glyph}
    </Animated.Text>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: `${palette.bg}F2`,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 32,
    },
    sheet: {
      alignItems: 'center',
      gap: 10,
    },
    amp: {
      fontFamily: serif.italic,
      fontSize: 64,
      lineHeight: 70,
      color: palette.cherry,
    },
    title: {
      fontFamily: serif.medium,
      fontSize: 28,
      color: palette.ink,
      textAlign: 'center',
    },
    message: {
      fontSize: 15,
      color: palette.muted,
      textAlign: 'center',
      lineHeight: 22,
      maxWidth: 280,
    },
    dismiss: {
      marginTop: 18,
      fontSize: 12,
      color: palette.muted,
    },
    heart: {
      position: 'absolute',
      bottom: 0,
      color: palette.pink,
    },
  });
