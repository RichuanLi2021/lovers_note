import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/lib/types';

export function useMyProfile() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['profile', session?.user.id],
    enabled: !!session,
    queryFn: async (): Promise<Profile> => {
      const { data, error } = await supabase
        .from('users')
        .select('id, display_name, avatar_url, card_color, birthday')
        .eq('id', session!.user.id)
        .single();
      if (error) throw error;
      return data as Profile;
    },
  });
}

/** Pick + upload a profile photo (also refreshes the partner-visible copy). */
export function useSetAvatar() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<'set' | 'cancelled'> => {
      if (!session) throw new Error('not signed in');
      const { pickAndUploadAvatar } = await import('@/lib/avatar');
      const result = await pickAndUploadAvatar(session.user.id);
      return result === 'cancelled' ? 'cancelled' : 'set';
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['couple'] });
    },
  });
}

export function useSetBirthday() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (birthday: string) => {
      if (!session) throw new Error('not signed in');
      const { error } = await supabase
        .from('users')
        .update({ birthday })
        .eq('id', session.user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['couple'] });
    },
  });
}

export function useUpdateDisplayName() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (displayName: string) => {
      if (!session) throw new Error('not signed in');
      const { error } = await supabase
        .from('users')
        .update({ display_name: displayName })
        .eq('id', session.user.id);
      if (error) throw error;
      // Keep auth metadata in sync — the unpaired welcome header reads it.
      await supabase.auth.updateUser({ data: { display_name: displayName } });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['couple'] });
    },
  });
}

/** One card tint for the whole app (Me → Card color). */
export function useSetCardColor() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (colorKey: string) => {
      if (!session) throw new Error('not signed in');
      const { error } = await supabase
        .from('users')
        .update({ card_color: colorKey })
        .eq('id', session.user.id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profile'] }),
  });
}
