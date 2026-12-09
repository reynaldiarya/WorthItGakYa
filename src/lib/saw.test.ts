import { describe, expect, it } from 'vitest';

import {
  analyzeSensitivity,
  getVerdict,
  normalizeCriterion,
  normalizeWeights,
  rankAlternatives,
} from './saw';

describe('normalisasi SAW', () => {
  it('membagi nilai benefit dengan maksimum dan nilai cost dengan cara minimum dibagi nilai', () => {
    expect(normalizeCriterion([5, 10, 0], 'benefit')).toEqual({
      scores: [0.5, 1, 0],
      method: 'ratio',
    });
    expect(normalizeCriterion([10, 20, 40], 'cost')).toEqual({
      scores: [1, 0.5, 0.25],
      method: 'ratio',
    });
  });

  it('memakai min-max jika ada nilai negatif, termasuk saat maksimum nol', () => {
    expect(normalizeCriterion([-100, -50, 0], 'benefit')).toEqual({
      scores: [0, 0.5, 1],
      method: 'min-max',
    });
    expect(normalizeCriterion([-100, 0, 100], 'cost')).toEqual({
      scores: [1, 0.5, 0],
      method: 'min-max',
    });
    expect(normalizeCriterion([-100, -50], 'benefit').scores).toEqual([0, 1]);
  });

  it('memberi skor 1 untuk setiap nilai yang sama, termasuk nol dan negatif', () => {
    expect(normalizeCriterion([0, 0], 'benefit')).toEqual({ scores: [1, 1], method: 'equal' });
    expect(normalizeCriterion([0, 0, 0], 'cost').scores).toEqual([1, 1, 1]);
    expect(normalizeCriterion([7, 7], 'cost').scores).toEqual([1, 1]);
    expect(normalizeCriterion([-5, -5], 'benefit').scores).toEqual([1, 1]);
  });

  it('menangani minimum cost nol tanpa membagi dengan nol', () => {
    expect(normalizeCriterion([0, 5, 0, 10], 'cost')).toEqual({
      scores: [1, 0, 1, 0],
      method: 'zero-cost',
    });
  });

  it('menormalkan bobot dengan total selain 100 dan memblokir bobot total nol', () => {
    const [first, second, zero] = normalizeWeights([20, 30, 0]);
    expect(first).toBeCloseTo(0.4);
    expect(second).toBeCloseTo(0.6);
    expect(zero).toBe(0);
    expect(normalizeWeights([2, 3]).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(() => normalizeWeights([0, 0])).toThrow(/Total bobot/);
    expect(() => normalizeWeights([1, -1])).toThrow(/Bobot/);
    expect(() => normalizeCriterion([2, NaN], 'benefit')).toThrow(/valid/);
  });
});

const alternatives = [
  { id: 'a', values: { income: 10, time: 2 } },
  { id: 'b', values: { income: 5, time: 1 } },
];

describe('skor dan sensitivitas', () => {
  const criteria = [
    { id: 'income', type: 'benefit', weight: 6 },
    { id: 'time', type: 'cost', weight: 4 },
  ] as const;

  it('menjumlahkan kontribusi dari bobot efektif dan mengurutkan skor', () => {
    const [first, second] = rankAlternatives(alternatives, criteria);
    expect(first.id).toBe('a');
    expect(first.score).toBeCloseTo(80);
    expect(first.contributions[0].points).toBeCloseTo(60);
    expect(first.contributions[1].points).toBeCloseTo(20);
    expect(second.score).toBeCloseTo(70);
    expect([first.rank, second.rank]).toEqual([1, 2]);
  });

  it('memberi peringkat yang sama ketika skor seri', () => {
    const [first, second] = rankAlternatives(
      alternatives,
      criteria.map((criterion) => ({ ...criterion, weight: 1 }))
    );
    expect(first.score).toEqual(second.score);
    expect([first.rank, second.rank]).toEqual([1, 1]);
  });

  it('menguji ±10% relatif pada satu bobot per skenario dan mendeteksi pertukaran peringkat', () => {
    const result = analyzeSensitivity(alternatives, [
      { ...criteria[0], weight: 51 },
      { ...criteria[1], weight: 49 },
    ]);
    expect(result.changed).toBe(true);
    expect(result.scenarios).toHaveLength(4);
    const scenario = result.scenarios.find(
      ({ criterionId, change }) => criterionId === 'income' && change === -10
    );
    expect(scenario?.ranking.map(({ id }) => id)).toEqual(['b', 'a']);
    expect(scenario?.ranking[0].score).toBeCloseTo(((0.5 * 45.9 + 49) / 94.9) * 100);
  });

  it('mempertahankan peringkat ketika pemenang stabil atau bobot yang diuji nol', () => {
    expect(analyzeSensitivity(alternatives, criteria).changed).toBe(false);
    expect(
      analyzeSensitivity(alternatives, [{ ...criteria[0] }, { ...criteria[1], weight: 0 }]).changed
    ).toBe(false);
  });

  it('memakai batas skor inklusif dan menerima ambang yang diubah', () => {
    const defaults = { consider: 50, take: 75 };
    expect(getVerdict(75, defaults)).toBe('take');
    expect(getVerdict(74.99, defaults)).toBe('consider');
    expect(getVerdict(50, defaults)).toBe('consider');
    expect(getVerdict(49.99, defaults)).toBe('decline');
    expect(getVerdict(75, { consider: 76, take: 90 })).toBe('decline');
  });
});
