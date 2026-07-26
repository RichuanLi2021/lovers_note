import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { uriToArrayBuffer } from '@/lib/storage';
import type { Couple, CoupleMode, Invite, Milestone } from '@/lib/types';

const COUPLE_SELECT =
  'id, status, mode, anniversary, started_at, last_chapter_at, cooldown_days, disconnect_initiator, background_path, milestone_target, ' +
  'couple_members(user_id, users(id, display_name, avatar_url, birthday))';

/**
 * The caller's live couple (active or last_chapter), or null when unpaired.
 * RLS guarantees only the caller's own couple rows are visible.
 */
export function useCouple(options?: { poll?: boolean }) {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['couple', session?.user.id],
    enabled: !!session,
    refetchInterval: options?.poll ? 4000 : false,
    queryFn: async (): Promise<Couple | null> => {
      const { data, error } = await supabase
        .from('couples')
        .select(COUPLE_SELECT)
        .in('status', ['active', 'last_chapter'])
        .maybeSingle();
      if (error) throw error;
      const couple = data as unknown as Couple | null;
      if (couple?.background_path) {
        const { data: signed } = await supabase.storage
          .from('moments')
          .createSignedUrl(couple.background_path, 3600);
        couple.background_url = signed?.signedUrl || supabase.storage.from('moments').getPublicUrl(couple.background_path).data.publicUrl;
      }
      return couple;
    },
  });
}

/** Pick a photo and make it the couple's shared Zone background. */
export function useSetZoneBackground(coupleId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<'set' | 'cancelled'> => {
      if (!coupleId) throw new Error('not paired');
      const ImagePicker = await import('expo-image-picker');
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        base64: true,
      });
      if (picked.canceled) return 'cancelled';
      const asset = picked.assets[0];

      const arrayBuffer = await uriToArrayBuffer(asset.uri, asset.base64);
      const ext = (asset.mimeType?.split('/')[1] ?? 'jpg').replace('jpeg', 'jpg');
      const path = `${coupleId}/zone-bg-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('moments')
        .upload(path, arrayBuffer, { contentType: asset.mimeType ?? 'image/jpeg' });
      if (uploadError) throw uploadError;

      const { error } = await supabase.rpc('set_zone_background', { p_path: path });
      if (error) throw error;
      return 'set';
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['couple'] }),
  });
}

export function useCreateInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mode: CoupleMode): Promise<Invite> => {
      const { data, error } = await supabase.rpc('create_invite', { p_mode: mode });
      if (error) throw error;
      return data as Invite;
    },
    // Creating an invite now creates the solo space too.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['couple'] }),
  });
}

/** The inviter's newest still-open invite (for the solo-space share block). */
export function useOpenInvite(enabled: boolean) {
  return useQuery({
    queryKey: ['open-invite'],
    enabled,
    queryFn: async (): Promise<Invite | null> => {
      const { data, error } = await supabase
        .from('invites')
        .select('id, code, proposed_mode, expires_at')
        .is('claimed_by', null)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as Invite | null;
    },
  });
}

export function useClaimInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (code: string): Promise<string> => {
      const { data, error } = await supabase.rpc('claim_invite', { p_code: code });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['couple'] }),
  });
}

export function useSetAnniversary() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (date: string): Promise<void> => {
      const { error } = await supabase.rpc('set_anniversary', { p_date: date });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['couple'] }),
  });
}

export type CheckinResult = { streak: number; awarded: string[] } | null;

/**
 * 打卡 — records today's presence and awards any due badges (flame streaks,
 * time-together ladder, the couple's custom target). Called on Zone mount.
 */
export function useCheckin(coupleId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<CheckinResult> => {
      const { data, error } = await supabase.rpc('record_checkin');
      if (error) throw error;
      return (data ?? null) as CheckinResult;
    },
    onSuccess: (result) => {
      if (result?.awarded?.length) {
        queryClient.invalidateQueries({ queryKey: ['milestones', coupleId] });
      }
    },
  });
}

/** Set (or clear with null) the couple's own next-milestone day target. */
export function useSetMilestoneTarget() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (days: number | null): Promise<void> => {
      const { error } = await supabase.rpc('set_milestone_target', { p_days: days });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['couple'] }),
  });
}

export function useMilestones(coupleId: string | undefined) {
  return useQuery({
    queryKey: ['milestones', coupleId],
    enabled: !!coupleId,
    queryFn: async (): Promise<Milestone[]> => {
      const { data, error } = await supabase
        .from('milestones')
        .select('id, badge_key, awarded_at, seen_by')
        .eq('couple_id', coupleId!)
        .order('awarded_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Milestone[];
    },
  });
}

/** Record that the current user has celebrated a milestone. */
export function useMarkMilestoneSeen(coupleId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (milestone: Milestone) => {
      const { session } = (await supabase.auth.getSession()).data;
      const userId = session?.user.id;
      if (!userId || milestone.seen_by.includes(userId)) return;
      const { error } = await supabase
        .from('milestones')
        .update({ seen_by: [...milestone.seen_by, userId] })
        .eq('id', milestone.id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['milestones', coupleId] }),
  });
}

export function useInitiateEndOfStory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (cooldownDays: number): Promise<void> => {
      const { error } = await supabase.rpc('initiate_end_of_story', {
        p_cooldown_days: cooldownDays,
      });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['couple'] }),
  });
}

export function useWithdrawEndOfStory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<void> => {
      const { error } = await supabase.rpc('withdraw_end_of_story');
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['couple'] }),
  });
}
