import type { ColorValue } from 'react-native';

import { BagIcon, CartIcon, FoodIcon, GridIcon, PlanIcon } from '@/components/icons';

type Props = {
  /** A PlanCategory key, 'all', or undefined (falls back to the Plans mark). */
  category: string | undefined;
  color: ColorValue;
  size?: number;
  strokeWidth?: number;
};

/**
 * One line-icon per plan category, in the same stroke style as the tab bar —
 * shared by the nav bar, the Plans dropdown, and the plan detail screen so a
 * category always looks the same wherever it appears.
 */
export function PlanCategoryIcon({ category, color, size = 20, strokeWidth = 1.6 }: Props) {
  switch (category) {
    case 'all':
      return <GridIcon color={color} size={size} strokeWidth={strokeWidth} />;
    case 'food':
      return <FoodIcon color={color} size={size} strokeWidth={strokeWidth} />;
    case 'shopping':
      return <BagIcon color={color} size={size} strokeWidth={strokeWidth} />;
    case 'groceries':
      return <CartIcon color={color} size={size} strokeWidth={strokeWidth} />;
    default:
      // 'togo' and anything unknown use the Plans calendar.
      return <PlanIcon color={color} size={size} strokeWidth={strokeWidth} />;
  }
}
