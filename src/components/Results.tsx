import { ArrowLeft, ChevronDown, Download, Printer, TriangleAlert } from 'lucide-react';

import { getProfileCosts } from '../lib/data';
import {
  getFinance,
  getOfferCity,
  getOfferWage,
  getScoringInput,
  offerName,
  parseNumber,
} from '../lib/decision';
import { formatNumber, rupiah } from '../lib/format';
import { analyzeSensitivity, getVerdict, rankAlternatives } from '../lib/saw';
import { CardHeading } from './ui';

import type { Contribution, Verdict } from '../lib/saw';
import type { Decision } from '../lib/decision';
import type { Catalog } from '../lib/data';

const verdictAppearance: Record<Verdict, { label: string; classes: string }> = {
  take: { label: 'Layak diambil', classes: 'bg-mint text-good' },
  consider: { label: 'Pertimbangkan', classes: 'bg-amber-soft text-amber-ink' },
  decline: { label: 'Kurang layak', classes: 'bg-danger-soft text-danger' },
};

function downloadJson(payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'worth-it-gak-ya-hasil.json';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Results({
  catalog,
  decision,
  onBack,
}: {
  catalog: Catalog;
  decision: Decision;
  onBack: () => void;
}) {
  const { alternatives, criteria, thresholds } = getScoringInput(catalog, decision);
  const ranking = rankAlternatives(alternatives, criteria);
  const sensitivity = analyzeSensitivity(alternatives, criteria);
  const criteriaById = new Map(decision.criteria.map((criterion) => [criterion.id, criterion]));
  const details = new Map(
    decision.offers.map((offer, index) => [
      offer.id,
      {
        name: offerName(offer, index),
        city: getOfferCity(catalog, offer),
        finance: getFinance(catalog, offer),
        offer,
      },
    ])
  );
  const results = ranking.map((rank) => ({
    ...rank,
    ...details.get(rank.id)!,
    verdict: getVerdict(rank.score, thresholds),
  }));
  const winner = results[0];
  const leaders = results.filter(({ rank }) => rank === 1);
  const topFactors = [...winner.contributions]
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points)
    .slice(0, 3);
  const runnerUp = results[1];
  const leadingFactor =
    leaders.length > 1
      ? undefined
      : winner.contributions
          .map(({ criterionId, points }, index) => ({
            criterionId,
            lead: points - runnerUp.contributions[index].points,
          }))
          .sort((a, b) => b.lead - a.lead)[0];
  const nameOf = (id: string) => criteriaById.get(id)?.name.trim() ?? id;
  const maxContribution = Math.max(...winner.contributions.map(({ weight }) => weight * 100));
  const minMaxCriteria = winner.contributions.filter(({ method }) => method === 'min-max');
  const zeroCost = winner.contributions.some(({ method }) => method === 'zero-cost');

  function exportResult() {
    downloadJson({
      version: 2,
      method: 'SAW',
      exportedAt: new Date().toISOString(),
      thresholds,
      criteria: winner.contributions.map(({ criterionId, weight, method }) => ({
        ...criteriaById.get(criterionId),
        normalizedWeight: weight,
        normalization: method,
      })),
      ranking: results.map(({ offer, ...item }) => {
        const wage = getOfferWage(catalog, offer);
        return {
          ...item,
          input: offer,
          wageReference: wage,
          manualWage: !wage ? parseNumber(offer.manualWage) : null,
          livingCostReference:
            getProfileCosts(catalog, offer.regionId, offer.profile).entry ?? null,
          deficit: item.finance.remaining !== null && item.finance.remaining < 0,
        };
      }),
      sensitivity,
    });
  }

  function formatValue({ criterionId, value }: Contribution) {
    const criterion = criteriaById.get(criterionId);
    return criterion?.kind === 'remaining'
      ? rupiah(value)
      : `${formatNumber(value)} ${criterion?.unit.trim() ?? ''}`.trim();
  }

  return (
    <section aria-labelledby="step-title" className="print-results">
      <div className="page-heading">
        <div>
          <h1 id="step-title" tabIndex={-1} className="page-title">
            Hasil &amp; rekomendasi
          </h1>
          <p className="page-description">
            Peringkat berdasarkan profil biaya dan prioritas yang kamu tetapkan.
          </p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          <button className="button button-secondary" type="button" onClick={exportResult}>
            <Download className="size-4" aria-hidden="true" /> Ekspor JSON
          </button>
          <button className="button button-secondary" type="button" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden="true" /> Cetak
          </button>
        </div>
      </div>

      <section className="result-highlight" aria-labelledby="winner-title">
        <div className="min-w-0">
          <h2 id="winner-title" className="result-winner">
            {leaders.map(({ name }) => name).join(' · ')}
          </h2>
          <p className="result-verdict mt-1 text-sm font-bold">
            {leaders.length === 1 ? 'Peringkat pertama' : 'Peringkat pertama bersama'}
          </p>
        </div>
        <div className="result-score">
          <p className="result-score-value">
            {formatNumber(winner.score)}
            <span className="result-detail ml-1 font-semibold">/100</span>
          </p>
          <p className="result-verdict mt-1 text-sm font-bold">
            {verdictAppearance[winner.verdict].label}
          </p>
        </div>
        <div className="max-w-[70ch] min-w-0 space-y-1 wrap-anywhere empty:hidden">
          {topFactors.length > 0 && (
            <p className="result-detail">
              {leaders.length > 1
                ? `Kontribusi terbesar untuk ${winner.name} berasal dari `
                : 'Kontribusi terbesarnya berasal dari '}
              {topFactors
                .map(
                  ({ criterionId, points }) =>
                    `${nameOf(criterionId)} (${formatNumber(points)} poin)`
                )
                .join(', ')}
              .
            </p>
          )}
          {leadingFactor && leadingFactor.lead > 1e-9 && (
            <p className="result-detail">
              Selisih terbesar terhadap {runnerUp.name} ada pada {nameOf(leadingFactor.criterionId)}{' '}
              ({formatNumber(leadingFactor.lead)} poin).
            </p>
          )}
        </div>
      </section>

      <section className="panel workspace-section mt-4">
        <CardHeading title="Peringkat tawaran" />
        <ol className="mt-3 divide-y divide-line border-t border-line">
          {results.map(({ id, rank, name, city, score, finance, verdict }) => (
            <li
              key={id}
              className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2 py-3.5 last:pb-0 sm:grid-cols-[1.75rem_minmax(0,1fr)_minmax(0,0.55fr)_auto] sm:items-center"
            >
              <span
                className={`font-extrabold tabular-nums ${rank === 1 ? 'text-good' : 'text-muted'}`}
                aria-label={`Peringkat ${rank}`}
              >
                {rank}
              </span>
              <div className="min-w-0">
                <p className="font-extrabold wrap-anywhere">{name}</p>
                <p className="mt-0.5 text-sm wrap-anywhere text-muted">{city}</p>
                {finance.workDays !== null && finance.workHours !== null && (
                  <p className="mt-0.5 text-xs text-muted tabular-nums">
                    {formatNumber(finance.workDays)} hari · {formatNumber(finance.workHours)}{' '}
                    jam/minggu
                    {finance.hourlyIncome !== null ? ` · ${rupiah(finance.hourlyIncome)}/jam` : ''}
                  </p>
                )}
              </div>
              <div className="col-start-2 min-w-0 sm:col-start-auto">
                <p className="text-xs font-semibold text-muted">Sisa uang bulanan</p>
                <p
                  className={`font-bold wrap-anywhere tabular-nums ${finance.remaining !== null && finance.remaining < 0 ? 'text-danger' : ''}`}
                >
                  {rupiah(finance.remaining)}
                </p>
              </div>
              <div className="col-start-2 flex flex-wrap items-center gap-2 sm:col-start-auto sm:justify-end">
                <span className="text-sm font-extrabold tabular-nums">
                  {formatNumber(score)}/100
                </span>
                <span
                  className={`rounded-md px-2.5 py-1 text-xs font-bold ${verdictAppearance[verdict].classes}`}
                >
                  {verdictAppearance[verdict].label}
                </span>
              </div>
              {finance.remaining !== null && finance.remaining < 0 && (
                <p className="col-start-2 col-end-3 flex gap-2 text-xs font-bold text-danger sm:col-end-5">
                  <TriangleAlert className="size-4 shrink-0" aria-hidden="true" /> Defisit bulanan
                  karena biaya hidup melebihi pendapatan.
                </p>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-7 sm:mt-8" aria-labelledby="contribution-heading">
        <h2 id="contribution-heading" className="section-title">
          Kontribusi per kriteria
        </h2>
        <p className="mt-1 text-sm text-muted">Poin dari bobot efektif dikali nilai normalisasi.</p>
        {(minMaxCriteria.length > 0 || zeroCost) && (
          <div className="mt-4 space-y-2 rounded-lg bg-mint p-4 text-sm leading-relaxed wrap-anywhere text-good">
            {minMaxCriteria.length > 0 && (
              <p>
                <strong>Normalisasi min-max</strong> dipakai untuk{' '}
                {minMaxCriteria.map(({ criterionId }) => nameOf(criterionId)).join(', ')} karena ada
                nilai negatif. Nilai terbaik mendapat 1 dan terburuk mendapat 0.
              </p>
            )}
            {zeroCost && (
              <p>
                <strong>Kriteria cost dengan minimum nol</strong> memberi nilai normalisasi 1 pada
                alternatif bernilai nol dan 0 pada nilai positif.
              </p>
            )}
          </div>
        )}
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {results.map(({ id, name, score, contributions }) => (
            <div className="panel workspace-section min-w-0" key={id}>
              <div className="mb-4 flex items-start justify-between gap-3 border-b border-line pb-3">
                <h3 className="min-w-0 font-extrabold wrap-anywhere">{name}</h3>
                <span className="shrink-0 text-sm font-bold text-good tabular-nums">
                  {formatNumber(score)} poin
                </span>
              </div>
              <ul className="space-y-3.5">
                {contributions.map((contribution) => (
                  <li key={contribution.criterionId}>
                    <div className="mb-1.5 flex justify-between gap-2 text-xs">
                      <span className="min-w-0 font-semibold wrap-anywhere">
                        {nameOf(contribution.criterionId)}{' '}
                        <span className="font-medium text-muted">
                          · {formatValue(contribution)}
                        </span>
                      </span>
                      <span className="shrink-0 font-extrabold text-good tabular-nums">
                        {formatNumber(contribution.points)} poin
                      </span>
                    </div>
                    <div className="metric-track print-bar" aria-hidden="true">
                      <div
                        className="metric-fill"
                        style={{
                          width: `${Math.min(100, (contribution.points / maxContribution) * 100)}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="panel workspace-section mt-5" aria-labelledby="sensitivity-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="sensitivity-heading" className="section-title">
            Analisis sensitivitas
          </h2>
          <span
            className={`rounded-md px-2.5 py-1 text-xs font-bold ${sensitivity.changed ? 'bg-amber-soft text-amber-ink' : 'bg-mint text-good'}`}
          >
            {sensitivity.changed ? 'Peringkat berubah' : 'Peringkat stabil'}
          </span>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Setiap bobot diuji sendiri dengan perubahan −10% dan +10%, lalu semua bobot dinormalkan
          kembali.
        </p>
        <details className="group mt-3 border-t border-line">
          <summary className="disclosure w-fit">
            Lihat {sensitivity.scenarios.length} skenario{' '}
            <ChevronDown className="size-4 group-open:rotate-180" aria-hidden="true" />
          </summary>
          <ul className="mt-1 grid gap-2 sm:grid-cols-2">
            {sensitivity.scenarios.map((scenario) => (
              <li
                key={`${scenario.criterionId}-${scenario.change}`}
                className={`rounded-lg px-3 py-2.5 text-xs wrap-anywhere ${scenario.changed ? 'bg-amber-soft text-amber-ink' : 'bg-subtle'}`}
              >
                <p className="font-extrabold">
                  {nameOf(scenario.criterionId)} · {scenario.change < 0 ? '−10%' : '+10%'}
                </p>
                <p className="mt-1 leading-relaxed">
                  {scenario.ranking
                    .map((entry) => `${entry.rank}. ${details.get(entry.id)?.name}`)
                    .join(' · ')}
                </p>
              </li>
            ))}
          </ul>
        </details>
      </section>
      <div className="no-print mt-5">
        <button type="button" className="button button-secondary" onClick={onBack}>
          <ArrowLeft className="size-4" aria-hidden="true" /> Kembali ke bobot
        </button>
      </div>
    </section>
  );
}
