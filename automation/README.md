# Group 25 automation

The API and UI suites exercise the running QA Training App JAR. Use Node.js 22 and run the following from this directory.

```powershell
npm ci
npm run typecheck
$env:CYPRESS_BASE_URL = "http://localhost:8080"
npm run test:api
npm run test:ui
```

Set the URL to the origin serving your local JAR. Use `npm test` for both suites or `npm run open` for the interactive runner. A local suite command needs at least one feature. Jenkins explicitly skips empty suites during migration.

| Directory | Contents |
| --- | --- |
| `src/main/api/` | Reusable clients calling `cy.request()` |
| `src/main/ui/pages/` | Page Objects that own selectors and browser interactions |
| `src/main/support/` | Global setup, shared Cypress commands and cleanup |
| `src/test/api/<module>/` | API features and step definitions |
| `src/test/ui/<module>/` | UI features and step definitions |
| `src/test/support/` | Scenario fixture setup and teardown shared across suites |
| `src/test/fixtures/` | Reusable test data |

Place each feature beside a TypeScript step file with the same basename, for example `src/test/api/categories/category-management.feature` and `src/test/api/categories/category-management.ts`. The Cucumber preprocessor discovers the matching steps for that feature automatically. Import Given, When and Then from `@badeball/cypress-cucumber-preprocessor`. Tag each scenario with its workbook ID, use clients or Page Objects for interactions, and keep scenario assertions in the steps. Each module owner can add their directory when their first feature is ready.

## Member 1 category tests

The two category features map to the 15 API and 15 UI cases in the Task 3 workbook for 224027R. Run them against the JAR with a dedicated database starting with zero categories and active seeded Admin and Client accounts. The pagination cases require exact database totals and several cases use the same workbook names. Run the two suites sequentially on that database. Each scenario removes its own created records by ID.

From this directory, run just Member 1's cases with:

```powershell
npx cypress run --spec "src/test/api/categories/category-management.feature"
npx cypress run --spec "src/test/ui/categories/category-management.feature"
```

If using different test accounts, set `CYPRESS_ADMIN_USERNAME`, `CYPRESS_ADMIN_PASSWORD`, `CYPRESS_CLIENT_USERNAME` and `CYPRESS_CLIENT_PASSWORD` in your local environment.

## Member 5 plant catalog UI tests

The plant catalog UI feature maps to the 15 UI cases for 224204H. It expects the test database to contain the 16 catalog plants from the test data. It does not create or change plant records. Run it against a different database from the category feature, which requires zero categories.

Run the feature from this directory with:

```powershell
npx cypress run --spec "src/test/ui/plants/plant-catalog.feature"
```

TC-CCD-UI-008 currently detects BUG_018: Basil Pot is shown as in stock even though its API stock status is out of stock. The case should pass after the application bug is fixed.
