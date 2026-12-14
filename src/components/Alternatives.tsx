import { ArrowRight, Info, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { getProfileCosts } from '../lib/data';
import { profiles } from '../lib/data-schema';
import {
  expenseFields,
  getWorkSchedule,
  isAutomaticCriterion,
  manualLocation,
  maxOffers,
  minOffers,
  offerFieldId,
  offerName,
} from '../lib/decision';
import { formatNumber, rupiah } from '../lib/format';
import { CriterionValue } from './CriterionValue';
import { LocationField } from './LocationField';
import { OfferSummary } from './OfferSummary';
import { CardHeading, DataBadge, InputField, SelectField, SourceLink } from './ui';

import type { Criterion, Errors, Offer } from '../lib/decision';
import type { Catalog } from '../lib/data';
import type { KeyboardEvent } from 'react';

type Props = {
  catalog: Catalog;
  offers: Offer[];
  active: Offer;
  criteria: Criterion[];
  errors: Errors;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onRemove: () => void;
  onUpdate: (patch: Partial<Offer>) => void;
  onNext: () => void;
};

const profileLabels = { budget: 'Hemat', normal: 'Normal', comfortable: 'Nyaman' } as const;
const workDayOptions = [
  { value: '5', label: '5 hari' },
  { value: '6', label: '6 hari' },
  { value: 'custom', label: 'Lainnya' },
] as const;
const hourPresetsByDays: Record<string, readonly { value: string; label: string }[]> = {
  '5': [
    { value: '35', label: '35 jam (7/hari)' },
    { value: '40', label: '40 jam (8/hari)' },
    { value: '45', label: '45 jam (9/hari)' },
  ],
  '6': [
    { value: '40', label: '40 jam (UU)' },
    { value: '42', label: '42 jam (7/hari)' },
    { value: '48', label: '48 jam (8/hari)' },
  ],
};
const defaultHourPresets = [
  { value: '35', label: '35 jam' },
  { value: '40', label: '40 jam' },
  { value: '48', label: '48 jam' },
] as const;

export function Alternatives({
  catalog,
  offers,
  active,
  criteria,
  errors,
  onSelect,
  onAdd,
  onRemove,
  onUpdate,
  onNext,
}: Props) {
  const [customWorkDays, setCustomWorkDays] = useState<Record<string, boolean>>({});
  const id = (key: string) => offerFieldId(active.id, key);
  const currentIndex = offers.findIndex((offer) => offer.id === active.id);
  const rows = getProfileCosts(catalog, active.regionId, active.profile);
  const manualCriteria = criteria.filter(({ kind }) => !isAutomaticCriterion(kind));
  const schedule = getWorkSchedule(active);
  const isCustomDays =
    Boolean(customWorkDays[active.id]) || (active.workDays !== '5' && active.workDays !== '6');
  const selectedDayMode = isCustomDays ? 'custom' : active.workDays;
  const hourPresets = hourPresetsByDays[active.workDays.trim()] ?? defaultHourPresets;
  const source = rows.entry && rows.entry.status !== 'unavailable' ? rows.entry : null;
  const hasErrors = Object.keys(errors).some((key) => key.startsWith(`offer-${active.id}-`));

  function handleTabs(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const destinations: Record<string, number> = {
      ArrowLeft: (index - 1 + offers.length) % offers.length,
      ArrowRight: (index + 1) % offers.length,
      Home: 0,
      End: offers.length - 1,
    };
    const target = destinations[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const { id } = offers[target];
    onSelect(id);
    document.getElementById(`tab-${id}`)?.focus();
  }

  return (
    <section aria-labelledby="step-title">
      <div className="page-heading">
        <div>
          <h2 id="step-title" tabIndex={-1} className="page-title">
            Alternatif kerja
          </h2>
          <p className="page-description">
            Bandingkan 2-5 tawaran. Pekerjaan saat ini juga bisa ikut dibandingkan.
          </p>
        </div>
      </div>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="offer-tabs" role="tablist" aria-label="Pilih alternatif kerja">
          {offers.map((offer, index) => (
            <button
              key={offer.id}
              id={`tab-${offer.id}`}
              type="button"
              role="tab"
              tabIndex={offer.id === active.id ? 0 : -1}
              aria-selected={offer.id === active.id}
              aria-controls="offer-panel"
              className="offer-tab"
              onClick={() => onSelect(offer.id)}
              onKeyDown={(event) => handleTabs(event, index)}
            >
              <span className="offer-tab-label" title={offerName(offer, index)}>
                {offerName(offer, index)}
              </span>
            </button>
          ))}
        </div>
        <button
          type="button"
          className="button button-plain"
          onClick={onAdd}
          disabled={offers.length >= maxOffers}
        >
          <Plus className="size-4" aria-hidden="true" /> Tambah alternatif
        </button>
      </div>

      <form
        id="offer-panel"
        role="tabpanel"
        aria-labelledby={`tab-${active.id}`}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          onNext();
        }}
      >
        {hasErrors && (
          <p
            className="mb-4 rounded-xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger"
            role="alert"
          >
            Periksa kolom yang ditandai di {offerName(active, currentIndex)}.
          </p>
        )}
        <div className="workbench">
          <div className="panel min-w-0 divide-y divide-line">
            <section className="workspace-section">
              <CardHeading
                as="h3"
                title="Detail tawaran"
                action={
                  offers.length > minOffers && (
                    <button
                      type="button"
                      className="icon-button text-muted hover:text-danger"
                      aria-label={`Hapus ${offerName(active, currentIndex)}`}
                      onClick={onRemove}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  )
                }
              />
              <div className="mt-4 grid gap-4">
                <InputField
                  id={id('name')}
                  label="Nama alternatif"
                  value={active.name}
                  error={errors[id('name')]}
                  placeholder="Misalnya pekerjaan saat ini"
                  maxLength={100}
                  required
                  onChange={(event) => onUpdate({ name: event.target.value })}
                />
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                  <LocationField
                    key={active.id}
                    id={id('regionId')}
                    locations={catalog.cities}
                    value={active.regionId}
                    error={errors[id('regionId')]}
                    onChange={(regionId) => onUpdate({ regionId, manualWage: '' })}
                  />
                  <SelectField
                    id={id('year')}
                    label="Tahun acuan UMK"
                    value={active.year}
                    error={errors[id('year')]}
                    onChange={(event) =>
                      onUpdate({ year: Number(event.target.value), manualWage: '' })
                    }
                  >
                    {!catalog.years.includes(active.year) && (
                      <option value={active.year}>{active.year}</option>
                    )}
                    {catalog.years.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </SelectField>
                </div>
                {active.regionId === manualLocation && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <InputField
                      id={id('manualCity')}
                      label="Nama kota / kabupaten"
                      value={active.manualCity}
                      error={errors[id('manualCity')]}
                      maxLength={100}
                      required
                      onChange={(event) =>
                        onUpdate({ manualCity: event.target.value, manualWage: '' })
                      }
                    />
                    <InputField
                      id={id('manualProvince')}
                      label="Provinsi"
                      value={active.manualProvince}
                      error={errors[id('manualProvince')]}
                      list="provinces"
                      maxLength={100}
                      required
                      onChange={(event) =>
                        onUpdate({ manualProvince: event.target.value, manualWage: '' })
                      }
                    />
                    <datalist id="provinces">
                      {catalog.provinces.map((province) => (
                        <option key={province} value={province} />
                      ))}
                    </datalist>
                  </div>
                )}
              </div>
              <div className="mt-5 border-t border-line pt-4">
                <h4 className="mb-3 text-sm font-extrabold">Pendapatan per bulan</h4>
                <div className="grid gap-4 sm:grid-cols-2">
                  <InputField
                    id={id('salary')}
                    label="Gaji bersih"
                    prefix="Rp"
                    placeholder="0"
                    error={errors[id('salary')]}
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    value={active.salary}
                    required
                    onChange={(event) => onUpdate({ salary: event.target.value })}
                  />
                  <InputField
                    id={id('allowance')}
                    label="Tunjangan (opsional)"
                    prefix="Rp"
                    placeholder="0"
                    error={errors[id('allowance')]}
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    value={active.allowance}
                    onChange={(event) => onUpdate({ allowance: event.target.value })}
                  />
                </div>
              </div>
              <div className="mt-5 border-t border-line pt-4">
                <h4 className="mb-3 text-sm font-extrabold">Jadwal kerja</h4>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-3">
                    <fieldset>
                      <legend className="field-label mb-2">Hari kerja per minggu</legend>
                      <div className="grid w-full grid-cols-3 gap-1 rounded-lg border border-line bg-subtle p-1">
                        {workDayOptions.map(({ value, label }) => (
                          <label key={value} className="cursor-pointer">
                            <input
                              className="peer sr-only"
                              type="radio"
                              name={id('workDaysPreset')}
                              value={value}
                              checked={selectedDayMode === value}
                              onChange={() => {
                                if (value === 'custom') {
                                  setCustomWorkDays((current) => ({
                                    ...current,
                                    [active.id]: true,
                                  }));
                                } else {
                                  setCustomWorkDays((current) => ({
                                    ...current,
                                    [active.id]: false,
                                  }));
                                  onUpdate({ workDays: value });
                                }
                              }}
                            />
                            <span className="grid min-h-10 place-items-center rounded-md border border-transparent px-1 text-center text-xs font-bold text-muted peer-checked:border-control-line peer-checked:bg-panel peer-checked:text-good peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-accent sm:text-sm">
                              {label}
                            </span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    {isCustomDays ? (
                      <InputField
                        id={id('workDays')}
                        label="Jumlah hari kerja"
                        suffix="hari"
                        placeholder="5"
                        error={errors[id('workDays')]}
                        type="number"
                        min={1}
                        max={7}
                        step="any"
                        inputMode="decimal"
                        value={active.workDays}
                        required
                        onChange={(event) => onUpdate({ workDays: event.target.value })}
                      />
                    ) : (
                      <p className="text-xs leading-relaxed text-muted">
                        {active.workDays === '5'
                          ? 'Umumnya Senin–Jumat (2 hari libur).'
                          : 'Umumnya Senin–Sabtu (1 hari libur).'}
                      </p>
                    )}
                  </div>
                  <InputField
                    id={id('workHours')}
                    label="Jam kerja per minggu"
                    suffix="jam"
                    placeholder="40"
                    error={errors[id('workHours')]}
                    type="number"
                    min={0.5}
                    max={168}
                    step="any"
                    inputMode="decimal"
                    value={active.workHours}
                    required
                    onChange={(event) => onUpdate({ workHours: event.target.value })}
                    hint={
                      <div className="space-y-1.5 pt-0.5">
                        <div className="flex flex-wrap gap-1.5">
                          {hourPresets.map(({ value, label }) => {
                            const selected = active.workHours.trim() === value;
                            return (
                              <button
                                key={value}
                                type="button"
                                onClick={() => onUpdate({ workHours: value })}
                                className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                                  selected
                                    ? 'border-good/40 bg-mint text-good'
                                    : 'border-line bg-subtle text-muted hover:text-ink'
                                }`}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                        {schedule.dailyHours !== null && schedule.monthlyHours !== null && (
                          <p>
                            Rata-rata {formatNumber(schedule.dailyHours)} jam/hari · ±
                            {formatNumber(schedule.monthlyHours)} jam/bulan
                          </p>
                        )}
                      </div>
                    }
                  />
                </div>
              </div>
            </section>

            <section className="workspace-section">
              <CardHeading
                as="h3"
                title="Biaya hidup bulanan"
                subtitle="Isi 0 pada biaya yang tidak dikeluarkan."
              />
              <fieldset className="mt-4">
                <legend className="field-label mb-2">Profil biaya</legend>
                <div className="grid w-full grid-cols-3 gap-1 rounded-lg border border-line bg-subtle p-1 sm:max-w-80">
                  {profiles.map((profile) => (
                    <label key={profile} className="cursor-pointer">
                      <input
                        className="peer sr-only"
                        type="radio"
                        name={id('profile')}
                        value={profile}
                        checked={active.profile === profile}
                        onChange={() => onUpdate({ profile })}
                      />
                      <span className="grid min-h-10 place-items-center rounded-md border border-transparent px-1 text-center text-xs font-bold text-muted peer-checked:border-control-line peer-checked:bg-panel peer-checked:text-good peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-accent sm:text-sm">
                        {profileLabels[profile]}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {source ? (
                <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                  <DataBadge metadata={source} />
                  <span>
                    {source.method} · {profileLabels[active.profile]}
                  </span>
                  <SourceLink source={source.source} compact />
                </div>
              ) : (
                <p className="mt-3 flex items-center gap-2 text-sm text-muted">
                  <Info className="size-3.5 shrink-0" aria-hidden="true" /> Data belum tersedia, isi
                  manual
                </p>
              )}
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {expenseFields.map(({ key, label, fromProfile }) => {
                  const amount = fromProfile ? rows.values[key] : null;
                  const manual = active.expenses[key];
                  return (
                    <InputField
                      key={key}
                      id={id(key)}
                      label={fromProfile ? label : `${label} (opsional)`}
                      prefix="Rp"
                      placeholder={
                        amount === null ? (fromProfile ? 'Isi nominal' : '0') : formatNumber(amount)
                      }
                      error={errors[id(key)]}
                      value={manual}
                      type="number"
                      min={0}
                      step="any"
                      inputMode="decimal"
                      required={fromProfile && amount === null}
                      hint={
                        amount !== null ? (
                          <span className="flex flex-wrap items-center gap-x-2">
                            <span>Acuan {rupiah(amount)}</span>
                            {source?.status === 'estimated' && <DataBadge metadata={source} />}
                            {manual && (
                              <button
                                type="button"
                                className="font-bold text-good underline underline-offset-2"
                                onClick={() =>
                                  onUpdate({ expenses: { ...active.expenses, [key]: '' } })
                                }
                              >
                                Pakai acuan
                              </button>
                            )}
                          </span>
                        ) : undefined
                      }
                      onChange={(event) =>
                        onUpdate({ expenses: { ...active.expenses, [key]: event.target.value } })
                      }
                    />
                  );
                })}
              </div>
            </section>

            {manualCriteria.length > 0 && (
              <section className="workspace-section">
                <CardHeading as="h3" title="Nilai kriteria" />
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {manualCriteria.map((criterion) => (
                    <CriterionValue
                      key={criterion.id}
                      criterion={criterion}
                      offer={active}
                      errors={errors}
                      onChange={(value) =>
                        onUpdate({ values: { ...active.values, [criterion.id]: value } })
                      }
                    />
                  ))}
                </div>
              </section>
            )}
          </div>

          <OfferSummary catalog={catalog} offer={active} errors={errors} onUpdate={onUpdate} />
        </div>
        <div className="form-actions">
          <p className="text-xs font-semibold text-muted">
            {offers.length} dari {maxOffers} alternatif
          </p>
          <button className="button button-primary" type="submit">
            Lanjut ke bobot <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </section>
  );
}
