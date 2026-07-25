import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Screen, SectionLabel, Subtitle, Title } from '@/components/ui';
import { serif, type Palette } from '@/constants/palette';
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
      <Text style={styles.back} onPress={() => router.back()}>
        ‹ Places
      </Text>
      <Title>Plan a date ✨</Title>
      <Subtitle>
        Three ideas from your own wishlist, your tastes, and what couples love — not generic
        suggestions.
      </Subtitle>

      <View style={styles.askBlock}>
        <SectionLabel color={palette.blue}>What kind of date? (optional)</SectionLabel>
        <TextInput
          value={ask}
          onChangeText={setAsk}
          placeholder="e.g. Saturday night, under $80, something cozy"
          placeholderTextColor={palette.muted}
          style={styles.askInput}
          multiline
          maxLength={200}
        />
        <Button
          title={results ? 'Suggest 3 more' : 'Suggest 3 dates'}
          variant="blue"
          onPress={suggest}
          loading={planner.isPending}
        />
      </View>

      {results?.map((s) => (
        <View key={s.title} style={styles.suggestion}>
          <View style={styles.suggestionHeader}>
            <Text style={styles.suggestionTitle}>{s.title}</Text>
            {!!s.budget && <Text style={styles.budget}>{s.budget}</Text>}
          </View>
          <Text style={styles.place}>{s.place}</Text>
          <Text style={styles.why}>{s.why}</Text>
          {added[s.place] ? (
            <Text style={styles.addedNote}>✓ On your Want-to-go list</Text>
          ) : (
            <Pressable onPress={() => addToWishlist(s)} hitSlop={6} disabled={addPlace.isPending}>
              <Text style={styles.addLink}>＋ Add to Want to go</Text>
            </Pressable>
          )}
        </View>
      ))}

      {results && results.length === 0 && (
        <Text style={styles.empty}>
          Nothing came back — try rewording your ask, or add a few places to Want to go first.
        </Text>
      )}
    </Screen>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  back: {
    fontSize: 13,
    fontWeight: '600',
    color: palette.blue,
  },
  askBlock: {
    gap: 10,
    marginTop: 4,
  },
  askInput: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.line,
    paddingVertical: 9,
    fontSize: 15,
    color: palette.ink,
    minHeight: 40,
  },
  suggestion: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.line,
    paddingTop: 14,
    gap: 5,
  },
  suggestionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  suggestionTitle: {
    fontFamily: serif.medium,
    fontSize: 19,
    color: palette.ink,
    flexShrink: 1,
  },
  budget: {
    fontSize: 13,
    fontWeight: '600',
    color: palette.muted,
  },
  place: {
    fontSize: 13.5,
    fontWeight: '600',
    color: palette.blue,
  },
  why: {
    fontSize: 14,
    color: palette.muted,
    lineHeight: 20,
  },
  addLink: {
    fontSize: 13.5,
    fontWeight: '600',
    color: palette.cherry,
    paddingVertical: 4,
  },
  addedNote: {
    fontSize: 13,
    color: palette.muted,
    paddingVertical: 4,
  },
  empty: {
    fontSize: 14,
    color: palette.muted,
    textAlign: 'center',
    paddingVertical: 12,
  },
});
