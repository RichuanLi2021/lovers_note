import { useMemo, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { RequirePair } from '@/components/require-pair';
import {
  Button,
  Chip,
  EmptyState,
  ErrorText,
  Screen,
  SectionLabel,
  Subtitle,
  Title,
} from '@/components/ui';
import { elevation, radius, space, type, type Palette } from '@/constants/palette';
import { useCouple } from '@/hooks/use-couple';
import {
  useDeleteMoment,
  useMomentReactions,
  useMoments,
  useToggleMomentReaction,
  useUploadMoment,
  type MomentWithUrl,
} from '@/hooks/use-moments';
import { useAuth } from '@/lib/auth';
import { useThemedStyles } from '@/lib/theme';
import type { MomentReaction } from '@/lib/types';

type Filter = 'all' | 'month' | 'liked';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'month', label: 'This month' },
  { key: 'liked', label: 'Liked' },
];

export default function Moments() {
  const styles = useThemedStyles(createStyles);
  const { width } = useWindowDimensions();
  const { session } = useAuth();
  const couple = useCouple().data;
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const lastTapRef = useRef<{ [key: string]: number }>({});

  const moments = useMoments(couple?.id);
  const reactions = useMomentReactions(couple?.id);
  const toggleReaction = useToggleMomentReaction(couple?.id);
  const uploadMoment = useUploadMoment(couple?.id);
  const deleteMoment = useDeleteMoment(couple?.id);

  /** Three square tiles per row, gutters and gaps taken off the top. */
  const cellSize = (width - space.lg * 2 - space.sm * 2) / 3;

  const handleMomentPress = (momentId: string, hearts: MomentReaction[]) => {
    // eslint-disable-next-line react-hooks/purity
    const now = Date.now();
    const last = lastTapRef.current[momentId] || 0;
    if (now - last < 300) {
      toggleReaction.mutate({ momentId, reactions: hearts });
      lastTapRef.current[momentId] = 0;
    } else {
      lastTapRef.current[momentId] = now;
    }
  };

  /** Client-side filter over the already-loaded page — no extra fetch. */
  const filtered = useMemo(() => {
    const all = moments.data ?? [];
    if (filter === 'all') return all;
    if (filter === 'liked') {
      const liked = new Set((reactions.data ?? []).map((r) => r.target_id));
      return all.filter((m) => liked.has(m.id));
    }
    // eslint-disable-next-line react-hooks/purity
    const now = new Date();
    return all.filter((m) => {
      const at = new Date(m.created_at);
      return at.getMonth() === now.getMonth() && at.getFullYear() === now.getFullYear();
    });
  }, [moments.data, reactions.data, filter]);

  const byMonth = useMemo(() => {
    const groups = new Map<string, MomentWithUrl[]>();
    for (const moment of filtered) {
      const label = new Date(moment.created_at).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
      const list = groups.get(label) ?? [];
      list.push(moment);
      groups.set(label, list);
    }
    return Array.from(groups.entries());
  }, [filtered]);

  const reactionsFor = (momentId: string) =>
    reactions.data?.filter((r) => r.target_id === momentId) ?? [];

  if (!couple) {
    return (
      <Screen>
        <Title>Moments</Title>
        <Subtitle>A private vault for your photos together.</Subtitle>
        <RequirePair feature="Your moments vault" />
      </Screen>
    );
  }

  const handleAddPhoto = async () => {
    setUploadError(null);
    uploadMoment.mutate(undefined, {
      onError: (e) => setUploadError(e instanceof Error ? e.message : 'Upload failed.'),
    });
  };

  const confirmDelete = (moment: MomentWithUrl) => {
    if (moment.uploader_id !== session?.user.id) {
      Alert.alert('Not yours to delete', 'Only the person who added a moment can remove it.');
      return;
    }
    Alert.alert('Delete this moment?', 'It will disappear for both of you.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteMoment.mutate(moment) },
    ]);
  };

  const total = moments.data?.length ?? 0;

  return (
    <Screen
      loading={moments.isLoading}
      error={moments.isError}
      onRetry={() => {
        moments.refetch();
        reactions.refetch();
      }}
      refreshing={moments.isRefetching}
      onRefresh={() => {
        moments.refetch();
        reactions.refetch();
      }}>
      <Title>Moments</Title>
      <Subtitle>Only the two of you can ever see these</Subtitle>

      <Button
        title={uploadMoment.isPending ? 'Uploading…' : '＋ Add a photo'}
        onPress={handleAddPhoto}
        loading={uploadMoment.isPending}
        disabled={uploadMoment.isPending}
      />
      <ErrorText>{uploadError}</ErrorText>

      {total > 0 && (
        <View style={styles.filterRow}>
          {FILTERS.map((f) => (
            <Chip
              key={f.key}
              label={f.label}
              active={filter === f.key}
              onPress={() => setFilter(f.key)}
            />
          ))}
        </View>
      )}

      {total === 0 && (
        <EmptyState
          icon="📷"
          title="No moments yet"
          body="Add the first photo of your story — it stays between the two of you."
          action={{ label: 'Add a photo', onPress: handleAddPhoto }}
        />
      )}

      {total > 0 && filtered.length === 0 && (
        <EmptyState
          icon="📷"
          title="Nothing here"
          body={
            filter === 'liked'
              ? 'Double-tap a photo to ❤️ it and it will show up here.'
              : 'No moments from this month yet.'
          }
          action={{ label: 'Show all', onPress: () => setFilter('all') }}
        />
      )}

      {byMonth.map(([month, items]) => (
        <View key={month} style={styles.monthBlock}>
          <SectionLabel>{month}</SectionLabel>
          <View style={styles.grid}>
            {items.map((moment) => {
              const hearts = reactionsFor(moment.id);
              const mine = hearts.some((r) => r.user_id === session?.user.id);
              return (
                <Pressable
                  key={moment.id}
                  onPress={() => handleMomentPress(moment.id, hearts)}
                  onLongPress={() => confirmDelete(moment)}
                  accessibilityRole="imagebutton"
                  accessibilityLabel={`Moment from ${new Date(moment.created_at).toLocaleDateString(
                    'en-US',
                    { month: 'long', day: 'numeric' }
                  )}. Double-tap to heart, long-press to delete.`}
                  style={({ pressed }) => [
                    styles.cell,
                    { width: cellSize, height: cellSize },
                    pressed && styles.cellPressed,
                  ]}>
                  {moment.url ? (
                    <Image source={{ uri: moment.url }} style={styles.photo} />
                  ) : (
                    <View style={[styles.photo, styles.photoMissing]} />
                  )}
                  {hearts.length > 0 && (
                    <View style={styles.heartBadge}>
                      <Text style={styles.heartBadgeText}>
                        {mine && hearts.length === 2 ? '❤️❤️' : '❤️'}
                        {hearts.length === 2 && !mine ? '❤️' : ''}
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}

      {filtered.length > 0 && (
        <Text style={styles.hint}>Double-tap a photo to ❤️ it · long-press your own to delete.</Text>
      )}
    </Screen>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    filterRow: {
      flexDirection: 'row',
      gap: space.sm,
    },
    monthBlock: {
      gap: space.sm,
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: space.sm,
    },
    cell: {
      borderRadius: radius.sm,
      backgroundColor: palette.surfaceSunken,
      ...elevation.sm,
    },
    cellPressed: {
      opacity: 0.8,
    },
    photo: {
      flex: 1,
      borderRadius: radius.sm,
      backgroundColor: palette.surfaceSunken,
    },
    photoMissing: {
      opacity: 0.5,
    },
    heartBadge: {
      position: 'absolute',
      right: space.xs,
      bottom: space.xs,
      backgroundColor: palette.scrim,
      borderRadius: radius.pill,
      paddingHorizontal: space.sm - 2,
      paddingVertical: space.xs / 2,
    },
    heartBadgeText: {
      ...type.micro,
      letterSpacing: 0,
    },
    hint: {
      ...type.caption,
      color: palette.muted,
      textAlign: 'center',
    },
  });
