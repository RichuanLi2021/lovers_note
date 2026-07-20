import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { CouplePlace, PlaceNote, PlaceStatus, Review } from '@/lib/types';

const COUPLE_PLACE_SELECT =
  'id, status, private_note, visited_at, visit_count, planned_for, address, proposed_by, position, photo_path, created_at, ' +
  'places(id, name, category, is_custom)';

export function usePlaces(coupleId: string | undefined) {
  return useQuery({
    queryKey: ['places', coupleId],
    enabled: !!coupleId,
    queryFn: async (): Promise<CouplePlace[]> => {
      const { data, error } = await supabase
        .from('couple_places')
        .select(COUPLE_PLACE_SELECT)
        .order('position', { ascending: true })
        .order('created_at', { ascending: false });
      if (error) throw error;
      const entries = (data ?? []) as unknown as CouplePlace[];

      const paths = entries.filter((e) => e.photo_path).map((e) => e.photo_path!) ;
      if (paths.length === 0) return entries;
      const { data: signed } = await supabase.storage.from('moments').createSignedUrls(paths, 3600);
      const urlByPath = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
      return entries.map((e) => ({
        ...e,
        photo_url: e.photo_path ? (urlByPath.get(e.photo_path) ?? null) : null,
      }));
    },
  });
}

export function useCouplePlace(coupleId: string | undefined, couplePlaceId: string) {
  const places = usePlaces(coupleId);
  return {
    ...places,
    data: places.data?.find((entry) => entry.id === couplePlaceId),
  };
}

export function useAddPlace(coupleId: string | undefined) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { name: string; category?: string }) => {
      if (!coupleId || !session) throw new Error('not paired');
      const { data: place, error } = await supabase
        .from('places')
        .insert({
          name: input.name,
          category: input.category ?? null,
          is_custom: true,
          created_by: session.user.id,
        })
        .select('id')
        .single();
      if (error) throw error;
      const { error: linkError } = await supabase.from('couple_places').insert({
        couple_id: coupleId,
        place_id: place.id,
        created_by: session.user.id,
      });
      if (linkError) throw linkError;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['places', coupleId] }),
  });
}

export function useSetPlaceStatus(coupleId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { couplePlaceId: string; status: PlaceStatus }) => {
      const { error } = await supabase
        .from('couple_places')
        .update({
          status: input.status,
          visited_at: input.status === 'been_there' ? new Date().toISOString().slice(0, 10) : null,
          ...(input.status !== 'planned' && input.status !== 'pending'
            ? { planned_for: null, proposed_by: null }
            : {}),
        })
        .eq('id', input.couplePlaceId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['places', coupleId] }),
  });
}

/**
 * Propose a plan: the place goes to 'pending' until the partner confirms.
 * The proposer is recorded so the app knows whose confirmation is missing.
 */
export function useProposePlan(coupleId: string | undefined) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      couplePlaceId: string;
      date: string | null;
      address: string | null;
    }) => {
      if (!session) throw new Error('not signed in');
      // Visit history (visit_count / visited_at) is untouched: proposing a
      // revisit must not erase where you've already been.
      const { error } = await supabase
        .from('couple_places')
        .update({
          status: 'pending',
          planned_for: input.date,
          address: input.address,
          proposed_by: session.user.id,
        })
        .eq('id', input.couplePlaceId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['places', coupleId] }),
  });
}

/**
 * Record a visit ("Been here? Yes"): bumps the count and the last-visit date.
 * An open proposal or confirmed plan keeps its status — you can revisit a
 * place without cancelling anything. A completed confirmed plan (visited on or
 * after its date) is closed out; a wish simply becomes "been there".
 */
export function useRecordVisit(coupleId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (entry: CouplePlace) => {
      const today = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const iso = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

      const completesPlan =
        entry.status === 'planned' && (!entry.planned_for || entry.planned_for <= iso);
      const patch: Record<string, unknown> = {
        visit_count: entry.visit_count + 1,
        visited_at: iso,
      };
      if (entry.status === 'want_to_go' || completesPlan) {
        patch.status = 'been_there';
        patch.planned_for = null;
        patch.proposed_by = null;
      }
      const { error } = await supabase.from('couple_places').update(patch).eq('id', entry.id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['places', coupleId] }),
  });
}

