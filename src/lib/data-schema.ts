import { z } from 'zod';

export const statuses = ['official', 'estimated', 'unavailable'] as const;
export const costKeys = ['rent', 'food', 'transport'] as const;
export const profiles = ['budget', 'normal', 'comfortable'] as const;

const nonemptyText = z.string().trim().min(1);
const dateSchema = z.iso.date();
const amount = z.number().positive().nullable();
const id = z.string().regex(/^\d{4}$/, 'Use a four-digit BPS code.');
export const yearSchema = z.number().int().min(1900).max(9999);

const metadata = {
  source: nonemptyText.nullable(),
  sourceDate: dateSchema.nullable(),
  status: z.enum(statuses),
};

export type DataStatus = (typeof statuses)[number];
export type CostKey = (typeof costKeys)[number];
export type Profile = (typeof profiles)[number];
export type Metadata = z.infer<z.ZodObject<typeof metadata>>;

function checkMetadata(record: Metadata, amounts: (number | null)[], ctx: z.RefinementCtx) {
  if (record.status === 'unavailable') {
    if (amounts.some((number) => number !== null)) {
      ctx.addIssue({
        code: 'custom',
        path: ['status'],
        message: 'Unavailable amounts must be null.',
      });
    }
    return;
  }

  if (amounts.some((number) => number === null)) {
    ctx.addIssue({
      code: 'custom',
      path: ['status'],
      message: 'Missing amounts must have the unavailable status.',
    });
  }
  if (record.source === null || record.sourceDate === null) {
    ctx.addIssue({
      code: 'custom',
      path: ['source'],
      message: 'Provide both a source and a source date.',
    });
  }
}

function unique<T>(
  items: T[],
  key: (item: T) => string,
  ctx: z.RefinementCtx,
  path: string[] = []
) {
  const seen = new Set<string>();
  items.forEach((item, index) => {
    const code = key(item);
    if (seen.has(code)) {
      ctx.addIssue({
        code: 'custom',
        path: [...path, index],
        message: `Duplicate entry (${code}).`,
      });
    }
    seen.add(code);
  });
}

const regionSchema = z
  .strictObject({
    id,
    name: nonemptyText,
    province: nonemptyText,
    minimumWage: amount,
    ...metadata,
  })
  .superRefine((region, ctx) => checkMetadata(region, [region.minimumWage], ctx));

export const umkSchema = z
  .strictObject({ year: yearSchema, regions: z.array(regionSchema) })
  .superRefine((data, ctx) => unique(data.regions, (region) => region.id, ctx, ['regions']));

const umpRecordSchema = z
  .strictObject({ year: yearSchema, province: nonemptyText, minimumWage: amount, ...metadata })
  .superRefine((record, ctx) => checkMetadata(record, [record.minimumWage], ctx));

export const provinceKey = (province: string) => province.trim().toLowerCase().replace(/\s+/g, ' ');

export const umpSchema = z
  .array(umpRecordSchema)
  .superRefine((items, ctx) =>
    unique(items, (item) => `${item.year}/${provinceKey(item.province)}`, ctx)
  );

const costRange = z
  .strictObject({ min: amount, median: amount, max: amount })
  .refine(
    ({ min, median, max }) =>
      min === null || median === null || max === null || (min <= median && median <= max),
    { message: 'The range must satisfy min ≤ median ≤ max.' }
  );

const livingCostRecordSchema = z
  .strictObject({
    id,
    rent: costRange,
    food: costRange,
    transport: costRange,
    method: nonemptyText,
    ...metadata,
  })
  .superRefine((row, ctx) =>
    checkMetadata(
      row,
      costKeys.flatMap((key) => Object.values(row[key])),
      ctx
    )
  );

export const livingCostsSchema = z
  .array(livingCostRecordSchema)
  .superRefine((items, ctx) => unique(items, (item) => item.id, ctx));

export type UmkYear = z.infer<typeof umkSchema>;
export type Region = z.infer<typeof regionSchema>;
export type UmpRecord = z.infer<typeof umpRecordSchema>;
export type LivingCost = z.infer<typeof livingCostRecordSchema>;
