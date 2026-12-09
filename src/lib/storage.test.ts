import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { createCatalog } from './data';
import { newDecision } from './decision';
import { loadDecision, resetStoredDecision, saveDecision, storageKey } from './storage';

const catalog = createCatalog([], [], []);
const year = 2026;
const legacyStorageKey = 'wigy:v1:state';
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

it('clears both versions of a saved draft on reset', () => {
  records.set(legacyStorageKey, 'legacy draft');
  records.set(storageKey, JSON.stringify(newDecision(year)));

  resetStoredDecision();

  expect(records.size).toBe(0);
});
