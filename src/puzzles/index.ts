import { badgeInitials } from './badge-initials';
import { basketDiscount } from './basket-discount';
import { fewestBoxes } from './fewest-boxes';
import { locationCount } from './location-count';
import { maintenanceWindows } from './maintenance-windows';
import { matchCount } from './match-count';
import { quietHours } from './quiet-hours';
import { rateLimit } from './rate-limit';
import { shippingFee } from './shipping-fee';
import { tabCompletion } from './tab-completion';
import type { Puzzle } from './types';
import { worstDip } from './worst-dip';

/** Ordered roughly from easiest to hardest. */
export const puzzles: readonly Puzzle[] = [
  shippingFee,
  badgeInitials,
  quietHours,
  locationCount,
  matchCount,
  worstDip,
  tabCompletion,
  basketDiscount,
  maintenanceWindows,
  rateLimit,
  fewestBoxes,
];
