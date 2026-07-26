import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { RequirePair } from '@/components/require-pair';
import {
  Card,
  Composer,
  EmptyState,
  Screen,
  SectionLabel,
  Subtitle,
  Title,
} from '@/components/ui';
import { elevation, radius, space, type as typeScale, type Palette } from '@/constants/palette';
import { useThemedStyles } from '@/lib/theme';
import { useCouple } from '@/hooks/use-couple';
import { useAddTodo, useDeleteTodo, useTodos, useToggleTodo } from '@/hooks/use-todos';
import type { Todo } from '@/lib/types';

export default function Todos() {
  const styles = useThemedStyles(createStyles);
  const couple = useCouple().data;
  const [title, setTitle] = useState('');

  const todos = useTodos(couple?.id);
  const addTodo = useAddTodo(couple?.id);
  const toggleTodo = useToggleTodo(couple?.id);
  const deleteTodo = useDeleteTodo(couple?.id);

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
    Alert.alert('Remove this?', `"${todo.title}" will be removed for both of you.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => deleteTodo.mutate(todo.id) },
    ]);
  };

  const open = todos.data?.filter((t) => !t.done_at) ?? [];
  const done = todos.data?.filter((t) => t.done_at) ?? [];
  const isEmpty = todos.data?.length === 0;

  return (
    <Screen
      loading={todos.isLoading}
      error={todos.isError}
      onRetry={() => todos.refetch()}
      refreshing={todos.isRefetching}
      onRefresh={() => todos.refetch()}>
      <Title>To-Do</Title>
      <Subtitle>Things you two keep promising to do</Subtitle>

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

      {isEmpty && (
        <EmptyState
          icon="✅"
          title="Your list is empty"
          body="Dream something up — add the first thing above and you’ll both see it."
        />
      )}

      {open.map((todo) => (
        <TodoRow
          key={todo.id}
          todo={todo}
          onToggle={() => toggleTodo.mutate(todo)}
          onLongPress={() => confirmDelete(todo)}
        />
      ))}

      {done.length > 0 && (
        <View style={styles.doneBlock}>
          <SectionLabel>Done together</SectionLabel>
          {done.map((todo) => (
            <TodoRow
              key={todo.id}
              todo={todo}
              onToggle={() => toggleTodo.mutate(todo)}
              onLongPress={() => confirmDelete(todo)}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

function TodoRow({
  todo,
  onToggle,
  onLongPress,
}: {
  todo: Todo;
  onToggle: () => void;
  onLongPress: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const done = !!todo.done_at;
  return (
    <Pressable
      onPress={onToggle}
      onLongPress={onLongPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={todo.title}
      accessibilityHint="Double tap to toggle. Long press to remove for both of you."
      style={({ pressed }) => [styles.row, done && styles.rowDone, pressed && styles.pressed]}>
      <View style={[styles.box, done && styles.boxDone]}>
        {done && <Text style={styles.boxCheck}>✓</Text>}
      </View>
      <View style={styles.rowText}>
        <Text style={[styles.todoTitle, done && styles.todoTitleDone]}>{todo.title}</Text>
        {done && todo.done_at && (
          <Text style={styles.todoMeta}>done {new Date(todo.done_at).toLocaleDateString()}</Text>
        )}
      </View>
    </Pressable>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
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
      gap: space.xs,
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
    todoMeta: {
      ...typeScale.caption,
      color: palette.muted,
    },
    doneBlock: {
      gap: space.sm,
    },
  });
