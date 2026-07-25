import { useMemo, useRef, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { RequirePair } from '@/components/require-pair';
import { Button, Screen, SectionLabel, Subtitle, Title } from '@/components/ui';
import { type Palette } from '@/constants/palette';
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

export default function Moments() {
  const styles = useThemedStyles(createStyles);
  const { session } = useAuth();
  const couple = useCouple().data;
  const [uploadError, setUploadError] = useState<string | null>(null);
  const lastTapRef = useRef<{ [key: string]: number }>({});

  const moments = useMoments(couple?.id);
  const reactions = useMomentReactions(couple?.id);
  const toggleReaction = useToggleMomentReaction(couple?.id);
  const uploadMoment = useUploadMoment(couple?.id);
  const deleteMoment = useDeleteMoment(couple?.id);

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

  const byMonth = useMemo(() => {
    const groups = new Map<string, MomentWithUrl[]>();
    for (const moment of moments.data ?? []) {
      const label = new Date(moment.created_at).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
      const list = groups.get(label) ?? [];
      list.push(moment);
      groups.set(label, list);
    }
    return Array.from(groups.entries());
  }, [moments.data]);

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

  return (
    <Screen>
      <Title>Moments</Title>
      <Subtitle>Only the two of you can ever see these</Subtitle>

      <Button
        title={uploadMoment.isPending ? 'Uploading…' : '＋ Add a photo'}
        onPress={handleAddPhoto}
        variant="text"
        disabled={uploadMoment.isPending}
      />
      {uploadError && <Text style={styles.errorText}>{uploadError}</Text>}

      {moments.data?.length === 0 && (
        <Text style={styles.empty}>No moments yet. Add the first photo of your story 📷</Text>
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
                  style={styles.cell}>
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

      {(moments.data?.length ?? 0) > 0 && (
        <Text style={styles.hint}>Double-tap a photo to ❤️ it · long-press your own to delete.</Text>
      )}
    </Screen>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  monthBlock: {
    gap: 8,
    marginTop: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 3,
    borderRadius: 14,
    overflow: 'hidden',
  },
  cell: {
    width: '32.5%',
    aspectRatio: 1,
  },
  photo: {
    flex: 1,
    backgroundColor: palette.line,
  },
  photoMissing: {
    opacity: 0.5,
  },
  heartBadge: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    backgroundColor: 'rgba(27,24,32,0.45)',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  heartBadgeText: {
    fontSize: 10,
  },
  hint: {
    fontSize: 12,
    color: palette.muted,
    textAlign: 'center',
  },
  empty: {
    fontSize: 14,
    color: palette.muted,
    textAlign: 'center',
    paddingVertical: 14,
  },
  errorText: {
    fontSize: 13.5,
    color: palette.cherry,
    textAlign: 'center',
  },
});
