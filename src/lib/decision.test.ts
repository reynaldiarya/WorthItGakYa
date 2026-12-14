import { describe, expect, it } from 'vitest';

import { createCatalog } from './data';
import {
  getFinance,
  getScoringInput,
  getWorkSchedule,
  newDecision,
  offerFieldId,
  validateOffer,
} from './decision';
import { rankAlternatives } from './saw';

const catalog = createCatalog([], [], []);
const year = 2026;

describe('jadwal kerja dan perhitungan tawaran', () => {
  it('menghitung rata-rata jam harian, jam bulanan, dan pendapatan per jam untuk 5 dan 6 hari kerja', () => {
    const decision = newDecision(year);
    const [fiveDay, sixDay] = decision.offers;

    fiveDay.salary = '6000000';
    fiveDay.workDays = '5';
    fiveDay.workHours = '40';

    sixDay.salary = '6500000';
    sixDay.workDays = '6';
    sixDay.workHours = '48';

    const fiveFinance = getFinance(catalog, fiveDay);
    const sixFinance = getFinance(catalog, sixDay);

    expect(fiveFinance.workDays).toBe(5);
    expect(fiveFinance.workHours).toBe(40);
    expect(fiveFinance.dailyHours).toBe(8);
    expect(fiveFinance.monthlyHours).toBeCloseTo(173.33, 2);
    expect(fiveFinance.hourlyIncome).toBe(34615);

    expect(sixFinance.workDays).toBe(6);
    expect(sixFinance.workHours).toBe(48);
    expect(sixFinance.dailyHours).toBe(8);
    expect(sixFinance.monthlyHours).toBe(208);
    expect(sixFinance.hourlyIncome).toBe(31250);
  });

  it('menangani jadwal 6 hari kerja dengan total 40 jam per minggu', () => {
    const schedule = getWorkSchedule({ workDays: '6', workHours: '40' });
    expect(schedule.workDays).toBe(6);
    expect(schedule.workHours).toBe(40);
    expect(schedule.dailyHours).toBe(6.67);
    expect(schedule.monthlyHours).toBeCloseTo(173.33, 2);
  });

  it('memvalidasi batas hari kerja dan jam kerja per minggu', () => {
    const decision = newDecision(year);
    const offer = decision.offers[0];
    offer.name = 'Tawaran Uji';
    offer.regionId = 'manual';
    offer.manualCity = 'Surabaya';
    offer.manualProvince = 'Jawa Timur';
    offer.salary = '6000000';
    offer.expenses = {
      rent: '1000000',
      food: '1000000',
      transport: '500000',
      homeTrips: '',
      other: '',
    };
    for (const criterion of decision.criteria) {
      if (criterion.kind === 'rating') offer.values[criterion.id] = '4';
      if (criterion.kind === 'number') offer.values[criterion.id] = '30';
    }

    expect(validateOffer(catalog, offer, decision.criteria)).toEqual({});

    const zeroDays = validateOffer(catalog, { ...offer, workDays: '0' }, decision.criteria);
    expect(zeroDays[offerFieldId(offer.id, 'workDays')]).toBeDefined();

    const eightDays = validateOffer(catalog, { ...offer, workDays: '8' }, decision.criteria);
    expect(eightDays[offerFieldId(offer.id, 'workDays')]).toBeDefined();

    const overHours = validateOffer(
      catalog,
      { ...offer, workDays: '5', workHours: '121' },
      decision.criteria
    );
    expect(overHours[offerFieldId(offer.id, 'workHours')]).toBeDefined();
  });

  it('memasukkan hari kerja dan jam kerja sebagai kriteria cost otomatis ke dalam peringkat SAW', () => {
    const decision = newDecision(year);
    const [offerA, offerB] = decision.offers;

    for (const [offer, days, hours] of [
      [offerA, '5', '40'],
      [offerB, '6', '48'],
    ] as const) {
      offer.name = `Tawaran ${days} hari`;
      offer.regionId = 'manual';
      offer.manualCity = 'Jakarta';
      offer.manualProvince = 'DKI Jakarta';
      offer.salary = '7000000';
      offer.expenses = {
        rent: '1500000',
        food: '1500000',
        transport: '500000',
        homeTrips: '',
        other: '',
      };
      offer.workDays = days;
      offer.workHours = hours;
      for (const criterion of decision.criteria) {
        if (criterion.kind === 'rating') offer.values[criterion.id] = '4';
        if (criterion.kind === 'number') offer.values[criterion.id] = '30';
      }
    }

    const { alternatives, criteria } = getScoringInput(catalog, decision);
    const [first, second] = rankAlternatives(alternatives, criteria);

    expect(first.id).toBe(offerA.id);
    expect(second.id).toBe(offerB.id);
    expect(first.score).toBe(100);
    expect(second.score).toBeLessThan(first.score);
  });
});
