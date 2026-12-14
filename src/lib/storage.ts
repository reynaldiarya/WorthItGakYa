import { z } from 'zod';

import {
  defaultCriteria,
  decisionSchema,
  newDecision,
  validateOffer,
  validateSettings,
} from './decision';

import type { Criterion, Decision } from './decision';
import type { Catalog } from './data';

export const storageKey = 'wigy:v3:state';
const v2StorageKey = 'wigy:v2:state';
const legacyStorageKey = 'wigy:v1:state';
const legacyProfiles = { hemat: 'budget', normal: 'normal', nyaman: 'comfortable' } as const;
const v2DefaultWeights: Record<string, string> = {
  remaining: '35',
  career: '20',
  balance: '15',
  stability: '10',
  benefits: '10',
  travel: '10',
};

const legacyDraftSchema = z
  .looseObject({
    offers: z.array(
      z.looseObject({
        profile: z.enum(['hemat', 'normal', 'nyaman']),
        expenses: z.looseObject({ kos: z.string(), makan: z.string() }),
      })
    ),
  })
  .transform(({ offers, ...draft }) => ({
    ...draft,
    offers: offers.map(({ profile, expenses: { kos, makan, ...expenses }, ...offer }) => ({
      ...offer,
      profile: legacyProfiles[profile],
      expenses: { ...expenses, rent: kos, food: makan },
    })),
  }));

function migrateV2Criteria(criteria: Criterion[]): Criterion[] {
  const isUntouchedV2Defaults =
    criteria.length === 6 && criteria.every(({ id, weight }) => v2DefaultWeights[id] === weight);
  if (isUntouchedV2Defaults) {
    return defaultCriteria.map((criterion) => ({ ...criterion }));
  }
  const missing = defaultCriteria
    .filter(
      ({ kind }) =>
        (kind === 'workHours' || kind === 'workDays') &&
        !criteria.some((criterion) => criterion.kind === kind)
    )
    .map((criterion) => ({ ...criterion }));
  if (!missing.length) return criteria;
  const remainingIndex = criteria.findIndex(({ kind }) => kind === 'remaining');
  const insertAt = remainingIndex >= 0 ? remainingIndex + 1 : 0;
  return [...criteria.slice(0, insertAt), ...missing, ...criteria.slice(insertAt)];
}

function readStoredDraft(): { data: unknown; fromLegacyVersion: boolean } | undefined {
  const current = window.localStorage.getItem(storageKey);
  if (current !== null) return { data: JSON.parse(current), fromLegacyVersion: false };

  const v2 = window.localStorage.getItem(v2StorageKey);
  if (v2 !== null) return { data: JSON.parse(v2), fromLegacyVersion: true };

  const legacy = window.localStorage.getItem(legacyStorageKey);
  if (legacy === null) return undefined;
  const parsed = legacyDraftSchema.safeParse(JSON.parse(legacy));
  return parsed.success ? { data: parsed.data, fromLegacyVersion: true } : undefined;
}

export function loadDecision(catalog: Catalog, year: number): Decision {
  try {
    const stored = readStoredDraft();
    const saved = decisionSchema.safeParse(stored?.data);
    if (saved.success) {
      const decision = saved.data;
      if (stored?.fromLegacyVersion) {
        decision.criteria = migrateV2Criteria(decision.criteria);
      }
      if (!decision.offers.some(({ id }) => id === decision.activeOffer)) {
        decision.activeOffer = decision.offers[0].id;
      }
      const incomplete = decision.offers.find(
        (offer) => Object.keys(validateOffer(catalog, offer, decision.criteria)).length > 0
      );
      if (incomplete && decision.step === 3) {
        decision.activeOffer = incomplete.id;
        decision.step = 1;
      } else if (decision.step === 3 && Object.keys(validateSettings(decision)).length > 0) {
        decision.step = 2;
      }
      return decision;
    }
  } catch {
    // Storage can be unavailable or contain an invalid draft.
  }
  return newDecision(year);
}

export function saveDecision(decision: Decision) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(decision));
    window.localStorage.removeItem(v2StorageKey);
    window.localStorage.removeItem(legacyStorageKey);
  } catch {
    // The session remains usable when the browser blocks storage.
  }
}

export function resetStoredDecision() {
  try {
    window.localStorage.removeItem(legacyStorageKey);
    window.localStorage.removeItem(v2StorageKey);
    window.localStorage.removeItem(storageKey);
  } catch {
    // The in-memory draft is reset even if storage is blocked.
  }
}
