import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Composer } from '@/components/ui';
import { radius, space, type as typeScale, type Palette } from '@/constants/palette';
import { useThemedStyles } from '@/lib/theme';
import type { TodoInteraction } from '@/hooks/use-todos';

type Props = {
  visible: boolean;
  todoTitle: string;
  notes: TodoInteraction[];
  /** Maps a user id to a display name ("You" / partner's name). */
  nameFor: (userId: string) => string;
  isMine: (userId: string) => boolean;
  pending?: boolean;
  onAdd: (body: string) => void;
  onClose: () => void;
};

/**
 * The note thread for one to-do — reached by long-pressing the item and
 * choosing "Note". Both partners read and write here.
 */
export function TodoNoteModal({
  visible,
  todoTitle,
  notes,
  nameFor,
  isMine,
  pending,
  onAdd,
  onClose,
}: Props) {
  const styles = useThemedStyles(createStyles);
  const [draft, setDraft] = useState('');

  const submit = () => {
    const body = draft.trim();
    if (!body) return;
    onAdd(body);
    setDraft('');
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        {/* Swallow taps inside the sheet so they don't dismiss it. */}
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.header}>
            <Text style={styles.title} numberOfLines={2}>
              {todoTitle}
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close notes">
              <Text style={styles.close}>✕</Text>
            </Pressable>
          </View>

          {notes.length === 0 ? (
            <Text style={styles.empty}>
              No notes yet — leave the first one and they&apos;ll see it here.
            </Text>
          ) : (
            <ScrollView style={styles.thread} contentContainerStyle={styles.threadContent}>
              {notes.map((note) => (
                <View key={note.id} style={styles.note}>
                  <Text
                    style={[
                      styles.noteAuthor,
                      isMine(note.user_id) ? styles.authorMine : styles.authorPartner,
                    ]}>
                    {nameFor(note.user_id)}
                    <Text style={styles.noteDate}>
                      {'  '}
                      {new Date(note.created_at).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </Text>
                  </Text>
                  <Text style={styles.noteBody}>{note.body}</Text>
                </View>
              ))}
            </ScrollView>
          )}

          <View style={styles.composer}>
            <Composer
              value={draft}
              onChangeText={setDraft}
              onSubmit={submit}
              placeholder="Add a note…"
              submitLabel="Send"
              pending={pending}
              maxLength={300}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: palette.scrim,
      alignItems: 'center',
      justifyContent: 'center',
      padding: space.lg,
    },
    sheet: {
      width: '100%',
      maxWidth: 420,
      maxHeight: '70%',
      backgroundColor: palette.surface,
      borderRadius: radius.hero,
      padding: space.lg,
      gap: space.md,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: space.md,
    },
    title: {
      flex: 1,
      ...typeScale.heading,
      color: palette.ink,
    },
    close: {
      fontSize: 17,
      color: palette.muted,
      lineHeight: 20,
    },
    empty: {
      ...typeScale.caption,
      fontSize: 13.5,
      color: palette.muted,
      lineHeight: 20,
      paddingVertical: space.sm,
    },
    thread: {
      maxHeight: 280,
    },
    threadContent: {
      gap: space.md,
      paddingVertical: space.xs,
    },
    note: {
      gap: 2,
      backgroundColor: palette.surfaceSunken,
      borderRadius: radius.control,
      paddingHorizontal: space.md,
      paddingVertical: space.sm + 2,
    },
    noteAuthor: {
      ...typeScale.caption,
      fontWeight: '700',
    },
    authorMine: {
      color: palette.accent,
    },
    authorPartner: {
      color: palette.warm,
    },
    noteDate: {
      fontWeight: '400',
      color: palette.muted,
    },
    noteBody: {
      ...typeScale.body,
      fontSize: 14.5,
      color: palette.ink,
      lineHeight: 20,
    },
    composer: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: palette.line,
      paddingTop: space.sm,
    },
  });
