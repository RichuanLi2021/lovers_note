import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { RequirePair } from '@/components/require-pair';
import { Screen, SectionLabel, Subtitle, Title } from '@/components/ui';
import { type Palette } from '@/constants/palette';
import { useTheme, useThemedStyles } from '@/lib/theme';
import { useCouple } from '@/hooks/use-couple';
import { useAddTodo, useDeleteTodo, useTodos, useToggleTodo } from '@/hooks/use-todos';
import type { Todo } from '@/lib/types';

export default function Todos() {
  const { palette } = useTheme();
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

  return (
    <Screen>
      <Title>To-Do</Title>
      <Subtitle>Things you two keep promising to do</Subtitle>

      <View style={styles.list}>
        {todos.data?.length === 0 && (
          <Text style={styles.empty}>Your list is empty — dream something up 💭</Text>
        )}
        {open.map((todo) => (
          <TodoRow
            key={todo.id}
            todo={todo}
            onToggle={() => toggleTodo.mutate(todo)}
            onLongPress={() => confirmDelete(todo)}
          />
        ))}
        <View style={styles.addRow}>
          <Text style={styles.addPlus}>＋</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="New…"
            placeholderTextColor={palette.muted}
            style={styles.addInput}
            onSubmitEditing={submit}
            returnKeyType="done"
          />
        </View>
      </View>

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
    <Pressable onPress={onToggle} onLongPress={onLongPress} style={styles.todoRow}>
      <View style={[styles.ring, done && styles.ringDone]}>
        {done && <Text style={styles.ringCheck}>✓</Text>}
      </View>
      <View style={styles.todoTextWrap}>
        <Text style={[styles.todoTitle, done && styles.todoTitleDone]}>{todo.title}</Text>
        {done && todo.done_at && (
          <Text style={styles.todoMeta}>done {new Date(todo.done_at).toLocaleDateString()}</Text>
        )}
      </View>
    </Pressable>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  list: {
    marginTop: 4,
  },
  todoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.line,
  },
  ring: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.6,
    borderColor: '#CFCAD4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringDone: {
    borderColor: palette.cherry,
    backgroundColor: palette.cherry,
  },
  ringCheck: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 13,
  },
  todoTextWrap: {
    flex: 1,
    gap: 1,
  },
  todoTitle: {
    fontSize: 14.5,
    color: palette.ink,
  },
  todoTitleDone: {
    color: palette.muted,
    textDecorationLine: 'line-through',
    textDecorationColor: '#CFCAD4',
  },
  todoMeta: {
    fontSize: 11.5,
    color: palette.muted,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  addPlus: {
    color: palette.cherry,
    fontSize: 16,
    fontWeight: '600',
  },
  addInput: {
    flex: 1,
    fontSize: 14.5,
    color: palette.ink,
    paddingVertical: 2,
  },
  doneBlock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.line,
    paddingTop: 13,
    gap: 2,
  },
  empty: {
    fontSize: 14,
    color: palette.muted,
    textAlign: 'center',
    paddingVertical: 16,
  },
});
