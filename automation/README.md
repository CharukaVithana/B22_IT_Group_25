# Group 25 automation

The API and UI suites exercise the running QA Training App JAR.

## Start the QA Training App

Open a separate PowerShell terminal at the repository root and start the app from `app/`. Spring Boot loads the adjacent `application.yml` based on the working directory; that file configures MySQL and seeds the default Admin and Client accounts on first startup.

```powershell
Set-Location -LiteralPath '.\app'
java -jar '.\qa-training-app.jar'
```

The Admin account is shared baseline test data, not created separately by each scenario. The tests create their own client data and the global cleanup deactivates those clients. If you change the seeded Admin credentials, keep `src/test/fixtures/admin.json` in sync or set `CYPRESS_ADMIN_USERNAME` and `CYPRESS_ADMIN_PASSWORD` before running Cypress.

Use Node.js 22 and run the following from this directory.

```powershell
npm ci
npm run typecheck
$env:CYPRESS_BASE_URL = "http://localhost:8080"
npm run test:api
npm run test:ui
npm run test:regression
npm run test:known-bugs
```

Set the URL to the origin serving your local JAR. Use `npm test` for both suites or `npm run open` for the interactive runner. A local suite command needs at least one feature. Jenkins explicitly skips empty suites during migration.

The regression command excludes `@known-bug` scenarios; the known-bug command runs only those scenarios. The tag must be paired with the recorded bug ID.

| Directory                | Contents                                                 |
| ------------------------ | -------------------------------------------------------- |
| `src/main/api/`          | Reusable clients calling `cy.request()`                  |
| `src/main/ui/pages/`     | Page Objects that own selectors and browser interactions |
| `src/main/support/`      | Global setup, shared Cypress commands and cleanup        |
| `src/test/api/<module>/` | API features and step definitions                        |
| `src/test/ui/<module>/`  | UI features and step definitions                         |
| `src/test/support/`      | Scenario fixture setup and teardown shared across suites |
| `src/test/fixtures/`     | Reusable test data                                       |

Place each feature beside a TypeScript step file with the same basename, for example `src/test/api/categories/category-management.feature` and `src/test/api/categories/category-management.ts`. The Cucumber preprocessor discovers the matching steps for that feature automatically. Import Given, When and Then from `@badeball/cypress-cucumber-preprocessor`. Tag each scenario with its workbook ID, use clients or Page Objects for interactions, and keep scenario assertions in the steps. Each module owner can add their directory when their first feature is ready.

## Member 1 category tests

See the [Akith's README](README-akith.md) for the database setup and commands to run the Category Management API and UI suites separately.

## Member 5 plant catalog UI tests

See [Charuka's README](README-charuka.md) for the catalog fixture, workbook references, and commands to run Member 5's UI cases separately.

TC-CCD-UI-008 currently detects BUG_018: Basil Pot is shown as in stock even though its API stock status is out of stock. The case should pass after the application bug is fixed.

## Client registration and account management

The client account scenarios are in `src/test/api/clients/client-management.feature` and `src/test/ui/clients/client-management.feature`. They cover the assigned `TC-CRAUM-API-01` through `TC-CRAUM-API-15` and `TC-CRAUM-UI-01` through `TC-CRAUM-UI-15` cases.

The API suite contains the 15 assigned case IDs and reported-bug scenarios tagged with their bug IDs. Bug reproductions are not counted as additional assigned case-sheet coverage. The shared cleanup removes test purchases, plants and categories in dependency order, then deactivates created accounts.