/** The partner accepts a pending plan — it becomes a real Planned date. */
export function useConfirmPlan(coupleId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (couplePlaceId: string) => {
      const { error } = await supabase
        .from('couple_places')
        .update({ status: 'planned' })
        .eq('id', couplePlaceId)
        .eq('status', 'pending');
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['places', coupleId] }),
  });
}

/** Edit date/address on a pending or planned entry (either partner may). */
export function useUpdatePlanDetails(coupleId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      couplePlaceId: string;
      date?: string | null;
      address?: string | null;
    }) => {
      const patch: Record<string, string | null> = {};
      if ('date' in input) patch.planned_for = input.date ?? null;
      if ('address' in input) patch.address = input.address ?? null;
      const { error } = await supabase
        .from('couple_places')
        .update(patch)
        .eq('id', input.couplePlaceId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['places', coupleId] }),
  });
}

/** Persist a drag-reorder: positions become the new list indexes. */
export function useReorderPlaces(coupleId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (orderedIds: string[]) => {
      await Promise.all(
        orderedIds.map((id, index) =>
          supabase
            .from('couple_places')
            .update({ position: index })
            .eq('id', id)
            .then(({ error }) => {
              if (error) throw error;
            })
        )
      );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['places', coupleId] }),
  });
}

/** Pick a photo and make it the card background for this place. */
export function useSetPlacePhoto(coupleId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (couplePlaceId: string): Promise<'set' | 'cancelled'> => {
      if (!coupleId) throw new Error('not paired');
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
      });
      if (picked.canceled) return 'cancelled';
      const asset = picked.assets[0];

      const arrayBuffer = await fetch(asset.uri).then((r) => r.arrayBuffer());
      const ext = (asset.mimeType?.split('/')[1] ?? 'jpg').replace('jpeg', 'jpg');
      const path = `${coupleId}/places/${couplePlaceId}-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('moments')
        .upload(path, arrayBuffer, { contentType: asset.mimeType ?? 'image/jpeg' });
      if (uploadError) throw uploadError;

      const { error } = await supabase
        .from('couple_places')
        .update({ photo_path: path })
        .eq('id', couplePlaceId);
      if (error) throw error;
      return 'set';
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['places', coupleId] }),
  });
}

/** All of this couple's own reviews, for showing/editing heart ratings. */
export function useCoupleReviews(coupleId: string | undefined) {
  return useQuery({
    queryKey: ['reviews', coupleId],
    enabled: !!coupleId,
    queryFn: async (): Promise<Review[]> => {
      const { data, error } = await supabase
        .from('reviews')
        .select('id, place_id, user_id, stars')
        .eq('couple_id', coupleId!);
      if (error) throw error;
      return (data ?? []) as Review[];
    },
  });
}

export function useRatePlace(coupleId: string | undefined) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { placeId: string; stars: number }) => {
      if (!coupleId || !session) throw new Error('not paired');
      const { error } = await supabase.from('reviews').upsert(
        {
          place_id: input.placeId,
          couple_id: coupleId,
          user_id: session.user.id,
          stars: input.stars,
        },
        { onConflict: 'place_id,user_id' }
      );
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reviews', coupleId] }),
  });
}

/** The couple-private note thread on a place (interactions table). */
export function usePlaceNotes(coupleId: string | undefined, placeId: string | undefined) {
  return useQuery({
    queryKey: ['place-notes', coupleId, placeId],
    enabled: !!coupleId && !!placeId,
    queryFn: async (): Promise<PlaceNote[]> => {
      const { data, error } = await supabase
        .from('interactions')
        .select('id, user_id, body, created_at')
        .eq('target_type', 'place')
        .eq('target_id', placeId!)
        .eq('kind', 'comment')
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as PlaceNote[];
    },
  });
}

export function useAddPlaceNote(coupleId: string | undefined, placeId: string | undefined) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: string) => {
      if (!coupleId || !session || !placeId) throw new Error('not paired');
      const { error } = await supabase.from('interactions').insert({
        couple_id: coupleId,
        target_type: 'place',
        target_id: placeId,
        user_id: session.user.id,
        kind: 'comment',
        body,
      });
      if (error) throw error;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['place-notes', coupleId, placeId] }),
  });
}
