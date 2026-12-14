import { z } from 'zod';

import { profiles, yearSchema } from './data-schema';
import { getProfileCosts, getWageReference } from './data';
import { criterionTypes } from './saw';

import type { Catalog } from './data';
import type { Thresholds } from './saw';

export const manualLocation = 'manual';
export const minOffers = 2;
export const maxOffers = 5;
export const expenseFields = [
  { key: 'rent', label: 'Kos', fromProfile: true },
  { key: 'food', label: 'Makan', fromProfile: true },
  { key: 'transport', label: 'Transport', fromProfile: true },
  { key: 'homeTrips', label: 'Pulang kampung', fromProfile: false },
  { key: 'other', label: 'Biaya lain-lain', fromProfile: false },
] as const;

const draftNumber = z.string();
const offerSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  regionId: z.string(),
  manualCity: z.string(),
  manualProvince: z.string(),
  year: yearSchema,
  manualWage: draftNumber,
  salary: draftNumber,
  allowance: draftNumber,
  workDays: draftNumber.default('5'),
  workHours: draftNumber.default('40'),
  profile: z.enum(profiles),
  expenses: z.object({
    rent: draftNumber,
    food: draftNumber,
    transport: draftNumber,
    homeTrips: draftNumber,
    other: draftNumber,
  }),
  values: z.record(z.string(), draftNumber),
});

const criterionSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  type: z.enum(criterionTypes),
  unit: z.string(),
  weight: draftNumber,
  kind: z.enum(['remaining', 'workDays', 'workHours', 'rating', 'number']),
});

export const isAutomaticCriterion = (kind: Criterion['kind']) =>
  kind === 'remaining' || kind === 'workDays' || kind === 'workHours';

const uniqueIds = (items: { id: string }[]) =>
  new Set(items.map(({ id }) => id)).size === items.length;
export const decisionSchema = z.object({
  offers: z.array(offerSchema).min(minOffers).max(maxOffers).refine(uniqueIds),
  criteria: z.array(criterionSchema).min(1).refine(uniqueIds),
  thresholds: z.object({ consider: draftNumber, take: draftNumber }),
  step: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  activeOffer: z.string(),
});

export type Offer = z.infer<typeof offerSchema>;
export type Criterion = z.infer<typeof criterionSchema>;
export type Decision = z.infer<typeof decisionSchema>;
export type Step = Decision['step'];
export type Errors = Record<string, string>;

export const defaultCriteria: readonly Criterion[] = [
  {
    id: 'remaining',
    name: 'Sisa uang bulanan',
    type: 'benefit',
    unit: 'Rp',
    weight: '30',
    kind: 'remaining',
  },
  {
    id: 'workHours',
    name: 'Jam kerja per minggu',
    type: 'cost',
    unit: 'jam/minggu',
    weight: '10',
    kind: 'workHours',
  },
  {
    id: 'workDays',
    name: 'Hari kerja per minggu',
    type: 'cost',
    unit: 'hari/minggu',
    weight: '10',
    kind: 'workDays',
  },
  {
    id: 'career',
    name: 'Jenjang karier / peluang belajar',
    type: 'benefit',
    unit: 'skala 1-5',
    weight: '15',
    kind: 'rating',
  },
  {
    id: 'balance',
    name: 'Work-life balance',
    type: 'benefit',
    unit: 'skala 1-5',
    weight: '10',
    kind: 'rating',
  },
  {
    id: 'stability',
    name: 'Stabilitas perusahaan',
    type: 'benefit',
    unit: 'skala 1-5',
    weight: '10',
    kind: 'rating',
  },
  {
    id: 'benefits',
    name: 'Benefit non-gaji',
    type: 'benefit',
    unit: 'skala 1-5',
    weight: '10',
    kind: 'rating',
  },
  {
    id: 'travel',
    name: 'Waktu tempuh ke keluarga',
    type: 'cost',
    unit: 'menit',
    weight: '5',
    kind: 'number',
  },
];

export const weeksPerMonth = 52 / 12;

export function newOffer(id: string, year: number): Offer {
  return {
    id,
    year,
    name: '',
    regionId: '',
    manualCity: '',
    manualProvince: '',
    manualWage: '',
    salary: '',
    allowance: '',
    workDays: '5',
    workHours: '40',
    profile: 'normal',
    expenses: { rent: '', food: '', transport: '', homeTrips: '', other: '' },
    values: {},
  };
}

