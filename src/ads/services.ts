import type { AdService } from './AdService';
import { NoopAdService } from './NoopAdService';

/** Swap NoopAdService for a Poki / CrazyGames implementation of AdService. */
export const services: { ads: AdService } = {
  ads: new NoopAdService(),
};
