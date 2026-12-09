# Reference data

Each numerical record stores its source, source date, and status. Minimum wage dates come from the decree that established the wage or the publication that reported the figure. The app displays regency and city minimum wages (UMK) and provincial minimum wages (UMP) for comparison. The score uses the offer's take-home pay entered by the user.

## Coverage

The location picker includes 514 regencies and cities across 38 provinces. The table counts records with a verified wage amount. If a local minimum wage is unavailable, the app looks for the provincial minimum wage for the same year. If neither figure is available, the user can enter a reference amount manually.

| Year | Regencies and cities with verified UMK | Provinces with verified UMK | Provinces with verified UMP |
| ---- | -------------------------------------: | --------------------------: | --------------------------: |
| 2023 |                                    101 |                           4 |                          34 |
| 2024 |                                    101 |                           4 |                          38 |
| 2025 |                                    177 |                          20 |                          37 |
| 2026 |                                    204 |                          24 |                          38 |
| 2027 |                                    100 |                           8 |                          21 |

- **Regional codes.** The catalog uses four-digit Statistics Indonesia (BPS) codes. For regions created by the administrative split in Papua, it uses the BPS tables that cover all six Papuan provinces. [BPS code registry](https://sirusa.web.bps.go.id/metadata/variabel/88b37041-012e-cb03-7411-8f0ddc0d583f)
- **UMK.** The dataset draws on governors' decrees, regional wage announcements, and the wage subsidy regulation annexes issued by the Ministry of Manpower for 2025 and 2026. For locations covered by the annexes, the dataset uses the minimum wage column in rupiah, as listed before the subsidy thresholds were rounded. Entries with published figures point to their sources. [Annex to Regulation 5/2025](https://jdih.kemnaker.go.id/asset/data_puu/2025PMNaker005.pdf#page=5) · [Annex to Regulation 18/2026](https://jdih.kemnaker.go.id/asset/data_puu/2026pmnaker018.pdf#page=6)
- **UMP.** BPS compilations provide figures across provinces for 2023–2026. The dataset preserves the rupiah precision of the published tables. Regional decrees and official wage announcements extend the series through 2027. Each entry includes source details and a source date. [BPS 2025 publication, Table 14.6](https://jateng.bps.go.id/id/publication/2025/02/28/6f9ad30e8755ed2b706cb979/provinsi-jawa-tengah-dalam-angka-2025.html) · [BPS 2026 provincial wage table](https://jateng.bps.go.id/id/statistics-table/2/MjgyNCMy/upah-minimum-provinsi--ump--per-bulan-menurut-provinsi-di-indonesia.html) · [UMP data](./src/data/ump.json)
- **Living costs.** Users enter rent, food, and transportation costs manually until verifiable monthly ranges per person are available.

## Adding UMK and UMP records

Save an object with a numeric `year` and a `regions` array in `src/data/umk/{year}.json`. Give each region an `id`, `name`, `province`, `minimumWage`, `source`, `sourceDate`, and `status`. Use consistent four-digit BPS codes across years. Append UMP records to `src/data/ump.json` with `year`, `province`, `minimumWage`, and the same source metadata. [BPS regency and city codes](https://sirusa.web.bps.go.id/metadata/variabel/88b37041-012e-cb03-7411-8f0ddc0d583f) · [BPS province codes](https://sirusa.web.bps.go.id/metadata/variabel/69a490a4-4e52-d4c0-f80d-c88c5f16f738)

- Use minimum wage figures from decrees published by provincial legal documentation networks (JDIH) or from traceable official copies and announcements. [East Java JDIH](https://jdih.jatimprov.go.id/) · [Jakarta JDIH](https://jdih.jakarta.go.id/)
- Records with the `official` or `estimated` status require a positive amount, the document name or URL in `source`, and a `YYYY-MM-DD` date in `sourceDate`.
- Use a `null` amount and the `unavailable` status for unverified figures. The source and date can be `null` when no source is available.
- `npm run validate:data` rejects invalid schemas, duplicate IDs, reversed ranges, zero or negative amounts, and missing required metadata. UMK increases of more than 25% between consecutive years produce a warning.

### Importing CSV or XLSX files

Use the first row for column headers. For XLSX, put the data on the first sheet. The importer also accepts the earlier headers `kode`, `nama`, and `umk`. The CSV example uses figures from the 2025 East Java UMK decree linked in the import command.

```csv
code,name,minimum_wage
3578,Kota Surabaya,4961753
3573,Kota Malang,3507693
```

```sh
npm run import:umk -- umk-jatim-2025.csv --year 2025 --source "https://files.jdih.jatimprov.go.id/jdih-prod/uploads/topics/2024kg00350775.pdf" --source-date 2024-12-18
npm run validate:data
```

UTF-8 CSV files can use commas or semicolons as delimiters. In comma-delimited CSV, quote values that use a decimal comma. Blank amount cells produce `null`. The importer accepts a four-digit code such as `3578` or a dotted code such as `35.78`. The first two digits identify the province. If the year file already exists, the importer updates rows with matching IDs and keeps the other regions, including rows stored in the earlier JSON format.

## Adding living cost data

Append an object to `src/data/living-costs.json` with `id`, `rent`, `food`, `transport`, `source`, `sourceDate`, `method`, and `status`. Each category contains `min`, `median`, and `max` in rupiah per person per month. If the full range cannot be verified, set all amounts for that location to `null` and mark the record as `unavailable`.

For rent surveys, record the sources, collection date, selection criteria, and number of listings. For food and transportation, record the unit and how you converted prices to monthly expenses. Document a reproducible conversion before using unit prices or aggregate spending as profile values. Mark these derived figures as `estimated`. [BPS Cost of Living Survey weights](https://www.bps.go.id/id/publication/2024/02/05/f164320774fe896914f6fe1e/diagram-timbang-indeks-harga-konsumen-hasil-survei-biaya-hidup-2022.html) · [Decent living needs (KHL) components](https://jdih.kemnaker.go.id/asset/data_puu/Permen_18_2020.pdf#page=6)

## Saved drafts and result exports

Drafts use the profile values `budget`, `normal`, and `comfortable` and the expense keys `rent`, `food`, `transport`, `homeTrips`, and `other`. The app migrates existing browser drafts to this format.

New result exports use `version: 2`. A wage reference uses `local` for a regency or city wage and `provincial` for a provincial wage. The `verdict` values are `take`, `consider`, and `decline`. Result labels, place names, and source text retain their original language.
