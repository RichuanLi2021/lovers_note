import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { PreferenceCategory, PreferenceNote } from '@/lib/types';

export const PREF_CATEGORIES: { key: PreferenceCategory; label: string; emoji: string }[] = [
  { key: 'likes', label: 'Likes', emoji: '💗' },
  { key: 'dislikes', label: 'Dislikes', emoji: '🙅' },
  { key: 'allergies', label: 'Allergies', emoji: '⚠️' },
  { key: 'hobbies', label: 'Hobbies', emoji: '🎨' },
  { key: 'idols', label: 'Idols', emoji: '🌟' },
  { key: 'songs', label: 'Songs', emoji: '🎵' },
  { key: 'other', label: 'Other', emoji: '📝' },
];

export function usePreferences(coupleId: string | undefined, aboutUser: string | undefined) {
  return useQuery({
    queryKey: ['preferences', coupleId, aboutUser],
    enabled: !!coupleId && !!aboutUser,
    queryFn: async (): Promise<PreferenceNote[]> => {
      const { data, error } = await supabase
        .from('preference_notes')
        .select('id, about_user, category, body, created_by, created_at')
        .eq('couple_id', coupleId!)
        .eq('about_user', aboutUser!)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as PreferenceNote[];
    },
  });
}

export function useAddPreference(coupleId: string | undefined, aboutUser: string | undefined) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { category: PreferenceCategory; body: string }) => {
      if (!coupleId || !session || !aboutUser) throw new Error('not paired');
      const { error } = await supabase.from('preference_notes').insert({
        couple_id: coupleId,
        about_user: aboutUser,
        category: input.category,
        body: input.body,
        created_by: session.user.id,
      });
      if (error) throw error;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['preferences', coupleId, aboutUser] }),
  });
}

export function useDeletePreference(coupleId: string | undefined, aboutUser: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (noteId: string) => {
      const { error } = await supabase.from('preference_notes').delete().eq('id', noteId);
      if (error) throw error;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['preferences', coupleId, aboutUser] }),
  });
}
