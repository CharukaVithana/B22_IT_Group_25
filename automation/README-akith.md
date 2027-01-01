# Akith's Admin Category Management tests

Student index: `224027R`. Run Cypress with the Cucumber feature for the layer you want to test.

## Prepare the database

Use a dedicated MySQL test database with zero categories and active seeded Admin and Client accounts. The scenarios create their own fixtures.

Follow the [shared app startup instructions](README.md#start-the-qa-training-app), then open a separate PowerShell terminal at the repository root. Use Node.js 22.

## Run the cases

```powershell
Set-Location -LiteralPath '.\automation'
npm ci
$env:CYPRESS_BASE_URL = 'http://localhost:8080'
Invoke-RestMethod "$env:CYPRESS_BASE_URL/api/health"

# API
npx cypress run --spec "src/test/api/categories/category-management.feature"

# UI
npx cypress run --spec "src/test/ui/categories/category-management.feature"
```

Set `CYPRESS_BASE_URL` to the running app's URL. Run the two commands sequentially when they share a database. To omit tagged defect reproductions from a run, append `--env "TAGS=not @known-bug"`. To run one case, use its workbook tag in `TAGS`.

## Known bugs

The workbook still maps to 15 UI and 15 API cases. The UI feature also has a separate regression for the reported invalid page-size bug.

| Bug tag    | Check                                                                                        |
| ---------- | -------------------------------------------------------------------------------------------- |
| `@BUG_019` | `TC-CAT-UI-001` checks the Admin header spelling after the pagination and responsive checks. |
| `@BUG_001` | `TC-CAT-UI-003` checks that Reset clears the search text and restores defaults.              |
| `@BUG_002` | Opening the list with `size=101` falls back to 10 rows per page under SRS v2.2 §2.4.         |

```powershell
npx cypress run --spec "src/test/ui/categories/category-management.feature" --env "TAGS=@known-bug"
```

See the [Jenkins guide](../README.md#run-in-jenkins) for the group pipeline. Use these Cypress commands to run only your features.
