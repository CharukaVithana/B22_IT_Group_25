# Sachintha's Buy Plant and My Purchases tests

Student index: `224100K`. Run Cypress with the Cucumber feature for the layer you want to test.

## Prepare the database

Use a dedicated MySQL test database with an active seeded Admin account. The scenarios create their own Clients, plants and purchases. Keep plant ID 111234 unused for the missing-plant cases.

Follow the [shared app startup instructions](README.md#start-the-qa-training-app), then open a separate PowerShell terminal at the repository root. Use Node.js 22.

## Run the cases

```powershell
Set-Location -LiteralPath '.\automation'
npm ci
$env:CYPRESS_BASE_URL = 'http://localhost:8080'
Invoke-RestMethod "$env:CYPRESS_BASE_URL/api/health"

# API
npx cypress run --spec "src/test/api/purchases/purchases.feature"

# UI
npx cypress run --spec "src/test/ui/purchases/purchases.feature"
```

Set `CYPRESS_BASE_URL` to the running app's URL. Run the two commands sequentially when they share a database. To omit tagged defect reproductions from a run, append `--env "TAGS=not @known-bug"`. To run one case, use its workbook tag in `TAGS`.

See the [Jenkins guide](../README.md#run-in-jenkins) for the group pipeline. Use these Cypress commands to run only your features.
