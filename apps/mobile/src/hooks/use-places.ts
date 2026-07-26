import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { uriToArrayBuffer } from '@/lib/storage';
import type { CouplePlace, PlaceNote, PlaceStatus, PlaceVisit, Review } from '@/lib/types';

function todayISO(): string {
  const today = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
}

const COUPLE_PLACE_SELECT =
  'id, status, private_note, visited_at, visit_count, planned_for, address, proposed_by, position, photo_path, plan_category, created_at, ' +
  'places(id, name, category, is_custom)';

export type TopPlace = {
  place_id: string;
  name: string;
  category: string | null;
  avg_hearts: number;
  couple_count: number;
  saved: boolean;
};

/** Community best-of: aggregate hearts across all couples (no identities). */
export function useTopPlaces(enabled: boolean) {
  return useQuery({
    queryKey: ['top-places'],
    enabled,
    queryFn: async (): Promise<TopPlace[]> => {
      const { data, error } = await supabase.rpc('top_places', { p_limit: 20 });
      if (error) throw error;
      return (data ?? []) as TopPlace[];
    },
  });
}

/** Save a community place straight onto our Want-to-go list. */
export function useSaveTopPlace(coupleId: string | undefined) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (placeId: string) => {
      if (!coupleId || !session) throw new Error('not paired');
      const { error } = await supabase.from('couple_places').upsert(
        {
          couple_id: coupleId,
          place_id: placeId,
          created_by: session.user.id,
          status: 'want_to_go',
        },
        { onConflict: 'couple_id,place_id', ignoreDuplicates: true }
      );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['places', coupleId] });
      queryClient.invalidateQueries({ queryKey: ['top-places'] });
    },
  });
}

/** Reclassify a plan into one of the four Google-Maps-style categories. */
export function useSetPlanCategory(coupleId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { couplePlaceId: string; category: string }) => {
      const { error } = await supabase
        .from('couple_places')
        .update({ plan_category: input.category })
        .eq('id', input.couplePlaceId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['places', coupleId] }),
  });
}

