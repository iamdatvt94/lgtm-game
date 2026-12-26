import { basketDiscount } from './basket-discount';
import { dayOfYear } from './day-of-year';
import { fewestBoxes } from './fewest-boxes';
import { jobStart } from './job-start';
import { locationCount } from './location-count';
import { maintenanceWindows } from './maintenance-windows';
import { nextSlot } from './next-slot';
import { quietHours } from './quiet-hours';
import { rateLimit } from './rate-limit';
import { shippingFee } from './shipping-fee';
import type { Puzzle } from './types';
import { worstDip } from './worst-dip';

/** Ordered roughly from easiest to hardest. */
export const puzzles: readonly Puzzle[] = [
  shippingFee,
  jobStart,
  quietHours,
  nextSlot,
  locationCount,
  dayOfYear,
  worstDip,
  basketDiscount,
  maintenanceWindows,
  rateLimit,
  fewestBoxes,
];