export function newCriterion(id: string): Criterion {
  return { id, name: '', type: 'benefit', unit: 'poin', weight: '10', kind: 'number' };
}

export function newDecision(year: number): Decision {
  const offers = [newOffer('a1', year), newOffer('a2', year)];
  return {
    offers,
    criteria: defaultCriteria.map((criterion) => ({ ...criterion })),
    thresholds: { consider: '50', take: '75' },
    step: 1,
    activeOffer: offers[0].id,
  };
}

export function parseNumber(raw: string) {
  if (!raw.trim()) return null;
  const value = Number(raw);
  return Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER ? value : null;
}

function numberError(raw: string, optional = false) {
  if (!raw.trim()) return optional ? undefined : 'Isi angka pada kolom ini.';
  const value = parseNumber(raw);
  if (value === null) return 'Masukkan angka yang valid.';
  if (value < 0) return 'Nilai harus nol atau lebih.';
  return undefined;
}

const optionalNumber = (value: string) => (value.trim() ? parseNumber(value) : 0);
const amountOrNull = (value: number | null) => (value !== null && value >= 0 ? value : null);
const roundRupiah = (value: number) => Math.round(value * 100) / 100;

export function getWorkSchedule(offer: Pick<Offer, 'workDays' | 'workHours'>) {
  const rawDays = parseNumber(offer.workDays);
  const rawHours = parseNumber(offer.workHours);
  const workDays = rawDays !== null && rawDays > 0 && rawDays <= 7 ? rawDays : null;
  const maxHours = workDays !== null ? workDays * 24 : 168;
  const workHours = rawHours !== null && rawHours > 0 && rawHours <= maxHours ? rawHours : null;
  const dailyHours =
    workDays !== null && workHours !== null ? roundRupiah(workHours / workDays) : null;
  const monthlyHours = workHours !== null ? roundRupiah(workHours * weeksPerMonth) : null;
  return { workDays, workHours, dailyHours, monthlyHours };
}

export function getFinance(catalog: Catalog, offer: Offer) {
  const reference = getProfileCosts(catalog, offer.regionId, offer.profile);
  const costs = expenseFields.map(({ key, label, fromProfile }) => {
    const raw = offer.expenses[key];
    const value = fromProfile && !raw.trim() ? reference.values[key] : optionalNumber(raw);
    return { key, label, amount: amountOrNull(value) };
  });
  const salary = amountOrNull(parseNumber(offer.salary));
  const allowance = amountOrNull(optionalNumber(offer.allowance));
  const income = salary !== null && allowance !== null ? roundRupiah(salary + allowance) : null;
  const totalCost = costs.some(({ amount }) => amount === null)
    ? null
    : roundRupiah(costs.reduce((total, { amount }) => total + (amount ?? 0), 0));
  const remaining = income !== null && totalCost !== null ? roundRupiah(income - totalCost) : null;
  const schedule = getWorkSchedule(offer);
  const hourlyIncome =
    income !== null && schedule.workHours !== null
      ? Math.round(income / (schedule.workHours * weeksPerMonth))
      : null;
  return { salary, allowance, income, totalCost, remaining, costs, ...schedule, hourlyIncome };
}

export function getOfferWage(catalog: Catalog, offer: Offer) {
  return getWageReference(catalog, offer.year, offer.regionId, offer.manualProvince);
}

export function getOfferCity(catalog: Catalog, offer: Offer) {
  return catalog.locations.get(offer.regionId)?.name ?? offer.manualCity.trim();
}

export function offerName(offer: Offer, index: number) {
  return offer.name.trim() || `Alternatif ${index + 1}`;
}

export const offerFieldId = (offerId: string, field: string) => `offer-${offerId}-${field}`;
export const criterionFieldId = (criterionId: string, field: string) =>
  `criterion-${criterionId}-${field}`;
export const valueField = (criterionId: string) => `value-${criterionId}`;