export function usePlaces(coupleId: string | undefined) {
  return useQuery({
    queryKey: ['places', coupleId],
    enabled: !!coupleId,
    queryFn: async (): Promise<CouplePlace[]> => {
      const { data, error } = await supabase
        .from('couple_places')
        .select(COUPLE_PLACE_SELECT)
        .eq('couple_id', coupleId!)
        .order('position', { ascending: true })
        .order('created_at', { ascending: false });
      if (error) throw error;
      const entries = (data ?? []) as unknown as CouplePlace[];

      const paths = entries.filter((e) => e.photo_path).map((e) => e.photo_path!);
      if (paths.length === 0) return entries;
      const { data: signed } = await supabase.storage.from('moments').createSignedUrls(paths, 3600);
      const urlByPath = new Map(
        (signed ?? []).map((s, i) => {
          const path = paths[i];
          const url = s?.signedUrl || supabase.storage.from('moments').getPublicUrl(path).data.publicUrl;
          return [path, url];
        })
      );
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

export type AddPlaceResult = { id: string; existed: boolean };

/**
 * Creates the place and returns the couple_places id (for navigation).
 * Duplicate guard: if the couple already has a place with this name
 * (case-insensitive, any tab), no twin is created — the existing entry
 * is returned instead, so a revisited place keeps its single card.
 */
export function useAddPlace(coupleId: string | undefined) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      name: string;
      category?: string;
      /** Plan category inherited from the active Plans filter at add time. */
      planCategory?: string;
    }): Promise<AddPlaceResult> => {
      if (!coupleId || !session) throw new Error('not paired');
      const trimmed = input.name.trim();

      // ilike with escaped wildcards = exact match, case-insensitive.
      const pattern = trimmed.replace(/([%_\\])/g, '\\$1');
      const { data: existing, error: findError } = await supabase
        .from('couple_places')
        .select('id, places!inner(name)')
        .ilike('places.name', pattern)
        .limit(1);
      if (findError) throw findError;
      if (existing && existing.length > 0) {
        return { id: existing[0].id, existed: true };
      }

      const { data: place, error } = await supabase
        .from('places')
        .insert({
          name: trimmed,
          category: input.category ?? null,
          is_custom: true,
          created_by: session.user.id,
        })
        .select('id')
        .single();
      if (error) throw error;
      const { data: link, error: linkError } = await supabase
        .from('couple_places')
        .insert({
          couple_id: coupleId,
          place_id: place.id,
          created_by: session.user.id,
          plan_category: input.planCategory ?? 'togo',
        })
        .select('id')
        .single();
      if (linkError) throw linkError;
      return { id: link.id, existed: false };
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

/** The full visit history of a place, most recent first. */
export function usePlaceVisits(coupleId: string | undefined, couplePlaceId: string | undefined) {
  return useQuery({
    queryKey: ['place-visits', coupleId, couplePlaceId],
    enabled: !!coupleId && !!couplePlaceId,
    queryFn: async (): Promise<PlaceVisit[]> => {
      const { data, error } = await supabase
        .from('place_visits')
        .select('id, couple_place_id, visited_on, recorded_by, created_at')
        .eq('couple_place_id', couplePlaceId!)
        .order('visited_on', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as PlaceVisit[];
    },
  });
}

/**
 * Record a visit ("Been here? Yes"): appends to the visit log and bumps the
 * denormalized count/date. An open proposal or confirmed plan keeps its
 * status — you can revisit a place without cancelling anything. A completed
 * confirmed plan (visited on or after its date) is closed out; a wish simply
 * becomes "been there".
 */
export function useRecordVisit(coupleId: string | undefined) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (entry: CouplePlace) => {
      if (!coupleId || !session) throw new Error('not paired');
      const iso = todayISO();

      const { error: logError } = await supabase.from('place_visits').insert({
        couple_id: coupleId,
        couple_place_id: entry.id,
        visited_on: iso,
        recorded_by: session.user.id,
      });
      if (logError) throw logError;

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
    onSuccess: (_, entry) => {
      queryClient.invalidateQueries({ queryKey: ['places', coupleId] });
      queryClient.invalidateQueries({ queryKey: ['place-visits', coupleId, entry.id] });
    },
  });
}

/**
 * Undo a mistaken "Yes, we did": removes that log row and recomputes the
 * denormalized fields. If no visits remain, a resting "been there" place
 * returns to the wish list (open proposals/plans are untouched).
 */
export function useUndoVisit(coupleId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { entry: CouplePlace; visitId: string }) => {
      const { error: deleteError } = await supabase
        .from('place_visits')
        .delete()
        .eq('id', input.visitId);
      if (deleteError) throw deleteError;

      const { data: remaining, error: fetchError } = await supabase
        .from('place_visits')
        .select('visited_on')
        .eq('couple_place_id', input.entry.id)
        .order('visited_on', { ascending: false })
        .limit(1);
      if (fetchError) throw fetchError;

      const count = Math.max(0, input.entry.visit_count - 1);
      const patch: Record<string, unknown> = {
        visit_count: count,
        visited_at: remaining?.[0]?.visited_on ?? null,
      };
      if (count === 0 && input.entry.status === 'been_there') {
        patch.status = 'want_to_go';
      }
      const { error } = await supabase
        .from('couple_places')
        .update(patch)
        .eq('id', input.entry.id);
      if (error) throw error;
    },
    onSuccess: (_, input) => {
      queryClient.invalidateQueries({ queryKey: ['places', coupleId] });
      queryClient.invalidateQueries({ queryKey: ['place-visits', coupleId, input.entry.id] });
    },
  });
}

/** Remove a place from the couple's list entirely, whatever its status. */
export function useDeletePlace(coupleId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (entry: CouplePlace) => {
      const { error } = await supabase.from('couple_places').delete().eq('id', entry.id);
      if (error) throw error;
      if (entry.photo_path) {
        // Best-effort cleanup; the entry is already gone.
        await supabase.storage.from('moments').remove([entry.photo_path]);
      }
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
        base64: true,
      });
      if (picked.canceled) return 'cancelled';
      const asset = picked.assets[0];

      const arrayBuffer = await uriToArrayBuffer(asset.uri, asset.base64);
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
