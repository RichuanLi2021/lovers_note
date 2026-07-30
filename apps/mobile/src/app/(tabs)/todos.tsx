import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useMemo, useRef, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { ContextMenu, type MenuAnchor } from '@/components/context-menu';
import { HeartIcon, NoteIcon } from '@/components/icons';
import { RequirePair } from '@/components/require-pair';
import { SwipeablePlaceCard } from '@/components/swipeable-place-card';
import { TodoNoteModal } from '@/components/todo-note-modal';
import {
  Card,
  Composer,
  EmptyState,
  Screen,
  SectionLabel,
  Subtitle,
  Title,
} from '@/components/ui';
import { radius, space, type as typeScale, type Palette } from '@/constants/palette';
import { useTheme, useThemedStyles } from '@/lib/theme';
import { useCouple } from '@/hooks/use-couple';
import {
  useAddTodo,
  useAddTodoNote,
  useDeleteTodo,
  useMarkNotesRead,
  useSetTodoDue,
  useTodoInteractions,
  useTodoNoteReads,
  useTodos,
  useToggleTodo,
  useToggleTodoLike,
} from '@/hooks/use-todos';
import { useAuth } from '@/lib/auth';
import type { Todo } from '@/lib/types';

/** Whose to-dos the list is showing — mirrors the Plans category dropdown. */
type Owner = 'all' | 'mine' | 'partner';