export function validateOffer(
  catalog: Catalog,
  offer: Offer,
  criteria: readonly Criterion[]
): Errors {
  const errors: Errors = {};
  function check(field: string, message: string | undefined) {
    if (message) errors[offerFieldId(offer.id, field)] = message;
  }
  if (!offer.name.trim()) check('name', 'Isi nama tawaran atau pekerjaan.');
  if (!catalog.locations.has(offer.regionId) && offer.regionId !== manualLocation) {
    check('regionId', 'Pilih kota atau masukkan lokasi lain.');
  }
  if (offer.regionId === manualLocation) {
    if (!offer.manualCity.trim()) check('manualCity', 'Isi nama kota atau kabupaten.');
    if (!offer.manualProvince.trim()) check('manualProvince', 'Isi nama provinsi.');
  }
  if (catalog.years.length && !catalog.years.includes(offer.year)) {
    check('year', 'Pilih tahun acuan yang tersedia.');
  }
  check('salary', numberError(offer.salary));
  check('allowance', numberError(offer.allowance, true));
  const workDaysError = numberError(offer.workDays);
  const workDaysValue = parseNumber(offer.workDays);
  if (workDaysError) {
    check('workDays', workDaysError);
  } else if (workDaysValue !== null && (workDaysValue <= 0 || workDaysValue > 7)) {
    check('workDays', 'Isi antara 1 sampai 7 hari per minggu.');
  }
  const workHoursError = numberError(offer.workHours);
  const workHoursValue = parseNumber(offer.workHours);
  const validDays = workDaysValue !== null && workDaysValue > 0 && workDaysValue <= 7;
  const maxWeeklyHours = validDays ? roundRupiah(workDaysValue * 24) : 168;
  if (workHoursError) {
    check('workHours', workHoursError);
  } else if (workHoursValue !== null && (workHoursValue <= 0 || workHoursValue > maxWeeklyHours)) {
    check('workHours', `Isi antara lebih dari 0 sampai ${maxWeeklyHours} jam per minggu.`);
  }
  if (!getOfferWage(catalog, offer)) {
    check('manualWage', numberError(offer.manualWage, true));
  }
  const costs = getProfileCosts(catalog, offer.regionId, offer.profile).values;
  for (const { key, fromProfile } of expenseFields) {
    check(key, numberError(offer.expenses[key], !fromProfile || costs[key] !== null));
  }
  for (const { id, kind } of criteria) {
    if (isAutomaticCriterion(kind)) continue;
    const raw = offer.values[id] ?? '';
    const value = parseNumber(raw);
    const error = numberError(raw);
    check(
      valueField(id),
      error ??
        (kind === 'rating' && (value === null || ![1, 2, 3, 4, 5].includes(value))
          ? 'Pilih nilai dari 1 sampai 5.'
          : undefined)
    );
  }
  return errors;
}

export function validateSettings({ criteria, thresholds }: Decision): Errors {
  const errors: Errors = {};
  for (const { id, name, unit, weight } of criteria) {
    if (!name.trim()) errors[criterionFieldId(id, 'name')] = 'Isi nama kriteria.';
    if (!unit.trim()) errors[criterionFieldId(id, 'unit')] = 'Isi satuan kriteria.';
    const error = numberError(weight);
    if (error) errors[criterionFieldId(id, 'weight')] = error;
  }
  if (criteria.every(({ weight }) => parseNumber(weight) === 0)) {
    errors[criterionFieldId(criteria[0].id, 'weight')] = 'Total bobot harus lebih dari nol.';
  }
  const consider = parseNumber(thresholds.consider);
  const take = parseNumber(thresholds.take);
  if (consider === null || consider < 0 || consider > 100) {
    errors['threshold-consider'] = 'Isi ambang 0-100.';
  }
  if (take === null || take < 0 || take > 100) {
    errors['threshold-take'] = 'Isi ambang 0-100.';
  } else if (consider !== null && take <= consider) {
    errors['threshold-take'] = 'Ambang Layak diambil harus lebih tinggi.';
  }
  return errors;
}

function getAutomaticValue(catalog: Catalog, offer: Offer, kind: Criterion['kind']) {
  if (kind === 'remaining') return getFinance(catalog, offer).remaining;
  if (kind === 'workDays') return getWorkSchedule(offer).workDays;
  if (kind === 'workHours') return getWorkSchedule(offer).workHours;
  return null;
}

export function getScoringInput(catalog: Catalog, decision: Decision) {
  return {
    alternatives: decision.offers.map((offer) => ({
      id: offer.id,
      values: Object.fromEntries(
        decision.criteria.map(({ id, kind }) => [
          id,
          (isAutomaticCriterion(kind)
            ? getAutomaticValue(catalog, offer, kind)
            : parseNumber(offer.values[id] ?? '')) ?? NaN,
        ])
      ),
    })),
    criteria: decision.criteria.map(({ id, type, weight }) => ({
      id,
      type,
      weight: Number(weight),
    })),
    thresholds: {
      consider: Number(decision.thresholds.consider),
      take: Number(decision.thresholds.take),
    } satisfies Thresholds,
  };
}
