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
