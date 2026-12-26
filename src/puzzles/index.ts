import { basketDiscount } from './basket-discount';
import { fewestBoxes } from './fewest-boxes';
import { invoicePaid } from './invoice-paid';
import { locationCount } from './location-count';
import { maintenanceWindows } from './maintenance-windows';
import { quietHours } from './quiet-hours';
import { rateLimit } from './rate-limit';
import { seatPricing } from './seat-pricing';
import { shippingFee } from './shipping-fee';
import { splitBill } from './split-bill';
import type { Puzzle } from './types';
import { worstDip } from './worst-dip';

/** Ordered roughly from easiest to hardest. */
export const puzzles: readonly Puzzle[] = [
  shippingFee,
  seatPricing,
  quietHours,
  locationCount,
  splitBill,
  worstDip,
  basketDiscount,
  invoicePaid,
  maintenanceWindows,
  rateLimit,
  fewestBoxes,
];
