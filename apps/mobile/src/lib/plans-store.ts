import { create } from 'zustand';

import type { PlanCategory } from '@/constants/plans';

type PlansState = {
  /** The active Plans category — shared so the tab-bar icon can follow it. */
  category: PlanCategory | 'all';
  setCategory: (category: PlanCategory | 'all') => void;
};

export const usePlansStore = create<PlansState>((set) => ({
  category: 'all',
  setCategory: (category) => set({ category }),
}));
