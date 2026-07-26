import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { StatusMessage } from '@/lib/types';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Latest unexpired status per partner (statuses live for 24h by default). */
export function useStatuses(coupleId: string | undefined) {
  return useQuery({
    queryKey: ['statuses', coupleId],
    enabled: !!coupleId,
    refetchInterval: 60_000,
    queryFn: async (): Promise<StatusMessage[]> => {
      const { data, error } = await supabase
        .from('status_messages')
        .select('id, author_id, body, until, created_at')
        .eq('couple_id', coupleId!)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;

      const now = Date.now();
      const latestByAuthor = new Map<string, StatusMessage>();
      for (const status of (data ?? []) as StatusMessage[]) {
        if (latestByAuthor.has(status.author_id)) continue;
        if (status.until && new Date(status.until).getTime() < now) continue;
        latestByAuthor.set(status.author_id, status);
      }
      return [...latestByAuthor.values()];
    },
  });
}

export function usePostStatus(coupleId: string | undefined) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: string) => {
      if (!coupleId || !session) throw new Error('not paired');
      const { error } = await supabase.from('status_messages').insert({
        couple_id: coupleId,
        author_id: session.user.id,
        body,
        until: new Date(Date.now() + DAY_MS).toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['statuses', coupleId] }),
  });
}
