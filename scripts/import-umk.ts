import { randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { parse } from 'csv-parse/sync';
import { readSheet } from 'read-excel-file/node';
import { z } from 'zod';

import { umkSchema } from '../src/lib/data-schema';

// BPS province codes from the SIRUSA catalog linked in DATA.md.
const provinceCodes: Record<string, string> = {
  '11': 'Aceh',
  '12': 'Sumatera Utara',
  '13': 'Sumatera Barat',
  '14': 'Riau',
  '15': 'Jambi',
  '16': 'Sumatera Selatan',
  '17': 'Bengkulu',
  '18': 'Lampung',
  '19': 'Kepulauan Bangka Belitung',
  '21': 'Kepulauan Riau',
  '31': 'DKI Jakarta',
  '32': 'Jawa Barat',
  '33': 'Jawa Tengah',
  '34': 'DI Yogyakarta',
  '35': 'Jawa Timur',
  '36': 'Banten',
  '51': 'Bali',
  '52': 'Nusa Tenggara Barat',
  '53': 'Nusa Tenggara Timur',
  '61': 'Kalimantan Barat',
  '62': 'Kalimantan Tengah',
  '63': 'Kalimantan Selatan',
  '64': 'Kalimantan Timur',
  '65': 'Kalimantan Utara',
  '71': 'Sulawesi Utara',
  '72': 'Sulawesi Tengah',
  '73': 'Sulawesi Selatan',
  '74': 'Sulawesi Tenggara',
  '75': 'Gorontalo',
  '76': 'Sulawesi Barat',
  '81': 'Maluku',
  '82': 'Maluku Utara',
  '91': 'Papua Barat',
  '92': 'Papua Barat Daya',
  '94': 'Papua',
  '95': 'Papua Selatan',
  '96': 'Papua Tengah',
  '97': 'Papua Pegunungan',
};

function readAmount(value: unknown): number | null {
  if (typeof value === 'number') return value;
  const text = String(value ?? '')
    .trim()
    .replace(/^rp\.?\s*/i, '');
  if (!text) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(text)) {
    return Number(text.replaceAll('.', '').replace(',', '.'));
  }
  if (/^\d+([.,]\d{1,2})?$/.test(text)) return Number(text.replace(',', '.'));
  throw new Error('UMK harus berupa angka positif dalam Rupiah.');
}

async function readRows(file: string): Promise<unknown[][]> {
  switch (extname(file).toLowerCase()) {
    case '.csv': {
      const text = await readFile(file, 'utf8');
      const header = text.split(/\r?\n/).find((line) => line.trim());
      return parse(text, {
        bom: true,
        skip_empty_lines: true,
        trim: true,
        delimiter: header?.includes(';') ? ';' : ',',
      });
    }
    case '.xlsx':
      return readSheet(file);
    default:
      throw new Error('Gunakan berkas .csv atau .xlsx.');
  }
}

const legacyStatuses = {
  resmi: 'official',
  estimasi: 'estimated',
  belum_diisi: 'unavailable',
} as const;

const legacyYearSchema = z.looseObject({
  regions: z.array(
    z.looseObject({
      umk: z.number().nullable(),
      status: z.enum(['resmi', 'estimasi', 'belum_diisi']),
    })
  ),
});

function parseStoredYear(stored: string) {
  const input: unknown = JSON.parse(stored);
  const legacy = legacyYearSchema.safeParse(input);
  if (!legacy.success) return umkSchema.parse(input);

  return umkSchema.parse({
    ...legacy.data,
    regions: legacy.data.regions.map(({ umk: minimumWage, status, ...region }) => ({
      ...region,
      minimumWage,
      status: legacyStatuses[status],
    })),
  });
}

async function main() {
  const { values, positionals } = parseArgs({
    options: {
      year: { type: 'string' },
      source: { type: 'string' },
      'source-date': { type: 'string' },
    },
    allowPositionals: true,
  });
  const source = values.source?.trim();
  const sourceDate = values['source-date'];
  if (positionals.length !== 1 || !/^\d{4}$/.test(values.year ?? '') || !source || !sourceDate) {
    throw new Error(
      'Format: npm run import:umk -- <file.csv|file.xlsx> --year YYYY --source "Dokumen/URL" --source-date YYYY-MM-DD'
    );
  }
  const year = Number(values.year);
  const [header, ...rows] = (await readRows(positionals[0])).filter((row) =>
    row.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== '')
  );
  const columns = (header ?? []).map((column) => String(column).trim().toLowerCase());
  const [codeColumn, nameColumn, amountColumn] = [
    ['code', 'kode'],
    ['name', 'nama'],
    ['minimum_wage', 'umk'],
  ].map(([preferred, legacy]) => {
    const index = columns.indexOf(preferred);
    return index === -1 ? columns.indexOf(legacy) : index;
  });
  if ([codeColumn, nameColumn, amountColumn].includes(-1)) {
    throw new Error('Expected header columns code, name, and minimum_wage.');
  }
  if (rows.length === 0) throw new Error('Tidak ada baris wilayah untuk diimpor.');

  const regions = rows.map((row, index) => {
    try {
      const id = String(row[codeColumn] ?? '')
        .trim()
        .replace(/^(\d{2})\.(\d{2})$/, '$1$2');
      const province = provinceCodes[id.slice(0, 2)];
      if (!/^\d{4}$/.test(id) || !province) throw new Error('Kode wilayah BPS tidak valid.');
      const name = String(row[nameColumn] ?? '').trim();
      const minimumWage = readAmount(row[amountColumn]);
      if (!name) throw new Error('Nama wilayah wajib diisi.');
      if (minimumWage !== null && (!Number.isFinite(minimumWage) || minimumWage <= 0)) {
        throw new Error('UMK harus lebih dari nol.');
      }
      return {
        id,
        name,
        province,
        minimumWage,
        source,
        sourceDate,
        status: minimumWage === null ? 'unavailable' : 'official',
      };
    } catch (error) {
      throw new Error(
        `Baris data ${index + 1}: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error }
      );
    }
  });
  const incoming = umkSchema.parse({ year, regions });

  const folder = fileURLToPath(new URL('../src/data/umk/', import.meta.url));
  const path = join(folder, `${year}.json`);
  const lockPath = `${path}.lock`;
  const temporary = `${path}.${randomUUID()}.tmp`;
  await mkdir(folder, { recursive: true });
  const lock = await open(lockPath, 'wx');
  try {
    let stored: string | undefined;
    try {
      stored = await readFile(path, 'utf8');
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
    }
    const prior = stored === undefined ? undefined : parseStoredYear(stored);
    if (prior && prior.year !== year)
      throw new Error('Tahun dalam berkas lama berbeda dari nama berkas.');
    const byId = new Map(prior?.regions.map((region) => [region.id, region]));
    for (const region of incoming.regions) byId.set(region.id, region);

    const data = { year, regions: [...byId.values()].sort((a, b) => a.id.localeCompare(b.id)) };
    await writeFile(temporary, JSON.stringify(data, null, 2) + '\n', {
      encoding: 'utf8',
      flag: 'wx',
    });
    await rename(temporary, path);
    console.log(`${incoming.regions.length} wilayah diimpor ke src/data/umk/${year}.json.`);
  } finally {
    await rm(temporary, { force: true });
    await lock.close();
    await rm(lockPath);
  }
}

await main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
