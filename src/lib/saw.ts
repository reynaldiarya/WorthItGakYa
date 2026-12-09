export const criterionTypes = ['benefit', 'cost'] as const;
export type CriterionType = (typeof criterionTypes)[number];

type SawCriterion = { id: string; type: CriterionType; weight: number };
type SawAlternative = { id: string; values: Record<string, number> };
type Method = 'ratio' | 'min-max' | 'equal' | 'zero-cost';

export type Thresholds = { consider: number; take: number };
export type Verdict = 'take' | 'consider' | 'decline';
export type Contribution = {
  criterionId: string;
  value: number;
  normalized: number;
  weight: number;
  points: number;
  method: Method;
};
export type RankedAlternative = {
  id: string;
  rank: number;
  score: number;
  contributions: Contribution[];
};

export function normalizeCriterion(
  values: readonly number[],
  type: CriterionType
): { scores: number[]; method: Method } {
  if (!values.length || values.some((value) => !Number.isFinite(value))) {
    throw new RangeError('Setiap kriteria memerlukan nilai yang valid.');
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) return { scores: values.map(() => 1), method: 'equal' };
  if (min < 0) {
    const scale = Number.isFinite(max - min) ? 1 : Math.max(-min, max);
    const low = min / scale;
    const high = max / scale;
    return {
      scores: values.map((value) =>
        type === 'benefit'
          ? (value / scale - low) / (high - low)
          : (high - value / scale) / (high - low)
      ),
      method: 'min-max',
    };
  }
  if (type === 'cost' && min === 0) {
    return { scores: values.map((value) => (value === 0 ? 1 : 0)), method: 'zero-cost' };
  }
  return {
    scores: values.map((value) => (type === 'benefit' ? value / max : min / value)),
    method: 'ratio',
  };
}

export function normalizeWeights(weights: readonly number[]): number[] {
  if (weights.some((weight) => !Number.isFinite(weight) || weight < 0)) {
    throw new RangeError('Bobot harus berupa angka nol atau lebih.');
  }
  const max = Math.max(0, ...weights);
  if (max === 0) throw new RangeError('Total bobot harus lebih dari 0.');
  const scaled = weights.map((weight) => weight / max);
  const total = scaled.reduce((sum, weight) => sum + weight, 0);
  return scaled.map((weight) => weight / total);
}

export function rankAlternatives(
  alternatives: readonly SawAlternative[],
  criteria: readonly SawCriterion[]
): RankedAlternative[] {
  const weights = normalizeWeights(criteria.map(({ weight }) => weight));
  const columns = criteria.map(({ id, type }) =>
    normalizeCriterion(
      alternatives.map(({ values }) => values[id]),
      type
    )
  );

  const ranked = alternatives.map(({ id, values }, row) => {
    const contributions = criteria.map<Contribution>(({ id }, column) => {
      const { scores, method } = columns[column];
      const weight = weights[column];
      const normalized = scores[row];
      return {
        criterionId: id,
        value: values[id],
        normalized,
        weight,
        points: weight * normalized * 100,
        method,
      };
    });
    const score = Math.min(
      100,
      contributions.reduce((sum, { points }) => sum + points, 0)
    );
    return { id, score, rank: 0, contributions };
  });
  ranked.sort((a, b) => b.score - a.score);
  let rank = 1;
  ranked.forEach((item, index) => {
    if (ranked[rank - 1].score - item.score > 1e-9) rank = index + 1;
    item.rank = rank;
  });
  return ranked;
}

export function analyzeSensitivity(
  alternatives: readonly SawAlternative[],
  criteria: readonly SawCriterion[]
) {
  const weights = normalizeWeights(criteria.map(({ weight }) => weight));
  const baseline = new Map(
    rankAlternatives(alternatives, criteria).map(({ id, rank }) => [id, rank])
  );
  const scenarios = criteria.flatMap(({ id }, index) =>
    ([-10, 10] as const).map((change) => {
      const varied = criteria.map((criterion, current) => ({
        ...criterion,
        weight: weights[current] * (current === index ? 1 + change / 100 : 1),
      }));
      const ranking = rankAlternatives(alternatives, varied).map(({ id, rank, score }) => ({
        id,
        rank,
        score,
      }));
      return {
        criterionId: id,
        change,
        changed: ranking.some((item) => item.rank !== baseline.get(item.id)),
        ranking,
      };
    })
  );
  return { changed: scenarios.some(({ changed }) => changed), scenarios };
}

export function getVerdict(score: number, thresholds: Thresholds): Verdict {
  if (score >= thresholds.take) return 'take';
  if (score >= thresholds.consider) return 'consider';
  return 'decline';
}
