import { ChevronDown, TriangleAlert } from 'lucide-react';

import { getUmkTrend } from '../lib/data';
import { getFinance, getOfferCity, getOfferWage, offerFieldId } from '../lib/decision';
import { formatDate, formatNumber, rupiah } from '../lib/format';
import { CardHeading, DataBadge, InputField, SourceLink } from './ui';

import type { Errors, Offer } from '../lib/decision';
import type { Catalog } from '../lib/data';

const missingData = 'Data belum tersedia, isi manual';

export function OfferSummary({
  catalog,
  offer,
  errors,
  onUpdate,
}: {
  catalog: Catalog;
  offer: Offer;
  errors: Errors;
  onUpdate: (patch: Partial<Offer>) => void;
}) {
  const { income, totalCost, remaining, workDays, workHours, hourlyIncome } = getFinance(
    catalog,
    offer
  );
  const city = getOfferCity(catalog, offer);
  const reference = getOfferWage(catalog, offer);
  const trend = getUmkTrend(catalog, offer.regionId);
  const deficit = remaining !== null && remaining < 0;
  const manualWageId = offerFieldId(offer.id, 'manualWage');

  return (
    <aside
      aria-label="Ringkasan dan acuan alternatif"
      className="panel min-w-0 divide-y divide-line lg:sticky lg:top-6 lg:self-start"
    >
      <section className="workspace-section">
        <CardHeading as="h3" title="Ringkasan bulanan" />
        <dl className="mt-3 space-y-2.5 text-sm">
          <div className="mb-4 border-b border-line pb-3">
            <dt className="text-sm text-muted">Sisa uang bulanan</dt>
            <dd
              className={`mt-0.5 text-[1.8rem] leading-snug font-extrabold tracking-tight wrap-anywhere tabular-nums ${deficit ? 'text-danger' : remaining !== null ? 'text-good' : ''}`}
            >
              {rupiah(remaining)}
            </dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <dt className="text-muted">Gaji + tunjangan</dt>
            <dd className="font-bold tabular-nums">{rupiah(income)}</dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <dt className="text-muted">Total biaya hidup</dt>
            <dd className="font-bold tabular-nums">{rupiah(totalCost)}</dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <dt className="text-muted">Jadwal kerja</dt>
            <dd className="font-bold tabular-nums">
              {workDays !== null && workHours !== null
                ? `${formatNumber(workDays)} hari · ${formatNumber(workHours)} jam/minggu`
                : '-'}
            </dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <dt className="text-muted">Pendapatan per jam</dt>
            <dd className="font-bold tabular-nums">
              {hourlyIncome !== null ? `${rupiah(hourlyIncome)}/jam` : '-'}
            </dd>
          </div>
        </dl>
        {deficit && (
          <p
            className="mt-3 flex items-center gap-2 text-xs font-semibold text-danger"
            role="status"
          >
            <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
            Biaya hidup melebihi pendapatan bulanan.
          </p>
        )}
      </section>

      <section className="workspace-section">
        <CardHeading
          as="h3"
          title="Acuan upah"
          action={<span className="text-sm font-bold text-muted tabular-nums">{offer.year}</span>}
        />
        {!city && (
          <p className="mt-4 text-sm leading-relaxed text-muted">
            Pilih kota untuk melihat upah minimum dan tren tahunannya.
          </p>
        )}
        {city && reference && (
          <div className="mt-4 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-muted">
                {reference.kind === 'provincial'
                  ? 'UMP · Acuan provinsi'
                  : 'UMK · Acuan kabupaten/kota'}
              </span>
              <DataBadge metadata={reference} />
            </div>
            <p className="text-xl font-extrabold tracking-tight tabular-nums">
              {rupiah(reference.amount)}
            </p>
            <p className="text-xs leading-relaxed text-muted">
              {reference.location} · {formatDate(reference.sourceDate)}
            </p>
            <div className="text-xs">
              <SourceLink source={reference.source} compact />
            </div>
          </div>
        )}
        {(city || errors[manualWageId]) && !reference && (
          <div className="mt-4 space-y-3">
            <p className="text-xs leading-relaxed text-muted">{missingData}</p>
            <InputField
              id={manualWageId}
              label="Acuan manual (opsional)"
              prefix="Rp"
              value={offer.manualWage}
              error={errors[manualWageId]}
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              onChange={(event) => onUpdate({ manualWage: event.target.value })}
            />
          </div>
        )}
        {trend.length > 0 && (
          <details className="group mt-3 border-t border-line">
            <summary className="disclosure justify-between">
              Tren UMK
              <ChevronDown className="size-4 group-open:rotate-180" aria-hidden="true" />
            </summary>
            <ol
              className="divide-y divide-line text-xs tabular-nums"
              aria-label={`Tren UMK ${city}`}
            >
              {trend.map((point) => (
                <li
                  key={point.year}
                  className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 py-2.5"
                >
                  <span className="font-bold">{point.year}</span>
                  <span className="ml-auto font-semibold">{rupiah(point.amount)}</span>
                  {point.change !== null && (
                    <span
                      className={`min-w-13 text-right font-bold ${point.change < 0 ? 'text-danger' : 'text-good'}`}
                      title={`Perubahan dari ${point.previousYear}`}
                    >
                      {point.change > 0 ? '+' : ''}
                      {formatNumber(point.change)}%
                      <span className="sr-only"> dari {point.previousYear}</span>
                    </span>
                  )}
                  <DataBadge metadata={point} align="end" />
                </li>
              ))}
            </ol>
          </details>
        )}
        {city && trend.length === 0 && (
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Riwayat UMK kota belum tersedia.
          </p>
        )}
      </section>
    </aside>
  );
}
