import { ArrowLeft, ArrowRight, ChevronDown, Plus, Trash2 } from 'lucide-react';

import { criterionFieldId, isAutomaticCriterion, offerName, parseNumber } from '../lib/decision';
import { formatNumber } from '../lib/format';
import { normalizeWeights } from '../lib/saw';
import { CriterionValue } from './CriterionValue';
import { CardHeading, InputField, SelectField } from './ui';

import type { Decision, Errors, Criterion } from '../lib/decision';

const automaticDescriptions = {
  remaining: 'Dihitung otomatis dari pendapatan dan pengeluaran bulanan.',
  workDays: 'Dihitung otomatis dari jumlah hari kerja per minggu.',
  workHours: 'Dihitung otomatis dari total jam kerja per minggu.',
} as const;

type Props = {
  decision: Decision;
  errors: Errors;
  onUpdateCriterion: (id: string, patch: Partial<Criterion>) => void;
  onThreshold: (key: 'consider' | 'take', value: string) => void;
  onValue: (offerId: string, criterionId: string, value: string) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onBack: () => void;
  onNext: () => void;
};

export function WeightEditor({
  decision,
  errors,
  onUpdateCriterion,
  onThreshold,
  onValue,
  onAdd,
  onRemove,
  onBack,
  onNext,
}: Props) {
  const { criteria, offers, thresholds } = decision;
  const weights = criteria.map(({ weight }) => parseNumber(weight) ?? -1);
  const valid = weights.every((weight) => weight >= 0) && weights.some((weight) => weight > 0);
  const normalized = valid ? normalizeWeights(weights) : [];

  return (
    <section aria-labelledby="step-title">
      <div className="page-heading">
        <div>
          <h1 id="step-title" tabIndex={-1} className="page-title">
            Bobot &amp; kriteria
          </h1>
          <p className="page-description">
            Beri bobot lebih besar pada hal yang paling penting bagi kamu.
          </p>
        </div>
        <button type="button" className="button button-secondary" onClick={onAdd}>
          <Plus className="size-4" aria-hidden="true" /> Tambah kriteria
        </button>
      </div>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          onNext();
        }}
      >
        {Object.keys(errors).length > 0 && (
          <p
            className="mb-4 rounded-xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger"
            role="alert"
          >
            Periksa kolom yang ditandai sebelum menghitung skor.
          </p>
        )}
        <div className="workbench">
          <section className="panel workspace-section min-w-0">
            <CardHeading
              title="Kriteria penilaian"
              subtitle="Benefit mengutamakan angka besar. Cost mengutamakan angka kecil."
            />
            <div className="mt-4 divide-y divide-line border-t border-line">
              {criteria.map((criterion, index) => {
                const { id, name, type, unit, weight, kind } = criterion;
                const field = (key: string) => criterionFieldId(id, key);
                const label = name.trim() || `Kriteria ${index + 1}`;
                return (
                  <div key={id} className="py-4 last:pb-0">
                    <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(100px,1fr)_minmax(74px,0.8fr)_minmax(68px,0.7fr)_auto]">
                      <div className="col-span-2 sm:col-span-1">
                        <InputField
                          id={field('name')}
                          label="Nama kriteria"
                          value={name}
                          maxLength={100}
                          placeholder="Contoh: Fleksibilitas jam kerja"
                          error={errors[field('name')]}
                          required
                          onChange={(event) => onUpdateCriterion(id, { name: event.target.value })}
                        />
                      </div>
                      <SelectField
                        id={field('type')}
                        label="Tipe"
                        value={type}
                        onChange={(event) =>
                          onUpdateCriterion(id, {
                            type: event.target.value === 'cost' ? 'cost' : 'benefit',
                          })
                        }
                      >
                        <option value="benefit">Benefit</option>
                        <option value="cost">Cost</option>
                      </SelectField>
                      <InputField
                        id={field('unit')}
                        label="Satuan"
                        value={unit}
                        maxLength={24}
                        error={errors[field('unit')]}
                        required
                        readOnly={isAutomaticCriterion(kind)}
                        onChange={(event) => onUpdateCriterion(id, { unit: event.target.value })}
                      />
                      <InputField
                        id={field('weight')}
                        label="Bobot"
                        value={weight}
                        min={0}
                        step="any"
                        type="number"
                        inputMode="decimal"
                        required
                        error={errors[field('weight')]}
                        onChange={(event) => onUpdateCriterion(id, { weight: event.target.value })}
                      />
                      <div className="flex justify-end pt-6">
                        <button
                          type="button"
                          className="icon-button text-muted hover:text-danger"
                          disabled={criteria.length === 1}
                          aria-label={`Hapus kriteria ${label}`}
                          onClick={() => onRemove(id)}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    {kind === 'remaining' || kind === 'workDays' || kind === 'workHours' ? (
                      <p className="mt-3 text-xs font-medium text-muted">
                        {automaticDescriptions[kind]}
                      </p>
                    ) : (
                      <details className="group mt-0.5">
                        <summary className="disclosure w-fit">
                          Nilai per alternatif
                          <ChevronDown
                            className="size-3.5 group-open:rotate-180"
                            aria-hidden="true"
                          />
                          <span className="sr-only"> untuk {label}</span>
                        </summary>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {offers.map((offer, offerIndex) => (
                            <CriterionValue
                              key={offer.id}
                              criterion={criterion}
                              offer={offer}
                              label={offerName(offer, offerIndex)}
                              errors={errors}
                              onChange={(value) => onValue(offer.id, id, value)}
                            />
                          ))}
                        </div>
                      </details>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <aside aria-label="Pengaturan skor" className="panel min-w-0 divide-y divide-line">
            <section className="workspace-section">
              <CardHeading title="Bobot efektif" subtitle="Bobot dinormalkan agar totalnya 100%." />
              {valid ? (
                <ul className="mt-4 space-y-3.5 text-xs">
                  {criteria.map(({ id, name }, index) => (
                    <li key={id}>
                      <div className="mb-1.5 flex justify-between gap-3">
                        <span className="min-w-0 font-semibold wrap-anywhere">
                          {name.trim() || `Kriteria ${index + 1}`}
                        </span>
                        <span className="shrink-0 font-extrabold text-good tabular-nums">
                          {formatNumber(normalized[index] * 100)}%
                        </span>
                      </div>
                      <div className="metric-track" aria-hidden="true">
                        <div
                          className="metric-fill"
                          style={{ width: `${normalized[index] * 100}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 rounded-lg bg-amber-soft p-3 text-xs font-medium text-amber-ink">
                  Masukkan bobot yang valid dengan total lebih dari nol.
                </p>
              )}
            </section>
            <section className="workspace-section">
              <CardHeading
                title="Ambang rekomendasi"
                subtitle="Skor minimum untuk tiap kategori."
              />
              <div className="mt-4 space-y-3">
                <InputField
                  id="threshold-take"
                  label="Layak diambil"
                  value={thresholds.take}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100}
                  step="any"
                  suffix="/100"
                  required
                  error={errors['threshold-take']}
                  onChange={(event) => onThreshold('take', event.target.value)}
                />
                <InputField
                  id="threshold-consider"
                  label="Pertimbangkan"
                  value={thresholds.consider}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100}
                  step="any"
                  suffix="/100"
                  required
                  error={errors['threshold-consider']}
                  onChange={(event) => onThreshold('consider', event.target.value)}
                />
                <p className="text-xs leading-relaxed text-muted">
                  Skor di bawah ambang Pertimbangkan diberi kategori Kurang layak.
                </p>
              </div>
            </section>
          </aside>
        </div>
        <div className="form-actions">
          <button type="button" className="button button-secondary" onClick={onBack}>
            <ArrowLeft className="size-4" aria-hidden="true" /> Kembali
          </button>
          <button type="submit" className="button button-primary">
            Lihat hasil <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </section>
  );
}
