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
        .select('id, title, note, done_at, done_by, created_by, created_at')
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
