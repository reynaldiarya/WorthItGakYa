import livingCosts from '../data/living-costs.json';
import ump from '../data/ump.json';
import { createCatalog } from './data';
import { livingCostsSchema, umkSchema, umpSchema } from './data-schema';

const umkFiles = import.meta.glob('../data/umk/*.json', { eager: true, import: 'default' });

export const catalog = createCatalog(
  Object.values(umkFiles).map((file) => umkSchema.parse(file)),
  umpSchema.parse(ump),
  livingCostsSchema.parse(livingCosts)
);
