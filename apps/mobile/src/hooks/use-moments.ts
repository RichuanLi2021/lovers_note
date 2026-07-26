import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { uriToArrayBuffer } from '@/lib/storage';
import type { Moment, MomentReaction } from '@/lib/types';

export type MomentWithUrl = Moment & { url: string | null };

/** All ❤️ reactions on this couple's moments (both partners'). */
export function useMomentReactions(coupleId: string | undefined) {
  return useQuery({
    queryKey: ['reactions', coupleId],
    enabled: !!coupleId,
    queryFn: async (): Promise<MomentReaction[]> => {
      const { data, error } = await supabase
        .from('interactions')
        .select('id, user_id, target_id, kind, created_at')
        .eq('couple_id', coupleId!)
        .eq('target_type', 'moment')
        .eq('kind', 'reaction');
      if (error) throw error;
      return (data ?? []) as MomentReaction[];
    },
  });
}

/** Tap a moment to leave (or take back) a ❤️. */
export function useToggleMomentReaction(coupleId: string | undefined) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { momentId: string; reactions: MomentReaction[] }) => {
      if (!coupleId || !session) throw new Error('not paired');
      const mine = input.reactions.find(
        (r) => r.user_id === session.user.id && r.target_id === input.momentId
      );
      if (mine) {
        const { error } = await supabase
          .from('interactions')
          .delete()
          .eq('id', mine.id)
          .eq('kind', 'reaction');
        if (error) throw error;
      } else {
        // target_type and emoji are both required by the schema
        // (interactions has a NOT NULL target_type and a reaction→emoji check).
        const { error } = await supabase.from('interactions').insert({
          couple_id: coupleId,
          user_id: session.user.id,
          target_type: 'moment',
          target_id: input.momentId,
          kind: 'reaction',
          emoji: '❤️',
        });
        if (error) throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reactions', coupleId] }),
  });
}

export function useMoments(coupleId: string | undefined) {
  return useQuery({
    queryKey: ['moments', coupleId],
    enabled: !!coupleId,
    queryFn: async (): Promise<MomentWithUrl[]> => {
      const { data, error } = await supabase
        .from('moments')
        .select('id, uploader_id, media_type, storage_path, caption, created_at')
        .eq('couple_id', coupleId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      const moments = (data ?? []) as Moment[];
      if (moments.length === 0) return [];

      // Private bucket: hand the UI short-lived signed URLs.
      const { data: signed, error: signError } = await supabase.storage
        .from('moments')
        .createSignedUrls(
          moments.map((m) => m.storage_path),
          60 * 60
        );
      if (signError) throw signError;
      const urlByPath = new Map(
        (signed ?? []).map((s, i) => {
          const path = moments[i].storage_path;
          const url = s?.signedUrl || supabase.storage.from('moments').getPublicUrl(path).data.publicUrl;
          return [path, url];
        })
      );
      return moments.map((m) => ({ ...m, url: urlByPath.get(m.storage_path) ?? null }));
    },
  });
}

/** Opens the photo library, then uploads the pick into the couple's vault. */
export function useUploadMoment(coupleId: string | undefined) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<'uploaded' | 'cancelled'> => {
      if (!coupleId || !session) throw new Error('not paired');

      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        base64: true,
      });
      if (picked.canceled) return 'cancelled';
      const asset = picked.assets[0];

      const arrayBuffer = await uriToArrayBuffer(asset.uri, asset.base64);
      const ext = (asset.mimeType?.split('/')[1] ?? 'jpg').replace('jpeg', 'jpg');
      const path = `${coupleId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('moments')
        .upload(path, arrayBuffer, { contentType: asset.mimeType ?? 'image/jpeg' });
      if (uploadError) throw uploadError;

      const { error } = await supabase.from('moments').insert({
        couple_id: coupleId,
        uploader_id: session.user.id,
        media_type: 'photo',
        storage_path: path,
      });
      if (error) throw error;
      return 'uploaded';
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['moments', coupleId] }),
  });
}

export function useDeleteMoment(coupleId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (moment: Moment) => {
      const { error } = await supabase.from('moments').delete().eq('id', moment.id);
      if (error) throw error;
      await supabase.storage.from('moments').remove([moment.storage_path]);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['moments', coupleId] }),
  });
}
