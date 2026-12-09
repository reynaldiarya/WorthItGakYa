import { offerFieldId, valueField } from '../lib/decision';
import { InputField, SelectField } from './ui';

import type { Criterion, Errors, Offer } from '../lib/decision';

const ratingOptions = [
  '1 - Sangat rendah',
  '2 - Rendah',
  '3 - Sedang',
  '4 - Tinggi',
  '5 - Sangat tinggi',
];

export function CriterionValue({
  criterion,
  offer,
  label,
  errors,
  onChange,
}: {
  criterion: Criterion;
  offer: Offer;
  label?: string;
  errors: Errors;
  onChange: (value: string) => void;
}) {
  const id = offerFieldId(offer.id, valueField(criterion.id));
  const value = offer.values[criterion.id] ?? '';
  const fieldLabel = label ?? (criterion.name.trim() || 'Kriteria baru');
  const error = errors[id];
  return criterion.kind === 'rating' ? (
    <SelectField
      id={id}
      label={fieldLabel}
      value={value}
      error={error}
      required
      hint={
        !label && criterion.id === 'benefits'
          ? 'Misalnya BPJS, asuransi, atau opsi kerja hybrid.'
          : undefined
      }
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">Pilih nilai (1-5)</option>
      {ratingOptions.map((option, index) => (
        <option key={option} value={index + 1}>
          {option}
        </option>
      ))}
    </SelectField>
  ) : (
    <InputField
      id={id}
      label={fieldLabel}
      value={value}
      error={error}
      required
      type="number"
      inputMode="decimal"
      step="any"
      min={0}
      placeholder="0"
      hint={criterion.unit.trim() ? `Satuan ${criterion.unit.trim()}` : undefined}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
