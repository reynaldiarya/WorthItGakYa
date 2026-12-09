import { z } from 'zod';

import { decisionSchema, newDecision, validateOffer, validateSettings } from './decision';

import type { Decision } from './decision';
import type { Catalog } from './data';

export const storageKey = 'wigy:v2:state';
const legacyStorageKey = 'wigy:v1:state';
const legacyProfiles = { hemat: 'budget', normal: 'normal', nyaman: 'comfortable' } as const;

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

function readStoredDraft(): unknown {
  const current = window.localStorage.getItem(storageKey);
  if (current !== null) return JSON.parse(current);

  const legacy = window.localStorage.getItem(legacyStorageKey);
  if (legacy === null) return undefined;
  const parsed = legacyDraftSchema.safeParse(JSON.parse(legacy));
  return parsed.success ? parsed.data : undefined;
}

export function loadDecision(catalog: Catalog, year: number): Decision {
  try {
    const saved = decisionSchema.safeParse(readStoredDraft());
    if (saved.success) {
      const decision = saved.data;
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
    window.localStorage.removeItem(legacyStorageKey);
  } catch {
    // The session remains usable when the browser blocks storage.
  }
}

export function resetStoredDecision() {
  try {
    window.localStorage.removeItem(legacyStorageKey);
    window.localStorage.removeItem(storageKey);
  } catch {
    // The in-memory draft is reset even if storage is blocked.
  }
}
