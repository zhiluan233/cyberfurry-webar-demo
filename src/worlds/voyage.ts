import { windflowerIsles } from './isles';
import { cloudTeahouse } from './garden';
import { auroraPeak } from './aurora';
import type { VoyageId } from '../map-catalog';
import { beaconBay } from './harbor';

export function buildVoyage(id: VoyageId, compact: boolean) {
  if (id === 'beacon-bay') return beaconBay(compact);
  if (id === 'aurora-peak') return auroraPeak(compact);
  if (id === 'cloud-teahouse') return cloudTeahouse(compact);
  return windflowerIsles(compact);
}
