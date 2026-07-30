import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Todo } from '@/lib/types';

export function useTodos(coupleId: string | undefined) {
  return useQuery({
    queryKey: ['todos', coupleId],
    enabled: !!coupleId,
    queryFn: async (): Promise<Todo[]> => {
      const { data, error } = await supabase
        .from('todos')
        .select('id, title, note, done_at, done_by, target_date, created_by, created_at')
        .eq('couple_id', coupleId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Todo[];
    },
  });
}

export function useAddTodo(coupleId: string | undefined) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: string | { title: string; placeId?: string }) => {
      if (!coupleId || !session) throw new Error('not paired');
      const { title, placeId } = typeof input === 'string' ? { title: input, placeId: undefined } : input;
      const { error } = await supabase.from('todos').insert({
        couple_id: coupleId,
        title,
        place_id: placeId ?? null,
        created_by: session.user.id,
      });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['todos', coupleId] }),
  });
}

export function useToggleTodo(coupleId: string | undefined) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (todo: Todo) => {
      const done = !!todo.done_at;
      const { error } = await supabase
        .from('todos')
        .update({
          done_at: done ? null : new Date().toISOString(),
          done_by: done ? null : session?.user.id,
        })
        .eq('id', todo.id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['todos', coupleId] }),
  });
}

export type TodoInteraction = {
  id: string;
  user_id: string;
  target_id: string;
  kind: 'reaction' | 'comment';
  body: string | null;
  created_at: string;
};

/**
 * Likes and notes on this couple's to-dos, in one round trip.
 * Scoped to target_type 'todo' so it never mixes with moment reactions.
 */
export function useTodoInteractions(coupleId: string | undefined) {
  return useQuery({
    queryKey: ['todo-interactions', coupleId],
    enabled: !!coupleId,
    queryFn: async (): Promise<TodoInteraction[]> => {
      const { data, error } = await supabase
        .from('interactions')
        .select('id, user_id, target_id, kind, body, created_at')
        .eq('couple_id', coupleId!)
        .eq('target_type', 'todo')
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as TodoInteraction[];
    },
  });
}

/** Double-tap a partner's to-do to ❤️ it (or take the ❤️ back). */
export function useToggleTodoLike(coupleId: string | undefined) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { todoId: string; existing: TodoInteraction[] }) => {
      if (!coupleId || !session) throw new Error('not paired');
      const mine = input.existing.find(
        (i) =>
          i.kind === 'reaction' && i.target_id === input.todoId && i.user_id === session.user.id
      );
      if (mine) {
        const { error } = await supabase.from('interactions').delete().eq('id', mine.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('interactions').insert({
          couple_id: coupleId,
          user_id: session.user.id,
          target_type: 'todo',
          target_id: input.todoId,
          kind: 'reaction',
          emoji: '❤️',
        });
        if (error) throw error;
      }
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['todo-interactions', coupleId] }),
  });
}

export type TodoNoteRead = { todo_id: string; user_id: string; last_read_at: string };

/** Both partners' read receipts, so a note can show delivered vs. seen. */
export function useTodoNoteReads(coupleId: string | undefined) {
  return useQuery({
    queryKey: ['todo-note-reads', coupleId],
    enabled: !!coupleId,
    queryFn: async (): Promise<TodoNoteRead[]> => {
      const { data, error } = await supabase
        .from('todo_note_reads')
        .select('todo_id, user_id, last_read_at')
        .eq('couple_id', coupleId!);
      if (error) throw error;
      return (data ?? []) as TodoNoteRead[];
    },
  });
}

/** Opening a note thread marks it read for you. */
export function useMarkNotesRead(coupleId: string | undefined) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (todoId: string) => {
      if (!coupleId || !session) throw new Error('not paired');
      const { error } = await supabase.from('todo_note_reads').upsert(
        {
          couple_id: coupleId,
          todo_id: todoId,
          user_id: session.user.id,
          last_read_at: new Date().toISOString(),
        },
        { onConflict: 'todo_id,user_id' }
      );
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['todo-note-reads', coupleId] }),
  });
}

/** Leave a note on a to-do — the thread both partners read. */
export function useAddTodoNote(coupleId: string | undefined) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { todoId: string; body: string }) => {
      if (!coupleId || !session) throw new Error('not paired');
      const { error } = await supabase.from('interactions').insert({
        couple_id: coupleId,
        user_id: session.user.id,
        target_type: 'todo',
        target_id: input.todoId,
        kind: 'comment',
        body: input.body,
      });
      if (error) throw error;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['todo-interactions', coupleId] }),
  });
}

/** The swipe-left alarm: give a to-do a reminder date (null clears it). */
export function useSetTodoDue(coupleId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { todoId: string; date: string | null }) => {
      const { error } = await supabase
        .from('todos')
        .update({ target_date: input.date })
        .eq('id', input.todoId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['todos', coupleId] }),
  });
}

export function useDeleteTodo(coupleId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (todoId: string) => {
      const { error } = await supabase.from('todos').delete().eq('id', todoId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['todos', coupleId] }),
  });
}
