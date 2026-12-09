import { ArrowLeft, Database } from 'lucide-react';

import { formatDate } from '../lib/format';
import { CardHeading, DataBadge, SourceLink } from './ui';

import type { Catalog } from '../lib/data';
import type { Metadata } from '../lib/data-schema';

type SourceRow = Metadata & { name: string; details: string };

function SourceRows({ rows }: { rows: SourceRow[] }) {
  return (
    <ul className="mt-4 divide-y divide-line border-t border-line">
      {rows.map((row) => (
        <li
          key={JSON.stringify(row)}
          className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 py-3.5 text-sm last:pb-0 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(105px,0.55fr)_auto] md:items-start"
        >
          <div>
            <p className="font-bold break-words">{row.name}</p>
            <p className="mt-0.5 text-xs leading-relaxed break-words text-muted">{row.details}</p>
          </div>
          <div className="row-start-2 text-xs md:col-start-2 md:row-start-1">
            <span className="sr-only">Sumber </span>
            <SourceLink source={row.source} />
          </div>
          <div className="row-start-2 text-right text-xs text-muted md:col-start-3 md:row-start-1 md:text-left">
            <span className="sr-only">Tanggal sumber </span>
            {formatDate(row.sourceDate)}
          </div>
          <div className="col-start-2 row-start-1 justify-self-end md:col-start-4">
            <DataBadge metadata={row} align="end" />
          </div>
        </li>
      ))}
    </ul>
  );
}

const empty = { source: null, sourceDate: null, status: 'unavailable' } as const;
const noData = 'Data belum tersedia, isi manual';

export function Sources({ catalog, onBack }: { catalog: Catalog; onBack: () => void }) {
  const annualRows = catalog.umk.flatMap(({ year, regions }) => {
    const groups = new Map<string, { row: SourceRow; count: number }>();
    for (const { province, source, sourceDate, status } of regions) {
      const key = JSON.stringify([province, source, sourceDate, status]);
      const group = groups.get(key);
      if (group) {
        group.count += 1;
      } else {
        groups.set(key, {
          count: 1,
          row: { name: `${province} · ${year}`, source, sourceDate, status, details: '' },
        });
      }
    }
    return groups.size
      ? [...groups.values()].map(({ row, count }) => ({
          ...row,
          details: `${count} kabupaten/kota`,
        }))
      : [{ name: `UMK ${year}`, details: noData, ...empty }];
  });
  const umpRows = catalog.years.flatMap((year) => {
    const groups = new Map<string, Metadata & { provinces: string[] }>();
    for (const { province, source, sourceDate, status } of catalog.ump.filter(
      (record) => record.year === year
    )) {
      const key = JSON.stringify([source, sourceDate, status]);
      const group = groups.get(key);
      if (group) {
        group.provinces.push(province);
      } else {
        groups.set(key, { source, sourceDate, status, provinces: [province] });
      }
    }
    return [...groups.values()].map(({ provinces, ...metadata }) => ({
      ...metadata,
      name: provinces.length === 1 ? `${provinces[0]} · ${year}` : `UMP ${year}`,
      details:
        metadata.status === 'unavailable'
          ? `${provinces.length} provinsi · ${noData}`
          : provinces.length === 1
            ? 'Acuan tingkat provinsi'
            : `${provinces.length} provinsi`,
    }));
  });
  const costRows = catalog.costs.map(({ id, method, source, sourceDate, status }) => ({
    name: catalog.locations.get(id)?.name ?? `Kode wilayah ${id}`,
    details: method,
    source,
    sourceDate,
    status,
  }));

  return (
    <section className="mx-auto max-w-5xl" aria-labelledby="sources-title">
      <button type="button" className="button button-plain mb-3 -ml-3.5" onClick={onBack}>
        <ArrowLeft className="size-4" aria-hidden="true" /> Kembali ke perbandingan
      </button>
      <div className="page-heading">
        <div>
          <h1 id="sources-title" tabIndex={-1} className="page-title">
            Sumber data
          </h1>
          <p className="page-description">
            Dokumen, tanggal sumber, dan cakupan data acuan di aplikasi.
          </p>
        </div>
      </div>
      <div className="panel divide-y divide-line">
        <section className="workspace-section">
          <CardHeading
            title="Upah minimum kabupaten/kota"
            subtitle={`${catalog.cities.length} kabupaten/kota dalam pemilih lokasi`}
          />
          <SourceRows
            rows={annualRows.length ? annualRows : [{ name: 'UMK', details: noData, ...empty }]}
          />
        </section>
        <section className="workspace-section">
          <CardHeading
            title="Upah minimum provinsi"
            subtitle="UMP dipakai sebagai acuan saat UMK belum tersedia."
          />
          <SourceRows
            rows={umpRows.length ? umpRows : [{ name: 'UMP', details: noData, ...empty }]}
          />
        </section>
        <section className="workspace-section">
          <CardHeading title="Biaya hidup" subtitle="Kos, makan, dan transport per bulan" />
          <SourceRows
            rows={
              costRows.length
                ? costRows
                : [{ name: 'Biaya hidup per kota', details: noData, ...empty }]
            }
          />
        </section>
        <div className="workspace-section flex gap-3 text-sm leading-relaxed text-muted">
          <Database className="mt-0.5 size-4 shrink-0 text-good" aria-hidden="true" />
          <p>Angka penawaran dan biaya yang kamu isi sendiri disimpan di peramban ini.</p>
        </div>
      </div>
    </section>
  );
}
