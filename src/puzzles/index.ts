import { basketDiscount } from './basket-discount';
import { closestDepartures } from './closest-departures';
import { fewestBoxes } from './fewest-boxes';
import { leaderboardPage } from './leaderboard-page';
import { locationCount } from './location-count';
import { maintenanceWindows } from './maintenance-windows';
import { quietHours } from './quiet-hours';
import { rateLimit } from './rate-limit';
import { shippingFee } from './shipping-fee';
import { sortedInsert } from './sorted-insert';
import type { Puzzle } from './types';
import { worstDip } from './worst-dip';

/** Ordered roughly from easiest to hardest. */
export const puzzles: readonly Puzzle[] = [
  shippingFee,
  quietHours,
  closestDepartures,
  locationCount,
  sortedInsert,
  worstDip,
  leaderboardPage,
  basketDiscount,
  maintenanceWindows,
  rateLimit,
  fewestBoxes,
];
