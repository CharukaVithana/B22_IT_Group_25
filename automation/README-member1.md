# Member 1 Category Management tests

These Cypress and Cucumber tests cover Admin Category Management for Member 1 (224027R). The scenario tags match the test-case IDs in the Task 3 workbook.

| Suite | Test cases                                | Feature file                                                                   |
| ----- | ----------------------------------------- | ------------------------------------------------------------------------------ |
| API   | `TC-CAT-API-001` through `TC-CAT-API-015` | [Category Management API](src/test/api/categories/category-management.feature) |
| UI    | `TC-CAT-UI-001` through `TC-CAT-UI-015`   | [Category Management UI](src/test/ui/categories/category-management.feature)   |

## Before running

1. Use Node.js 22. From the repository root, open the automation directory and install the dependencies.

   ```powershell
   Set-Location -LiteralPath '.\automation'
   npm ci
   ```

2. Start `app/qa-training-app.jar` in a separate terminal. Point its datasource at a dedicated MySQL test database that starts with zero categories and has an active Admin and Client account. The UI suite checks the starting category count, and the pagination scenarios generate their own exact totals.
3. In the automation terminal, set the URL to the running app and check that it is ready. Use the same port the JAR reports at startup.

   ```powershell
   $env:CYPRESS_BASE_URL = 'http://localhost:8080'
   Invoke-RestMethod "$env:CYPRESS_BASE_URL/api/health"
   ```

## Run only Member 1's tests

Run these commands from `automation/`. If using the same test database for both suites, run them sequentially.

```powershell
# API only
npx cypress run --spec "src/test/api/categories/category-management.feature"

# UI only
npx cypress run --spec "src/test/ui/categories/category-management.feature"
```

Each command selects one feature, so the UI command excludes Member 5's Plant Catalog suite. Compare Cypress results with the workbook using the scenario IDs above.

If you use custom test accounts, set `CYPRESS_ADMIN_USERNAME`, `CYPRESS_ADMIN_PASSWORD`, `CYPRESS_CLIENT_USERNAME`, and `CYPRESS_CLIENT_PASSWORD` in the automation terminal before running the suites.
