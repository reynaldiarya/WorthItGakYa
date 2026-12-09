# Worth It Gak Ya?

Compare job offers by take-home pay, living costs, and career priorities using Simple Additive Weighting (SAW).

<p align="center">
  <img alt="Version 0.1.0" src="https://img.shields.io/badge/version-0.1.0-blue.svg" />
  <img alt="Node.js 24.x" src="https://img.shields.io/badge/Node.js-24.x-339933.svg" />
  <img alt="TypeScript 6.x" src="https://img.shields.io/badge/TypeScript-6.x-3178C6.svg" />
</p>

## Description

Worth It Gak Ya? is a static web app for comparing 2–5 job offers. It estimates how much money you would have left each month and ranks the offers using the career criteria you value most. The app guides you through three steps in Indonesian and saves your draft in the browser.

## Features

- **Offer Comparison** - Compare job offers alongside your current job.
- **Wage References** - Look up local minimum wages (UMK) and provincial minimum wages (UMP) by year, with source links where available.
- **Monthly Budget** - Estimate monthly surplus and flag offers with a deficit.
- **Customizable Criteria** - Set weights, add your own criteria, and adjust recommendation thresholds.
- **Rankings and Sensitivity** - See how each criterion contributes to the score and whether changing one weight affects the ranking.
- **Export and Print** - Download results as JSON or open a print-friendly view.

## Tech Stack

- **Frontend** - React 19
- **Language** - TypeScript 6
- **Build Tool** - Vite 8
- **Styling** - Tailwind CSS 4
- **Data Validation** - Zod
- **Testing** - Vitest
- **Development Tools** - ESLint, Prettier, and tsx

## Installation Guide

### Prerequisites

- Node.js 24.x with npm

### Steps

1. Clone the repository and open its root directory.
2. Install the locked dependencies and start the development server.

   ```bash
   npm ci
   npm run dev
   ```

3. Open the local URL printed by Vite, usually [http://localhost:5173](http://localhost:5173).

To preview the production build locally, run these commands.

```bash
npm run build
npm run preview
```

## Configuration

Adjust scoring settings in the app. Vite loads the reference datasets from JSON when it builds the site.

| Setting                   | Description                                                 | Default                                                                                                |
| ------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Criterion weights         | Control how much each criterion contributes to the score.   | 35, 20, 15, 10, 10, and 10, in the order of the built-in criteria.                                     |
| Recommendation thresholds | Set the minimum scores for considering and taking an offer. | 50 for considering an offer and 75 for taking it.                                                      |
| Wage reference year       | Select a reference year for each offer.                     | The current year if available, the latest available earlier year, or the earliest year in the catalog. |
| Reference datasets        | Add annual UMK data and update UMP or living cost records.  | JSON files under `src/data/`.                                                                          |

See the data guide for file schemas, sources, and the UMK importer. [Data guide](./DATA.md)

## Usage

### 1. Enter Job Offers

In **Alternatif**, enter each offer's location, take-home pay, allowances, and expenses. Select a wage reference year and a living cost profile. Enter rent, food, and transportation costs when the profile has no reference figures. Blank fields for allowances, trips home, and other expenses default to zero. Rate each offer on the built-in criteria before moving on to weights. Manual costs carry over when you switch profiles. Clear a field or select **Pakai acuan** to use the profile value again.

### 2. Set Priorities

In **Bobot**, adjust the weights and recommendation thresholds. To add a criterion, enter its name, type, unit, and weight, then expand the values for each alternative. The built-in rating criteria use a scale of 1–5. Keep at least one criterion, with a total weight greater than zero.

### 3. Review and Export Results

In **Hasil**, review the rankings, monthly surplus, and contribution of each criterion. The sensitivity analysis changes each weight by −10% and +10% in separate scenarios, renormalizes the weights, and checks whether the ranking changes. Select **Ekspor JSON** to download the results or **Cetak** to print them.

### How Scoring Works

- Monthly surplus equals take-home pay plus allowances, minus rent, food, transportation, trips home, and other expenses. The app flags negative monthly surpluses.
- Benefit criteria use `x / max` and cost criteria use `min / x`. For criteria with negative values, the app uses min-max normalization with `(x − min) / (max − min)` for benefits and `(max − x) / (max − min)` for costs.
- Equal values normalize to 1 for every offer. For a cost criterion with a zero minimum and varying values, offers with a zero value receive 1 and the others receive 0.
- Effective weights add up to 100%. The score is `100 × Σ(effective weight × normalized value)`. The app applies thresholds before rounding scores for display, and tied scores share a rank.

## Project Structure

```text
.
├── .github/workflows/main.yml  # GitHub Pages build and deployment
├── src/
│   ├── assets/                # Header illustration
│   ├── components/            # Offer forms, weight editor, and results
│   ├── data/
│   │   ├── umk/               # Annual regency and city wage records
│   │   ├── ump.json           # Provincial minimum wages
│   │   └── living-costs.json   # Living cost profiles
│   ├── lib/                   # Data validation, scoring, storage, and tests
│   ├── App.tsx                # Comparison flow
│   ├── index.css              # App styles and print layout
│   └── main.tsx               # React entry point
├── scripts/
│   ├── import-umk.ts          # Imports wage records from CSV or XLSX
│   └── validate-data.ts       # Checks the reference datasets
├── DATA.md                    # Data schemas, sources, and import examples
├── dist/                      # Generated production build
├── eslint.config.js           # ESLint flat configuration
├── package-lock.json          # Locked dependency versions
├── package.json               # Dependencies and npm scripts
├── tsconfig.json              # TypeScript configuration
└── vite.config.ts             # Vite configuration
```

## Scripts / Commands

| Command                 | Description                                                                    |
| ----------------------- | ------------------------------------------------------------------------------ |
| `npm run dev`           | Starts the Vite development server.                                            |
| `npm run build`         | Checks TypeScript and creates the production build in `dist/`.                 |
| `npm run preview`       | Serves the production build locally.                                           |
| `npm run test`          | Runs the Vitest suite once.                                                    |
| `npm run lint`          | Checks the code with ESLint.                                                   |
| `npm run lint:fix`      | Applies available ESLint fixes.                                                |
| `npm run format`        | Formats project files with Prettier.                                           |
| `npm run validate:data` | Validates wage and living cost records.                                        |
| `npm run import:umk`    | Imports local wage records from CSV or XLSX. See the data guide for arguments. |

## Contributing

Contributions are welcome to improve the discovery algorithms or extraction logic.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/improvement`)
3. Commit your changes (`git commit -m 'Add some improvement'`)
4. Push to the branch (`git push origin feature/improvement`)
5. Open a Pull Request

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for detailed terms and conditions.

## Author

Reynaldi Arya
