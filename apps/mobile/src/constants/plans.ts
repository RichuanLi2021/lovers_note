/** Google-Maps-style plan categories — the Plans screen filters by these. */
export type PlanCategory = 'food' | 'togo' | 'shopping' | 'groceries';

export const PLAN_CATEGORIES: { key: PlanCategory; label: string; icon: string }[] = [
  { key: 'food', label: 'Food & Drink', icon: '🍜' },
  { key: 'togo', label: 'Places to go', icon: '📍' },
  { key: 'shopping', label: 'Shopping', icon: '🛍️' },
  { key: 'groceries', label: 'Groceries', icon: '🛒' },
];

export function planCategoryLabel(key: string | undefined): string {
  return PLAN_CATEGORIES.find((c) => c.key === key)?.label ?? 'Places to go';
}
