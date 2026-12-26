import { basketDiscount } from './basket-discount';
import { fewestBoxes } from './fewest-boxes';
import { locationCount } from './location-count';
import { maintenanceWindows } from './maintenance-windows';
import { permissionFlags } from './permission-flags';
import { quietHours } from './quiet-hours';
import { rateLimit } from './rate-limit';
import { roleTable } from './role-table';
import { shippingFee } from './shipping-fee';
import type { Puzzle } from './types';
import { userSettings } from './user-settings';
import { worstDip } from './worst-dip';

/** Ordered roughly from easiest to hardest. */
export const puzzles: readonly Puzzle[] = [
  shippingFee,
  quietHours,
  permissionFlags,
  locationCount,
  userSettings,
  worstDip,
  basketDiscount,
  roleTable,
  maintenanceWindows,
  rateLimit,
  fewestBoxes,
];
