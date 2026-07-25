import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { SectionLabel } from '@/components/ui';
import { type Palette, serif } from '@/constants/palette';
import { useTheme, useThemedStyles } from '@/lib/theme';
import { useCouple } from '@/hooks/use-couple';
import { PREF_CATEGORIES, useAddPreference, useDeletePreference, usePreferences } from '@/hooks/use-preferences';
import { useAuth } from '@/lib/auth';
import type { PreferenceCategory } from '@/lib/types';

/**
 * The preference notebook: everything worth remembering about one of you —
 * dishes, allergies, hobbies, idols, songs. Both partners read and write it.
 */
export default function Preferences() {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { about } = useLocalSearchParams<{ about: string }>();
  const insets = useSafeAreaInsets();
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
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
      keyboardShouldPersistTaps="handled">
      <Pressable onPress={() => router.back()} hitSlop={8}>
        <Text style={styles.back}>‹ Zone</Text>
      </Pressable>

      <View style={styles.header}>
        <Avatar url={aboutUser?.avatar_url} name={aboutUser?.display_name} size={52} />
        <View style={styles.headerText}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.sub}>
            {isMe
              ? `What ${couple.couple_members.find((m) => m.user_id !== about)?.users.display_name ?? 'your person'} should never forget about you`
              : 'A notebook you both keep — dishes, allergies, hobbies, idols…'}
          </Text>
        </View>
      </View>

      <View style={styles.addBlock}>
        <View style={styles.chipRow}>
          {PREF_CATEGORIES.map((cat) => (
            <Pressable
              key={cat.key}
              onPress={() => setCategory(cat.key)}
              style={[styles.chip, category === cat.key && styles.chipOn]}>
              <Text style={[styles.chipLabel, category === cat.key && styles.chipLabelOn]}>
                {cat.emoji} {cat.label}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.addRow}>
          <Text style={styles.addPlus}>＋</Text>
          <TextInput
            value={body}
            onChangeText={setBody}
            placeholder={`Add to ${PREF_CATEGORIES.find((c) => c.key === category)?.label.toLowerCase()}…`}
            placeholderTextColor={palette.muted}
            style={styles.addInput}
            onSubmitEditing={submit}
            returnKeyType="done"
          />
          {body.trim().length > 0 && (
            <Pressable onPress={submit} hitSlop={8} disabled={addNote.isPending}>
              <Text style={styles.addSave}>{addNote.isPending ? '…' : 'Save'}</Text>
            </Pressable>
          )}
        </View>
      </View>

      {notes.data?.length === 0 && (
        <Text style={styles.empty}>
          Nothing recorded yet — start with a favorite dish or a dealbreaker 🍜
        </Text>
      )}

      {grouped.map((group) => (
        <View key={group.key} style={styles.group}>
          <SectionLabel>
            {group.emoji} {group.label}
          </SectionLabel>
          {group.items.map((note) => (
            <Pressable
              key={note.id}
              onLongPress={() => confirmDelete(note.id, note.body)}
              style={styles.noteRow}>
              <Text style={styles.noteBody}>{note.body}</Text>
            </Pressable>
          ))}
        </View>
      ))}

      {(notes.data?.length ?? 0) > 0 && (
        <Text style={styles.hint}>Long-press a note to remove it.</Text>
      )}
    </ScrollView>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.bg,
  },
  content: {
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  back: {
    fontSize: 13.5,
    fontWeight: '600',
    color: palette.blue,
    paddingVertical: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 10,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: serif.medium,
    fontSize: 24,
    color: palette.ink,
  },
  sub: {
    fontSize: 12.5,
    color: palette.muted,
    lineHeight: 17,
  },
  addBlock: {
    marginTop: 16,
    gap: 10,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: palette.line,
  },
  chipOn: {
    backgroundColor: palette.blush,
    borderColor: palette.blush,
  },
  chipLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: palette.muted,
  },
  chipLabelOn: {
    color: palette.cherry,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addPlus: {
    color: palette.cherry,
    fontSize: 15,
    fontWeight: '600',
  },
  addInput: {
    flex: 1,
    fontSize: 14.5,
    color: palette.ink,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.line,
    paddingVertical: 8,
  },
  addSave: {
    color: palette.cherry,
    fontSize: 13.5,
    fontWeight: '600',
  },
  group: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.line,
    marginTop: 16,
    paddingTop: 12,
    gap: 8,
  },
  noteRow: {
    paddingVertical: 2,
  },
  noteBody: {
    fontSize: 14.5,
    color: palette.ink,
    lineHeight: 21,
  },
  empty: {
    marginTop: 24,
    fontSize: 14,
    color: palette.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  hint: {
    marginTop: 18,
    fontSize: 12,
    color: palette.muted,
    textAlign: 'center',
  },
});
