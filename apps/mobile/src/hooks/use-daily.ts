import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

export type DailyState = {
  date: string;
  question_id: number;
  prompt: string;
  my_answer: string | null;
  partner_answered: boolean;
  /** Present only once BOTH have answered — the locked reveal. */
  partner_answer: string | null;
  streak: number;
};

export function useDailyState(coupleId: string | undefined) {
  return useQuery({
    queryKey: ['daily', coupleId],
    enabled: !!coupleId,
    queryFn: async (): Promise<DailyState | null> => {
      const { data, error } = await supabase.rpc('get_daily_state');
      if (error) throw error;
      return (data ?? null) as DailyState | null;
    },
  });
}

export function useAnswerDaily(coupleId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: string): Promise<DailyState> => {
      const { data, error } = await supabase.rpc('answer_daily', { p_body: body });
      if (error) throw error;
      return data as DailyState;
    },
    onSuccess: (state) => {
      queryClient.setQueryData(['daily', coupleId], state);
    },
  });
}
