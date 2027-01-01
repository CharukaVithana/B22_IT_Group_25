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

## Member guides and Jenkins

See the [member run index](../README.md#run-a-members-tests) for suite-specific fixtures and commands. See [Run in Jenkins](../README.md#run-in-jenkins) for the group build. Prepare each suite's fixture before running it.
