import { useMutation } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

export type DateSuggestion = {
  title: string;
  place: string;
  why: string;
  budget: string;
};

/** Asks the date-planner Edge Function for 3 ideas grounded in the couple's data. */
export function useDatePlanner() {
  return useMutation({
    mutationFn: async (ask: string): Promise<DateSuggestion[]> => {
      const { data, error } = await supabase.functions.invoke('date-planner', {
        body: { ask },
      });
      if (error) {
        const status = (error as { context?: { status?: number } }).context?.status;
        if (status === 503) {
          throw new Error(
            'The AI planner needs an Anthropic API key on the server — run: supabase secrets set ANTHROPIC_API_KEY=…'
          );
        }
        throw new Error('The planner is unavailable right now — try again in a moment.');
      }
      return (data?.suggestions ?? []) as DateSuggestion[];
    },
  });
}
