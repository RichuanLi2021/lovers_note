import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { supabase } from '@/lib/supabase';

/**
 * Live sync for the couple: one channel, postgres_changes per table,
 * each event invalidating the matching query keys so partner actions
 * appear within a second — no refresh, no polling.
 */
const TABLE_KEYS: Record<string, string[]> = {
  todos: ['todos'],
  moments: ['moments', 'reactions'],
  status_messages: ['statuses'],
  couple_places: ['places'],
  couples: ['couple'],
  milestones: ['milestones'],
  interactions: ['place-notes', 'reactions', 'place-visits'],
  preference_notes: ['preferences'],
  daily_answers: ['daily'],
};

export function useCoupleRealtime(coupleId: string | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!coupleId) return;

    const channel = supabase.channel(`couple-${coupleId}`);
    for (const [table, keys] of Object.entries(TABLE_KEYS)) {
      channel.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table,
          filter: table === 'couples' ? `id=eq.${coupleId}` : `couple_id=eq.${coupleId}`,
        },
        () => {
          for (const key of keys) {
            queryClient.invalidateQueries({ queryKey: [key] });
          }
        }
      );
    }
    channel.subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [coupleId, queryClient]);
}
