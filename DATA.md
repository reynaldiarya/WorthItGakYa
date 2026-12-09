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
- **Living costs.** Published rent, food, and transportation estimates are available for 14 locations. Users can enter their own amounts for any location.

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

Append an object to `src/data/living-costs.json` with `id`, `rent`, `food`, `transport`, `source`, `sourceDate`, `method`, and `status`. Each category contains `min`, `median`, and `max` in rupiah per person per month. Use `null` amounts and the `unavailable` status for a location without a sourced figure for each of the three categories.

For rent surveys, record the sources, collection date, selection criteria, and number of listings. For food and transportation, record the unit and how you converted prices to monthly expenses. Document a reproducible conversion before using unit prices or aggregate spending as profile values. Mark these derived figures as `estimated`. [BPS Cost of Living Survey weights](https://www.bps.go.id/id/publication/2024/02/05/f164320774fe896914f6fe1e/diagram-timbang-indeks-harga-konsumen-hasil-survei-biaya-hidup-2022.html) · [Decent living needs (KHL) components](https://jdih.kemnaker.go.id/asset/data_puu/Permen_18_2020.pdf#page=6)

### Bundled living cost profiles

The estimates cover 14 locations. Each entry uses a published budget or published local prices and records its source and calculation method. The figures are in rupiah per person per month and apply to the location or neighborhood described by the source.

For published ranges, the budget and comfortable profiles use the lower and upper bounds. The normal profile uses the midpoint, rounded to the nearest rupiah. When the source publishes three tiers, the app uses them directly. When the source gives a single amount, all three profiles use that amount. The `median` field stores the value for the normal profile. For undated guides, `sourceDate` records the date the source was consulted.

| Location                          | Basis for the estimate                                                                                                                   | Source                                                                                                                                  |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Kota Medan                        | Monthly student budget ranges.                                                                                                           | [Planet Kost](https://planetkost.com/blog/biaya-hidup-di-medan-untuk-mahasiswa/)                                                        |
| Kota Administrasi Jakarta Selatan | Monthly ranges in the South Jakarta living-cost section.                                                                                 | [Mamikos](https://mamikos.com/kost/kost-harian-eksklusif-jakarta-selatan-murah?rent=1&sort=price%2Casc)                                 |
| Kabupaten Bogor (Dramaga)         | Dramaga campus budget. Multiply the daily meal estimate by 30. The guide supplies one figure for each category.                          | [IPB University](https://global.ipb.ac.id/admisssion/)                                                                                  |
| Kabupaten Sumedang (Jatinangor)   | Monthly ranges in the Jatinangor budget table.                                                                                           | [Rukita](https://www.rukita.co/stories/biaya-hidup-di-jatinangor)                                                                       |
| Kota Bandung                      | ITB's monthly student accommodation, meal, and commuting budgets for Bandung.                                                            | [ITB Inbound Exchange Factsheet 2026–2027](https://acts.ui.ac.id/wp-content/uploads/2026/04/fact-sheet_ITB_2627.pdf#page=5)             |
| Kota Depok                        | Off-campus housing, meals, and transportation in UI's Depok budget. The guide supplies one figure for each category.                     | [Universitas Indonesia](https://international.ui.ac.id/living-in-indonesia/)                                                            |
| Kota Semarang                     | The source's budget, standard, and comfortable tiers for rent, food, and transportation.                                                 | [Rukita](https://www.rukita.co/stories/biaya-hidup-di-semarang)                                                                         |
| Kabupaten Sleman (Bulaksumur)     | Monthly accommodation, groceries and meals, and transport budgets for students near UGM's Law faculty.                                   | [UGM Faculty of Law](https://law.ugm.ac.id/partnership-development-unit/)                                                               |
| Kota Yogyakarta                   | Single published scenario for a worker in Kota Yogyakarta. Transportation is the motorcycle fuel allowance.                              | [Catatara](https://catatara.com/biaya-hidup-di-jogja)                                                                                   |
| Kota Malang                       | Divide the annual room rate by 12 and round to the nearest rupiah. Estimate commuting as two IDR 5,000 rides per weekday across 22 days. | [Universitas Negeri Malang](https://um.ac.id/akademik/kahidupan-kampus/)                                                                |
| Kota Madiun                       | Madiun campus monthly ranges for housing, meals and groceries, and transport.                                                            | [Widya Mandala Surabaya Catholic University](https://ft.ukwms.ac.id/living)                                                             |
| Kota Surabaya (Kalijudan)         | Surabaya campus monthly ranges for housing, meals and groceries, and transport.                                                          | [Widya Mandala Surabaya Catholic University](https://ft.ukwms.ac.id/living)                                                             |
| Kota Denpasar                     | Room or guesthouse rates, three warung meals daily for 30 days, and the published monthly motorcycle rental range.                       | [BaliSquad](https://balisquad.com/id/guides/denpasar)                                                                                   |
| Kota Makassar                     | Published boarding-room prices, three meals daily for 30 days, and two public-transport rides daily across 22 days.                      | [IDN Times Sulsel](https://sulsel.idntimes.com/travel/tips/rincian-biaya-hidup-di-makassar-bagi-perantau-dan-anak-kost-00-lm183-5c6rh7) |

## Saved drafts and result exports

Drafts use the profile values `budget`, `normal`, and `comfortable` and the expense keys `rent`, `food`, `transport`, `homeTrips`, and `other`. The app migrates existing browser drafts to this format.

New result exports use `version: 2`. A wage reference uses `local` for a regency or city wage and `provincial` for a provincial wage. The `verdict` values are `take`, `consider`, and `decline`. Result labels, place names, and source text retain their original language.
