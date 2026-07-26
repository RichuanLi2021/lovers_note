import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import {
  Button,
  Card,
  Chip,
  Composer,
  EmptyState,
  Screen,
  SectionLabel,
  Subtitle,
  Title,
} from '@/components/ui';
import { radius, space, type, type Palette } from '@/constants/palette';
import { useThemedStyles } from '@/lib/theme';
import { useCouple } from '@/hooks/use-couple';
import { PREF_CATEGORIES, useAddPreference, useDeletePreference, usePreferences } from '@/hooks/use-preferences';
import { useAuth } from '@/lib/auth';
import type { PreferenceCategory } from '@/lib/types';

/**
 * The preference notebook: everything worth remembering about one of you —
 * dishes, allergies, hobbies, idols, songs. Both partners read and write it.
 */
export default function Preferences() {
  const styles = useThemedStyles(createStyles);
  const { about } = useLocalSearchParams<{ about: string }>();
  const { session } = useAuth();
  const couple = useCouple().data;

  const [category, setCategory] = useState<PreferenceCategory>('likes');
  const [body, setBody] = useState('');

  const notes = usePreferences(couple?.id, about);
  const addNote = useAddPreference(couple?.id, about);
  const deleteNote = useDeletePreference(couple?.id, about);

  if (!couple || !session || !about) return null;

  const aboutMember = couple.couple_members.find((m) => m.user_id === about);
  const aboutUser = aboutMember?.users;
  const isMe = about === session.user.id;
  const title = isMe ? 'Your preferences' : `${aboutUser?.display_name ?? 'Their'}'s preferences`;
  const activeCategory = PREF_CATEGORIES.find((c) => c.key === category);

  const submit = () => {
    const trimmed = body.trim();
    if (!trimmed) return;
    addNote.mutate({ category, body: trimmed }, { onSuccess: () => setBody('') });
  };

  const confirmDelete = (noteId: string, noteBody: string) => {
    Alert.alert('Remove this note?', `"${noteBody}"`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => deleteNote.mutate(noteId) },
    ]);
  };

  const grouped = PREF_CATEGORIES.map((cat) => ({
    ...cat,
    items: notes.data?.filter((n) => n.category === cat.key) ?? [],
  })).filter((g) => g.items.length > 0);

  return (
    <Screen
      loading={notes.isLoading}
      error={notes.isError}
      onRetry={() => notes.refetch()}
      refreshing={notes.isRefetching}
      onRefresh={() => notes.refetch()}>
      <View style={styles.backRow}>
        <Button title="‹ Zone" onPress={() => router.back()} variant="text" />
      </View>

      <View style={styles.header}>
        <Avatar url={aboutUser?.avatar_url} name={aboutUser?.display_name} size={52} />
        <View style={styles.headerText}>
          <Title>{title}</Title>
          <Subtitle>
            {isMe
              ? `What ${couple.couple_members.find((m) => m.user_id !== about)?.users.display_name ?? 'your person'} should never forget about you`
              : 'A notebook you both keep — dishes, allergies, hobbies, idols…'}
          </Subtitle>
        </View>
      </View>

      <Card tone="wash">
        <SectionLabel>Add a note</SectionLabel>
        <View style={styles.chipRow}>
          {PREF_CATEGORIES.map((cat) => (
            <Chip
              key={cat.key}
              label={`${cat.emoji} ${cat.label}`}
              active={category === cat.key}
              onPress={() => setCategory(cat.key)}
            />
          ))}
        </View>
        <Composer
          value={body}
          onChangeText={setBody}
          onSubmit={submit}
          placeholder={`Add to ${activeCategory?.label.toLowerCase() ?? 'this list'}…`}
          submitLabel="Save"
          pending={addNote.isPending}
          multiline={false}
        />
      </Card>

      {notes.data?.length === 0 && (
        <EmptyState
          icon="📝"
          title="Nothing recorded yet"
          body={
            isMe
              ? 'Start with a favorite dish or a dealbreaker — they will thank you.'
              : 'Start with a favorite dish or a dealbreaker you never want to forget.'
          }
        />
      )}

      {grouped.map((group) => (
        <Card key={group.key}>
          <SectionLabel>
            {group.emoji} {group.label}
          </SectionLabel>
          <View style={styles.group}>
            {group.items.map((note) => (
              <Pressable
                key={note.id}
                onLongPress={() => confirmDelete(note.id, note.body)}
                accessibilityRole="button"
                accessibilityLabel={`${group.label}: ${note.body}`}
                accessibilityHint="Long press to remove this note"
                style={({ pressed }) => [styles.noteRow, pressed && styles.notePressed]}>
                <View style={styles.noteDot} />
                <Text style={styles.noteBody}>{note.body}</Text>
              </Pressable>
            ))}
          </View>
        </Card>
      ))}

      {(notes.data?.length ?? 0) > 0 && (
        <Text style={styles.hint}>Long-press a note to remove it.</Text>
      )}
    </Screen>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    backRow: {
      alignSelf: 'flex-start',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.md,
    },
    headerText: {
      flex: 1,
      gap: space.xs,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: space.sm,
    },
    group: {
      gap: space.xs,
    },
    noteRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.md - 2,
      minHeight: 44,
      paddingVertical: space.sm,
      paddingHorizontal: space.sm,
      borderRadius: radius.sm,
      backgroundColor: palette.surfaceSunken,
    },
    notePressed: {
      opacity: 0.8,
    },
    noteDot: {
      width: space.sm - 2,
      height: space.sm - 2,
      borderRadius: radius.pill,
      backgroundColor: palette.accentSoft,
    },
    noteBody: {
      flex: 1,
      ...type.body,
      color: palette.ink,
      lineHeight: 21,
    },
    hint: {
      ...type.caption,
      color: palette.muted,
      textAlign: 'center',
      marginTop: space.xs,
    },
  });