function toISODate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function prettyDue(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function Todos() {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { session } = useAuth();
  const couple = useCouple().data;

  const [title, setTitle] = useState('');
  const [owner, setOwner] = useState<Owner>('all');
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [dueFor, setDueFor] = useState<Todo | null>(null);
  const [noteFor, setNoteFor] = useState<Todo | null>(null);
  const [menuFor, setMenuFor] = useState<{ todo: Todo; anchor: MenuAnchor } | null>(null);
  const lastTapRef = useRef<Record<string, number>>({});

  const todos = useTodos(couple?.id);
  const addTodo = useAddTodo(couple?.id);
  const toggleTodo = useToggleTodo(couple?.id);
  const deleteTodo = useDeleteTodo(couple?.id);
  const setDue = useSetTodoDue(couple?.id);
  const interactions = useTodoInteractions(couple?.id);
  const toggleLike = useToggleTodoLike(couple?.id);
  const addNote = useAddTodoNote(couple?.id);
  const noteReads = useTodoNoteReads(couple?.id);
  const markRead = useMarkNotesRead(couple?.id);

  const userId = session?.user.id;
  const partnerMember = couple?.couple_members.find((m) => m.user_id !== userId);
  const partnerName = partnerMember?.users.display_name ?? 'Partner';
  const myName =
    couple?.couple_members.find((m) => m.user_id === userId)?.users.display_name ?? 'Me';

  const OWNERS: { key: Owner; label: string }[] = [
    { key: 'all', label: 'All to-do' },
    { key: 'mine', label: 'My to-do' },
    { key: 'partner', label: `${partnerName}'s to-do` },
  ];
  const activeOwner = OWNERS.find((o) => o.key === owner) ?? OWNERS[0];

  const visible = useMemo(() => {
    const all = todos.data ?? [];
    if (owner === 'mine') return all.filter((t) => t.created_by === userId);
    if (owner === 'partner') return all.filter((t) => t.created_by !== userId);
    return all;
  }, [todos.data, owner, userId]);

  if (!couple) {
    return (
      <Screen>
        <Title>To-Do</Title>
        <Subtitle>Everything you two want to do, in one list.</Subtitle>
        <RequirePair feature="Your shared to-do list" />
      </Screen>
    );
  }

  const submit = () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    addTodo.mutate(trimmed, { onSuccess: () => setTitle('') });
  };

  const confirmDelete = (todo: Todo) => {
    if (todo.created_by !== userId) {
      Alert.alert(
        'Not yours to remove',
        `${partnerName} added this — only they can remove it. You can still check it off together.`
      );
      return;
    }
    Alert.alert('Remove this?', `"${todo.title}" will be removed for both of you.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => deleteTodo.mutate(todo.id) },
    ]);
  };

  const all = interactions.data ?? [];
  const likesFor = (todoId: string) =>
    all.filter((i) => i.kind === 'reaction' && i.target_id === todoId);
  const notesFor = (todoId: string) =>
    all.filter((i) => i.kind === 'comment' && i.target_id === todoId);

  /** Double-tap likes a to-do — but only one your partner created. */
  const onRowTap = (todo: Todo) => {
    if (todo.created_by === userId) return;
    const now = Date.now();
    const last = lastTapRef.current[todo.id] ?? 0;
    if (now - last < 300) {
      toggleLike.mutate({ todoId: todo.id, existing: all });
      lastTapRef.current[todo.id] = 0;
    } else {
      lastTapRef.current[todo.id] = now;
    }
  };

  /**
   * Note indicator, from the newest note's point of view:
   *   'none' — no notes on this to-do
   *   'new'  — the newest note has not been opened by its recipient  (● filled)
   *   'seen' — the recipient has opened the thread since             (○ hollow)
   */
  const noteStateFor = (todoId: string): 'none' | 'new' | 'seen' => {
    const notes = notesFor(todoId);
    if (notes.length === 0) return 'none';
    const newest = notes[notes.length - 1];
    // Whoever did NOT write the newest note is the one who needs to read it.
    const recipient = newest.user_id === userId ? partnerMember?.user_id : userId;
    if (!recipient) return 'new';
    const read = (noteReads.data ?? []).find(
      (r) => r.todo_id === todoId && r.user_id === recipient
    );
    return read && new Date(read.last_read_at) >= new Date(newest.created_at) ? 'seen' : 'new';
  };

  const openNotes = (todo: Todo) => {
    setNoteFor(todo);
    // Opening the thread is what marks it read for you.
    markRead.mutate(todo.id);
  };

  const onDueChange = (event: DateTimePickerEvent, date?: Date) => {
    const target = dueFor;
    setDueFor(null);
    if (event.type !== 'set' || !date || !target) return;
    setDue.mutate({ todoId: target.id, date: toISODate(date) });
  };

  const open = visible.filter((t) => !t.done_at);
  const done = visible.filter((t) => t.done_at);
  const listEmpty = visible.length === 0;
  const nothingAtAll = (todos.data?.length ?? 0) === 0;

  const renderRow = (todo: Todo) => (
    <SwipeablePlaceCard
      key={todo.id}
      layout="horizontal"
      canDelete={todo.created_by === userId}
      remindLabel="Set a reminder date"
      deleteLabel="Delete to-do"
      onRemind={() => setDueFor(todo)}
      onDelete={() => confirmDelete(todo)}>
      <TodoRow
        todo={todo}
        showAuthor={owner === 'all'}
        authorName={todo.created_by === userId ? myName : partnerName}
        isMine={todo.created_by === userId}
        liked={likesFor(todo.id).length > 0}
        noteState={noteStateFor(todo.id)}
        onToggle={() => toggleTodo.mutate(todo)}
        onTap={() => onRowTap(todo)}
        onLongPressAt={(anchor) => setMenuFor({ todo, anchor })}
      />
    </SwipeablePlaceCard>
  );

  return (
    <Screen
      loading={todos.isLoading}
      error={todos.isError}
      onRetry={() => todos.refetch()}
      refreshing={todos.isRefetching}
      onRefresh={() => todos.refetch()}>
      <Pressable
        onPress={() => setOwnerOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: ownerOpen }}
        accessibilityLabel={`Showing ${activeOwner.label}. Tap to switch.`}
        style={styles.titleBlock}>
        <Title>To-Do</Title>
        <View style={styles.ownerLine}>
          <Text style={styles.ownerLineText}>{activeOwner.label}</Text>
          <Text style={[styles.chevron, ownerOpen && styles.chevronOpen]}>⌄</Text>
        </View>
      </Pressable>

      {ownerOpen && (
        <View style={styles.dropdown}>
          {OWNERS.map(({ key, label }) => (
            <Pressable
              key={key}
              onPress={() => {
                setOwner(key);
                setOwnerOpen(false);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.dropRow, pressed && styles.dropPressed]}>
              <Text style={styles.dropLabel}>{label}</Text>
              {owner === key && <Text style={styles.dropCheck}>✓</Text>}
            </Pressable>
          ))}
        </View>
      )}

      <Card>
        <Composer
          value={title}
          onChangeText={setTitle}
          onSubmit={submit}
          placeholder="Add something to do together…"
          submitLabel="Add"
          pending={addTodo.isPending}
          multiline={false}
          maxLength={120}
        />
      </Card>

      {nothingAtAll && (
        <EmptyState
          icon="✅"
          title="Your list is empty"
          body="Dream something up — add the first thing above and you'll both see it."
        />
      )}

      {!nothingAtAll && listEmpty && (
        <EmptyState
          icon="✅"
          title={owner === 'mine' ? 'Nothing from you yet' : `Nothing from ${partnerName} yet`}
          body="Switch to All to-do to see everything you two have added."
          action={{ label: 'Show all', onPress: () => setOwner('all') }}
        />
      )}

      {open.map(renderRow)}

      {done.length > 0 && (
        <View style={styles.doneBlock}>
          <SectionLabel>Done together</SectionLabel>
          {done.map(renderRow)}
        </View>
      )}

      {(todos.data?.length ?? 0) > 0 && (
        <Text style={styles.hint}>
          Swipe left for reminder and delete · double-tap your partner&apos;s to ❤️ · long-press
          for notes
        </Text>
      )}

      <ContextMenu
        visible={!!menuFor}
        anchor={menuFor?.anchor ?? null}
        items={[
          {
            label: 'Note',
            icon: <NoteIcon size={17} color={palette.ink} />,
            onPress: () => menuFor && openNotes(menuFor.todo),
          },
        ]}
        onClose={() => setMenuFor(null)}
      />

      <TodoNoteModal
        visible={!!noteFor}
        todoTitle={noteFor?.title ?? ''}
        notes={noteFor ? notesFor(noteFor.id) : []}
        nameFor={(id) => (id === userId ? 'You' : partnerName)}
        isMine={(id) => id === userId}
        pending={addNote.isPending}
        onAdd={(body) => noteFor && addNote.mutate({ todoId: noteFor.id, body })}
        onClose={() => setNoteFor(null)}
      />

      {dueFor && (
        <DateTimePicker
          value={dueFor.target_date ? new Date(dueFor.target_date) : new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={onDueChange}
          accentColor={palette.accent}
        />
      )}
    </Screen>
  );
}

function TodoRow({
  todo,
  showAuthor,
  authorName,
  isMine,
  liked,
  noteState,
  onToggle,
  onTap,
  onLongPressAt,
}: {
  todo: Todo;
  showAuthor: boolean;
  authorName: string;
  isMine: boolean;
  liked: boolean;
  noteState: 'none' | 'new' | 'seen';
  onToggle: () => void;
  onTap: () => void;
  onLongPressAt: (anchor: MenuAnchor) => void;
}) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const rowRef = useRef<View>(null);
  const done = !!todo.done_at;
  return (
    <Pressable
      ref={rowRef}
      onPress={onTap}
      onLongPress={() =>
        rowRef.current?.measureInWindow((x, y, width, height) =>
          onLongPressAt({ x, y, width, height })
        )
      }
      accessibilityLabel={`${todo.title}${showAuthor ? `, added by ${authorName}` : ''}`}
      accessibilityHint="Long press for notes. Double tap your partner's to-do to like it."
      style={({ pressed }) => [styles.row, done && styles.rowDone, pressed && styles.pressed]}>
      {/* Only the box checks the item off — tapping the row never does. */}
      <Pressable
        onPress={onToggle}
        hitSlop={10}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        accessibilityLabel={`Mark "${todo.title}" ${done ? 'not done' : 'done'}`}
        style={[styles.box, done && styles.boxDone]}>
        {done && <Text style={styles.boxCheck}>✓</Text>}
      </Pressable>
      <View style={styles.rowText}>
        <Text style={[styles.todoTitle, done && styles.todoTitleDone]}>{todo.title}</Text>
        <View style={styles.metaRow}>
          {showAuthor && (
            <Text style={[styles.author, isMine ? styles.authorMine : styles.authorPartner]}>
              {authorName}
            </Text>
          )}
          {noteState !== 'none' && (
            <View
              style={[styles.noteDot, noteState === 'seen' && styles.noteDotSeen]}
              accessibilityLabel={noteState === 'new' ? 'New note' : 'Note read'}
            />
          )}
          {!!todo.target_date && (
            <Text style={styles.due}>🔔 {prettyDue(todo.target_date)}</Text>
          )}
          {done && todo.done_at && (
            <Text style={styles.todoMeta}>done {new Date(todo.done_at).toLocaleDateString()}</Text>
          )}
        </View>
      </View>
      {liked && <HeartIcon size={17} color={palette.pink} filled strokeWidth={1.4} />}
    </Pressable>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    titleBlock: {
      gap: 2,
    },
    ownerLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.sm - 2,
    },
    ownerLineText: {
      ...typeScale.label,
      color: palette.muted,
    },
    chevron: {
      fontSize: 15,
      lineHeight: 17,
      color: palette.muted,
      marginTop: -4,
    },
    chevronOpen: {
      transform: [{ rotate: '180deg' }],
      marginTop: 2,
    },
    dropdown: {
      backgroundColor: palette.surfaceSunken,
      borderRadius: radius.control,
      paddingVertical: space.xs,
    },
    dropRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: space.md + 1,
      paddingVertical: space.md - 2,
      minHeight: 44,
    },
    dropPressed: {
      opacity: 0.65,
    },
    dropLabel: {
      flex: 1,
      ...typeScale.body,
      color: palette.ink,
    },
    dropCheck: {
      ...typeScale.label,
      color: palette.accent,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.md,
      minHeight: 56,
      backgroundColor: palette.surfaceSunken,
      borderRadius: radius.card,
      paddingHorizontal: space.md + 2,
      paddingVertical: space.md,
    },
    rowDone: {
      opacity: 0.7,
    },
    pressed: {
      opacity: 0.8,
    },
    box: {
      width: 26,
      height: 26,
      borderRadius: radius.sm,
      borderWidth: 2,
      borderColor: palette.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    boxDone: {
      borderColor: palette.accent,
      backgroundColor: palette.accent,
    },
    boxCheck: {
      ...typeScale.caption,
      fontWeight: '800',
      color: palette.onAccent,
    },
    rowText: {
      flex: 1,
      gap: 2,
    },
    todoTitle: {
      ...typeScale.body,
      color: palette.ink,
    },
    todoTitleDone: {
      color: palette.muted,
      textDecorationLine: 'line-through',
      textDecorationColor: palette.line,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.md,
      flexWrap: 'wrap',
    },
    author: {
      ...typeScale.caption,
      fontWeight: '600',
    },
    authorMine: {
      color: palette.accent,
    },
    authorPartner: {
      color: palette.warm,
    },
    noteDot: {
      width: 9,
      height: 9,
      borderRadius: 5,
      backgroundColor: '#1FA463',
      marginLeft: space.xs,
    },
    noteDotSeen: {
      backgroundColor: 'transparent',
      borderWidth: 1.6,
      borderColor: '#1FA463',
    },
    due: {
      ...typeScale.caption,
      color: palette.alarm,
      fontWeight: '600',
    },
    todoMeta: {
      ...typeScale.caption,
      color: palette.muted,
    },
    doneBlock: {
      gap: space.sm,
    },
    hint: {
      ...typeScale.caption,
      color: palette.muted,
      textAlign: 'center',
    },
  });
