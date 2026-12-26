import { basketDiscount } from './basket-discount';
import { bookingOverlap } from './booking-overlap';
import { fewestBoxes } from './fewest-boxes';
import { fillOrder } from './fill-order';
import { locationCount } from './location-count';
import { maintenanceWindows } from './maintenance-windows';
import { quietHours } from './quiet-hours';
import { rateLimit } from './rate-limit';
import { seatMap } from './seat-map';
import { shippingFee } from './shipping-fee';
import type { Puzzle } from './types';
import { worstDip } from './worst-dip';

/** Ordered roughly from easiest to hardest. */
export const puzzles: readonly Puzzle[] = [
  shippingFee,
  seatMap,
  quietHours,
  bookingOverlap,
  locationCount,
  fillOrder,
  worstDip,
  basketDiscount,
  maintenanceWindows,
  rateLimit,
  fewestBoxes,
];
