import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorText,
  Screen,
  SectionLabel,
  Subtitle,
  Title,
} from '@/components/ui';
import { radius, space, type, type Palette } from '@/constants/palette';
import { useCouple } from '@/hooks/use-couple';
import { useAddPlace } from '@/hooks/use-places';
import { useDatePlanner, type DateSuggestion } from '@/hooks/use-planner';
import { useTheme, useThemedStyles } from '@/lib/theme';

/**
 * The AI date planner — three ideas grounded in this couple's own data:
 * their wishlist, their 爱心 ratings, the preference notebook (allergies
 * included), and the community's favorites.
 */
export default function Planner() {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const couple = useCouple().data;

  const planner = useDatePlanner();
  const addPlace = useAddPlace(couple?.id);

  const [ask, setAsk] = useState('');
  const [results, setResults] = useState<DateSuggestion[] | null>(null);
  const [added, setAdded] = useState<Record<string, boolean>>({});

  const suggest = () => {
    planner.mutate(ask.trim(), {
      onSuccess: setResults,
      onError: (e) => Alert.alert('Date planner', e.message),
    });
  };

  const addToWishlist = (suggestion: DateSuggestion) => {
    addPlace.mutate(
      { name: suggestion.place },
      { onSuccess: () => setAdded((prev) => ({ ...prev, [suggestion.place]: true })) }
    );
  };

  return (
    <Screen>
      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Back to Places"
        hitSlop={8}
        style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
        <Text style={styles.backLabel}>‹ Places</Text>
      </Pressable>

      <Title>Plan a date ✨</Title>
      <Subtitle>
        Three ideas from your own wishlist, your tastes, and what couples love — not generic
        suggestions.
      </Subtitle>

      <Card>
        <SectionLabel>What kind of date? (optional)</SectionLabel>
        <TextInput
          value={ask}
          onChangeText={setAsk}
          placeholder="e.g. Saturday night, under $80, something cozy"
          placeholderTextColor={palette.muted}
          accessibilityLabel="Describe the date you want"
          style={styles.askInput}
          multiline
          maxLength={200}
        />
        {planner.isError && <ErrorText>{planner.error?.message}</ErrorText>}
        <Button
          title={results ? 'Suggest 3 more' : 'Suggest 3 dates'}
          onPress={suggest}
          loading={planner.isPending}
        />
      </Card>

      {results?.map((s) => (
        <Card key={s.title}>
          <View style={styles.suggestionHeader}>
            <Text style={styles.suggestionTitle}>{s.title}</Text>
            {!!s.budget && <Chip label={s.budget} />}
          </View>
          <Text style={styles.place}>{s.place}</Text>
          <Text style={styles.why}>{s.why}</Text>
          {added[s.place] ? (
            <Text style={styles.addedNote}>✓ On your Want-to-go list</Text>
          ) : (
            <Button
              title="＋ Add to Want to go"
              variant="ghost"
              onPress={() => addToWishlist(s)}
              loading={addPlace.isPending}
            />
          )}
        </Card>
      ))}

      {results && results.length === 0 && (
        <EmptyState
          icon="🧭"
          title="No ideas came back"
          body="Try rewording your ask, or add a few places to Want to go first."
          action={{ label: 'Try again', onPress: suggest }}
        />
      )}
    </Screen>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    back: {
      alignSelf: 'flex-start',
      justifyContent: 'center',
      minHeight: 44,
      paddingRight: space.md,
    },
    backLabel: {
      ...type.label,
      color: palette.accent,
    },
    pressed: {
      opacity: 0.8,
    },
    askInput: {
      backgroundColor: palette.surfaceSunken,
      borderRadius: radius.control,
      paddingHorizontal: space.md,
      paddingVertical: space.md,
      ...type.body,
      color: palette.ink,
      minHeight: 44,
    },
    suggestionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space.md,
    },
    suggestionTitle: {
      ...type.heading,
      color: palette.ink,
      flexShrink: 1,
    },
    place: {
      ...type.label,
      color: palette.accent,
    },
    why: {
      ...type.body,
      color: palette.muted,
      lineHeight: 21,
    },
    addedNote: {
      ...type.label,
      fontWeight: '500',
      color: palette.muted,
      paddingVertical: space.sm,
    },
  });
