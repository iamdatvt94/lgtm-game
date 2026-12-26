import { basketDiscount } from './basket-discount';
import { bookingOverlap } from './booking-overlap';
import { closestDepartures } from './closest-departures';
import { dayOfYear } from './day-of-year';
import { fewestBoxes } from './fewest-boxes';
import { fillOrder } from './fill-order';
import { invoicePaid } from './invoice-paid';
import { jobStart } from './job-start';
import { leaderboardPage } from './leaderboard-page';
import { locationCount } from './location-count';
import { maintenanceWindows } from './maintenance-windows';
import { nextSlot } from './next-slot';
import { permissionFlags } from './permission-flags';
import { quietHours } from './quiet-hours';
import { rateLimit } from './rate-limit';
import { roleTable } from './role-table';
import { seatMap } from './seat-map';
import { seatPricing } from './seat-pricing';
import { shippingFee } from './shipping-fee';
import { sortedInsert } from './sorted-insert';
import { splitBill } from './split-bill';
import type { Puzzle } from './types';
import { userSettings } from './user-settings';
import { worstDip } from './worst-dip';

/** Ordered roughly from easiest to hardest. */
export const puzzles: readonly Puzzle[] = [
  shippingFee,
  seatMap,
  jobStart,
  seatPricing,
  quietHours,
  bookingOverlap,
  closestDepartures,
  permissionFlags,
  nextSlot,
  locationCount,
  fillOrder,
  sortedInsert,
  userSettings,
  dayOfYear,
  splitBill,
  worstDip,
  leaderboardPage,
  basketDiscount,
  roleTable,
  invoicePaid,
  maintenanceWindows,
  rateLimit,
  fewestBoxes,
];
