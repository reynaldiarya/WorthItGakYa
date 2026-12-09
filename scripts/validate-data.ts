import { readFileSync, readdirSync } from 'node:fs';

import { getUmkWarnings } from '../src/lib/data';
import { livingCostsSchema, umkSchema, umpSchema } from '../src/lib/data-schema';

const root = new URL('../src/data/', import.meta.url);
const issues: string[] = [];

function check<T>(path: string, parse: (input: unknown) => T): T | undefined {
  try {
    return parse(JSON.parse(readFileSync(new URL(path, root), 'utf8')));
  } catch (error) {
    issues.push(`${path}: ${error instanceof Error ? error.message : String(error)}`);
    return undefined;
  }
}

const annualFiles = readdirSync(new URL('umk/', root))
  .filter((file) => file.endsWith('.json'))
  .sort();
const annual = annualFiles.flatMap((file) => {
  const parsed = check(`umk/${file}`, (input) => {
    const data = umkSchema.parse(input);
    if (file !== `${data.year}.json`)
      throw new Error('Nama berkas harus sesuai dengan tahun data.');
    return data;
  });
  return parsed ? [parsed] : [];
});
const ump = check('ump.json', (input) => umpSchema.parse(input));
const costs = check('living-costs.json', (input) => livingCostsSchema.parse(input));

for (const warning of getUmkWarnings(annual)) console.warn(`Peringatan: ${warning}`);
if (issues.length > 0) {
  for (const issue of issues) console.error(issue);
  process.exitCode = 1;
} else {
  console.log(
    `Data valid. ${annual.length} berkas UMK, ${ump?.length ?? 0} catatan UMP, ${costs?.length ?? 0} catatan biaya hidup.`
  );
}
