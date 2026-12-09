import { provinceKey } from './data-schema';

import type {
  CostKey,
  LivingCost,
  Metadata,
  Profile,
  Region,
  UmkYear,
  UmpRecord,
} from './data-schema';

export type Location = Pick<Region, 'id' | 'name' | 'province'>;

export function createCatalog(
  umk: readonly UmkYear[],
  ump: readonly UmpRecord[],
  costs: readonly LivingCost[]
) {
  const annual = [...umk].sort((a, b) => b.year - a.year);
  const locations = new Map<string, Location>();
  const provinces = new Map<string, string>();
  for (const { regions } of annual) {
    for (const { id, name, province } of regions) {
      if (!locations.has(id)) locations.set(id, { id, name, province });
      if (!provinces.has(provinceKey(province))) provinces.set(provinceKey(province), province);
    }
  }
  for (const { province } of ump) {
    if (!provinces.has(provinceKey(province))) provinces.set(provinceKey(province), province);
  }
  const byName = (a: string, b: string) => a.localeCompare(b, 'id');
  return {
    umk: annual,
    ump,
    costs,
    locations,
    cities: [...locations.values()].sort((a, b) => byName(a.name, b.name)),
    provinces: [...provinces.values()].sort(byName),
    years: [...new Set([...annual.map(({ year }) => year), ...ump.map(({ year }) => year)])].sort(
      (a, b) => b - a
    ),
  };
}

export type Catalog = ReturnType<typeof createCatalog>;
export type WageReference = Metadata & {
  kind: 'local' | 'provincial';
  year: number;
  amount: number;
  location: string;
};

export function defaultReferenceYear(years: readonly number[], currentYear: number): number {
  if (years.includes(currentYear) || years.length === 0) return currentYear;
  return Math.max(...years.filter((year) => year < currentYear), Math.min(...years));
}

export function getWageReference(
  catalog: Catalog,
  year: number,
  regionId: string,
  manualProvince = ''
): WageReference | null {
  const region = catalog.umk
    .find((entry) => entry.year === year)
    ?.regions.find(({ id }) => id === regionId);
  if (region && region.minimumWage !== null && region.status !== 'unavailable') {
    const { minimumWage: amount, name: location, source, sourceDate, status } = region;
    return { kind: 'local', year, amount, location, source, sourceDate, status };
  }
  const province = region?.province ?? catalog.locations.get(regionId)?.province ?? manualProvince;
  const fallback = catalog.ump.find(
    (entry) => entry.year === year && provinceKey(entry.province) === provinceKey(province)
  );
  if (fallback && fallback.minimumWage !== null && fallback.status !== 'unavailable') {
    const { minimumWage: amount, province: location, source, sourceDate, status } = fallback;
    return { kind: 'provincial', year, amount, location, source, sourceDate, status };
  }
  return null;
}

export function getUmkTrend(catalog: Catalog, regionId: string) {
  const trend: (Metadata & {
    year: number;
    amount: number;
    change: number | null;
    previousYear: number | null;
  })[] = [];
  for (const { year, regions } of [...catalog.umk].reverse()) {
    const region = regions.find(({ id }) => id === regionId);
    if (!region || region.minimumWage === null || region.status === 'unavailable') continue;
    const previous = trend.at(-1);
    trend.push({
      year,
      amount: region.minimumWage,
      change: previous ? ((region.minimumWage - previous.amount) / previous.amount) * 100 : null,
      previousYear: previous?.year ?? null,
      source: region.source,
      sourceDate: region.sourceDate,
      status: region.status,
    });
  }
  return trend;
}

const profileFields = { budget: 'min', normal: 'median', comfortable: 'max' } as const;

export function getProfileCosts(catalog: Catalog, regionId: string, profile: Profile) {
  const entry = catalog.costs.find(({ id }) => id === regionId);
  const field = profileFields[profile];
  return {
    entry,
    values: {
      rent: entry?.rent[field] ?? null,
      food: entry?.food[field] ?? null,
      transport: entry?.transport[field] ?? null,
    } satisfies Record<CostKey, number | null>,
  };
}

export function getUmkWarnings(annual: readonly UmkYear[], limit = 25): string[] {
  const years = new Map(annual.map((entry) => [entry.year, entry]));
  return annual.flatMap(({ year, regions }) => {
    const previous = new Map(
      years.get(year - 1)?.regions.map(({ id, minimumWage }) => [id, minimumWage])
    );
    return regions.flatMap(({ id, name, minimumWage }) => {
      const prior = previous.get(id);
      if (prior == null || minimumWage === null) return [];
      const increase = ((minimumWage - prior) / prior) * 100;
      return increase > limit
        ? [`${name} (${id}) ${year - 1}-${year} naik ${increase.toFixed(2)}%.`]
        : [];
    });
  });
}
