import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { createCatalog } from './data';
import { newDecision } from './decision';
import { loadDecision, resetStoredDecision, saveDecision, storageKey } from './storage';

const catalog = createCatalog([], [], []);
const year = 2026;
const v2StorageKey = 'wigy:v2:state';
const legacyStorageKey = 'wigy:v1:state';
const legacySixCriteria = [
  {
    id: 'remaining',
    name: 'Sisa uang bulanan',
    type: 'benefit',
    unit: 'Rp',
    weight: '35',
    kind: 'remaining',
  },
  {
    id: 'career',
    name: 'Jenjang karier / peluang belajar',
    type: 'benefit',
    unit: 'skala 1-5',
    weight: '20',
    kind: 'rating',
  },
  {
    id: 'balance',
    name: 'Work-life balance',
    type: 'benefit',
    unit: 'skala 1-5',
    weight: '15',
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
    weight: '10',
    kind: 'number',
  },
];
const records = new Map<string, string>();
const setItem = vi.fn((key: string, value: string) => records.set(key, value));

beforeEach(() => {
  records.clear();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => records.get(key) ?? null,
      setItem,
      removeItem: (key: string) => records.delete(key),
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it('migrates the saved profiles and costs without losing offers or weights', () => {
  const draft = newDecision(year);
  draft.step = 2;
  draft.criteria[0].weight = '40';
  const oldOffers = draft.offers.map((offer, index) => ({
    ...offer,
    name: `Tawaran ${index + 1}`,
    profile: index === 0 ? 'hemat' : 'nyaman',
    expenses: { kos: '500000', makan: '600000', transport: '200000', homeTrips: '', other: '' },
  }));
  records.set(legacyStorageKey, JSON.stringify({ ...draft, offers: oldOffers }));

  const migrated = loadDecision(catalog, year);
  expect(migrated.step).toBe(2);
  expect(migrated.criteria[0].weight).toBe('40');
  expect(migrated.offers.map(({ name, profile }) => ({ name, profile }))).toEqual([
    { name: 'Tawaran 1', profile: 'budget' },
    { name: 'Tawaran 2', profile: 'comfortable' },
  ]);
  expect(migrated.offers[0].expenses).toEqual({
    rent: '500000',
    food: '600000',
    transport: '200000',
    homeTrips: '',
    other: '',
  });

  saveDecision(migrated);
  expect(JSON.parse(records.get(storageKey)!)).toEqual(migrated);
  expect(records.has(legacyStorageKey)).toBe(false);
  expect(loadDecision(catalog, year)).toEqual(migrated);
});

it('preserves the legacy draft if writing the new draft fails', () => {
  records.set(legacyStorageKey, 'legacy draft');
  setItem.mockImplementationOnce(() => {
    throw new Error('Storage is full.');
  });

  saveDecision(newDecision(year));

  expect(records.get(legacyStorageKey)).toBe('legacy draft');
  expect(records.has(storageKey)).toBe(false);
});

it('clears all versions of a saved draft on reset', () => {
  records.set(legacyStorageKey, 'legacy draft');
  records.set(v2StorageKey, 'v2 draft');
  records.set(storageKey, JSON.stringify(newDecision(year)));

  resetStoredDecision();

  expect(records.size).toBe(0);
});

it('upgrades untouched 6-criterion v2 drafts to 8 criteria with default work schedule', () => {
  const draft = newDecision(year);
  const oldOffers = draft.offers.map(({ workDays: _d, workHours: _h, ...rest }) => rest);
  records.set(
    v2StorageKey,
    JSON.stringify({ ...draft, offers: oldOffers, criteria: legacySixCriteria })
  );

  const loaded = loadDecision(catalog, year);
  expect(loaded.offers.map(({ workDays, workHours }) => ({ workDays, workHours }))).toEqual([
    { workDays: '5', workHours: '40' },
    { workDays: '5', workHours: '40' },
  ]);
  expect(loaded.criteria).toHaveLength(8);
  expect(loaded.criteria.map(({ id, weight }) => ({ id, weight }))).toEqual([
    { id: 'remaining', weight: '30' },
    { id: 'workHours', weight: '10' },
    { id: 'workDays', weight: '10' },
    { id: 'career', weight: '15' },
    { id: 'balance', weight: '10' },
    { id: 'stability', weight: '10' },
    { id: 'benefits', weight: '10' },
    { id: 'travel', weight: '5' },
  ]);
});

it('inserts work schedule criteria while preserving custom weights from v2 drafts', () => {
  const draft = newDecision(year);
  const customCriteria = legacySixCriteria.map((criterion, index) =>
    index === 0 ? { ...criterion, weight: '50' } : criterion
  );
  records.set(v2StorageKey, JSON.stringify({ ...draft, criteria: customCriteria }));

  const loaded = loadDecision(catalog, year);
  expect(loaded.criteria).toHaveLength(8);
  expect(loaded.criteria[0]).toMatchObject({ id: 'remaining', weight: '50' });
  expect(loaded.criteria.slice(1, 3).map(({ id }) => id)).toEqual(['workHours', 'workDays']);
});

it('preserves user-deleted work schedule criteria in v3 drafts', () => {
  const draft = newDecision(year);
  draft.criteria = draft.criteria.filter(({ kind }) => kind !== 'workDays');
  records.set(storageKey, JSON.stringify(draft));

  const loaded = loadDecision(catalog, year);
  expect(loaded.criteria).toHaveLength(7);
  expect(loaded.criteria.some(({ kind }) => kind === 'workDays')).toBe(false);
});
