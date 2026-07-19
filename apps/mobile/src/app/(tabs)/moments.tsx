import { useMemo, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { RequirePair } from '@/components/require-pair';
import { Button, Screen, SectionLabel, Subtitle, Title } from '@/components/ui';
import { palette } from '@/constants/palette';
import { useCouple } from '@/hooks/use-couple';
import {
  useDeleteMoment,
  useMoments,
  useUploadMoment,
  type MomentWithUrl,
} from '@/hooks/use-moments';
import { useAuth } from '@/lib/auth';

export default function Moments() {
  const { session } = useAuth();
  const couple = useCouple().data;
  const [uploadError, setUploadError] = useState<string | null>(null);

  const moments = useMoments(couple?.id);
  const uploadMoment = useUploadMoment(couple?.id);
  const deleteMoment = useDeleteMoment(couple?.id);

  const byMonth = useMemo(() => {
    const groups = new Map<string, MomentWithUrl[]>();
    for (const moment of moments.data ?? []) {
      const label = new Date(moment.created_at).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
      const bucket = groups.get(label) ?? [];
      bucket.push(moment);
      groups.set(label, bucket);
    }
    return [...groups.entries()];
  }, [moments.data]);

  if (!couple) {
    return (
      <Screen>
        <Title>Moments</Title>
        <Subtitle>A private vault for your photos together.</Subtitle>
        <RequirePair feature="Your moments vault" />
      </Screen>
    );
  }

  const addPhoto = () => {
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
        onPress={addPhoto}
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
            {items.map((moment) => (
              <Pressable
                key={moment.id}
                onLongPress={() => confirmDelete(moment)}
                style={styles.cell}>
                {moment.url ? (
                  <Image source={{ uri: moment.url }} style={styles.photo} />
                ) : (
                  <View style={[styles.photo, styles.photoMissing]} />
                )}
              </Pressable>
            ))}
          </View>
        </View>
      ))}

      {(moments.data?.length ?? 0) > 0 && (
        <Text style={styles.hint}>Long-press a photo you added to delete it.</Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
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
