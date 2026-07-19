import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Moment } from '@/lib/types';

export type MomentWithUrl = Moment & { url: string | null };

export function useMoments(coupleId: string | undefined) {
  return useQuery({
    queryKey: ['moments', coupleId],
    enabled: !!coupleId,
    queryFn: async (): Promise<MomentWithUrl[]> => {
      const { data, error } = await supabase
        .from('moments')
        .select('id, uploader_id, media_type, storage_path, caption, created_at')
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
      const urlByPath = new Map(signed.map((s) => [s.path, s.signedUrl]));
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
      });
      if (picked.canceled) return 'cancelled';
      const asset = picked.assets[0];

      const arrayBuffer = await fetch(asset.uri).then((r) => r.arrayBuffer());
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
