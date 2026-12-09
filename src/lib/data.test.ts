import { describe, expect, it } from 'vitest';

import {
  createCatalog,
  defaultReferenceYear,
  getProfileCosts,
  getUmkTrend,
  getUmkWarnings,
  getWageReference,
} from './data';
import { livingCostsSchema, umkSchema, umpSchema } from './data-schema';

const provenance = { source: 'Fixture uji', sourceDate: '2022-12-10', status: 'official' } as const;
const region = {
  id: '3578',
  name: 'Kota Contoh',
  province: 'Provinsi Contoh',
  minimumWage: 100,
  ...provenance,
};
const missing = { ...region, minimumWage: null, status: 'unavailable' } as const;
const annual = [
  { year: 2026, regions: [{ ...region, name: 'Ejaan Baru', minimumWage: 127.5 }] },
  { year: 2023, regions: [region] },
  { year: 2025, regions: [missing] },
];
const range = { min: 10, median: 20, max: 30 };
const costs = {
  id: region.id,
  rent: range,
  food: range,
  transport: range,
  method: 'Metode uji',
  ...provenance,
};
const catalog = createCatalog(
  annual,
  [{ year: 2025, province: region.province, minimumWage: 90, ...provenance }],
  [costs]
);

describe('pemilihan acuan', () => {
  it('memilih UMK per tahun dan menyatukan lokasi dengan kode wilayah', () => {
    expect(catalog.years).toEqual([2026, 2025, 2023]);
    expect(catalog.cities).toEqual([{ id: '3578', name: 'Ejaan Baru', province: region.province }]);
    expect(getWageReference(catalog, 2023, region.id)).toMatchObject({
      kind: 'local',
      amount: 100,
      year: 2023,
    });
    expect(getWageReference(catalog, 2026, region.id)).toMatchObject({
      kind: 'local',
      amount: 127.5,
      year: 2026,
    });
  });

  it('memberi UMP tahun yang sama saat UMK kosong atau lokasi diisi manual', () => {
    expect(getWageReference(catalog, 2025, region.id)).toMatchObject({
      kind: 'provincial',
      amount: 90,
    });
    expect(getWageReference(catalog, 2025, 'manual', '  provinsi   CONTOH ')).toMatchObject({
      kind: 'provincial',
      amount: 90,
    });
    expect(getWageReference(catalog, 2024, region.id)).toBeNull();
  });

  it('memakai tahun berjalan atau tahun tersedia yang sesuai', () => {
    expect(defaultReferenceYear(catalog.years, 2025)).toBe(2025);
    expect(defaultReferenceYear(catalog.years, 2024)).toBe(2023);
    expect(defaultReferenceYear([2027, 2026], 2025)).toBe(2026);
    expect(defaultReferenceYear([], 2026)).toBe(2026);
  });

  it('menghitung tren dari UMK terverifikasi sebelumnya dan melewati nilai kosong', () => {
    const trend = getUmkTrend(catalog, region.id);
    expect(trend).toHaveLength(2);
    expect(trend[0]).toMatchObject({ year: 2023, change: null, previousYear: null });
    expect(trend[1]).toMatchObject({ year: 2026, previousYear: 2023, amount: 127.5 });
    expect(trend[1].change).toBeCloseTo(27.5);
  });

  it('memetakan profil ke min, median, dan max serta mengembalikan null bila kota belum ada', () => {
    expect(getProfileCosts(catalog, region.id, 'budget').values).toEqual({
      rent: 10,
      food: 10,
      transport: 10,
    });
    expect(getProfileCosts(catalog, region.id, 'normal').values.rent).toBe(20);
    expect(getProfileCosts(catalog, region.id, 'comfortable').values.rent).toBe(30);
    expect(getProfileCosts(catalog, 'missing', 'normal').values).toEqual({
      rent: null,
      food: null,
      transport: null,
    });
  });
});

describe('validasi data', () => {
  it('menolak nilai nol, negatif, status salah, metadata kosong, tanggal palsu, dan ID duplikat', () => {
    for (const replacement of [
      { minimumWage: 0 },
      { minimumWage: -1 },
      { status: 'dummy' },
      { status: 'resmi' },
      { minimumWage: null },
      { source: null },
      { sourceDate: '2025-02-30' },
      { status: 'unavailable' },
    ]) {
      expect(
        umkSchema.safeParse({ year: 2023, regions: [{ ...region, ...replacement }] }).success
      ).toBe(false);
    }
    expect(umkSchema.safeParse({ year: 2023, regions: [region, region] }).success).toBe(false);
    expect(umkSchema.safeParse({ year: 2023, regions: [missing] }).success).toBe(true);
    expect(
      umkSchema.safeParse({ year: 2023, regions: [{ ...region, status: 'estimated' }] }).success
    ).toBe(true);
  });

  it('menolak duplikat UMP dan rentang biaya yang tidak berurutan', () => {
    const ump = { year: 2026, province: 'Jawa Timur', minimumWage: 100, ...provenance };
    expect(umpSchema.safeParse([ump, { ...ump, province: 'jawa timur' }]).success).toBe(false);
    expect(
      livingCostsSchema.safeParse([{ ...costs, rent: { min: 30, median: 20, max: 10 } }]).success
    ).toBe(false);
  });

  it('memperingatkan kenaikan UMK di atas 25% pada tahun berurutan', () => {
    expect(getUmkWarnings(annual)).toEqual([]);
    expect(
      getUmkWarnings([
        { year: 2023, regions: [region] },
        { year: 2024, regions: [{ ...region, minimumWage: 125 }] },
      ])
    ).toEqual([]);
    expect(
      getUmkWarnings([
        { year: 2023, regions: [region] },
        { year: 2024, regions: [{ ...region, minimumWage: 126 }] },
      ])
    ).toHaveLength(1);
  });
});
