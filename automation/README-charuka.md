# Charuka's Client Plant Catalog and Details tests

Student index: `224204H`. Run Cypress with the Cucumber feature for the layer you want to test.

## Test data

You do not need to add any plants by hand. Each feature creates its own categories and plants before it starts and deletes them after it finishes. The code is in `src/test/support/plant-catalog.ts`.

Use a test database with **no other plants**, because the cases check exact totals. If the database has other plants, the run stops and lists their names so you can delete them first.

The tests create these categories:

- **Indoor** → **Ferns**, **Succulent**
- **Outdoor** → **Herbs**

They also create these 16 plants, 14 under Indoor and 2 under Outdoor:

| Plant | Category | Price | Quantity |
| --- | --- | ---: | ---: |
| Aloe Vera | Succulent | 12.50 | 20 |
| Jade Plant | Succulent | 25.00 | 5 |
| Boston Fern | Ferns | 18.75 | 4 |
| Maidenhair Fern | Ferns | 30.00 | 20 |
| Basil Pot | Herbs | 10.00 | 0 |
| Mint Pot | Herbs | 8.00 | 20 |
| Test Plant 7 through Test Plant 16 | Succulent | 1.00 each | 20 each |

The numbered names have no leading zeros, while the workbook lists Test Plant 01 through Test Plant 10.

`TC-CCD-UI-002` registers its own Client account, and the shared cleanup deactivates it after the test. The app cannot delete users, so each run leaves one deactivated account in the database.

`TC-CCD-API-014` uses the shared login helper, which logs in with the Client account that the app creates on its first start. If you changed that account's login, set `CYPRESS_CLIENT_USERNAME` and `CYPRESS_CLIENT_PASSWORD` in the terminal.

Follow the [shared app startup instructions](README.md#start-the-qa-training-app), then open a separate PowerShell terminal at the repository root. Use Node.js 22.

## Run the cases

```powershell
Set-Location -LiteralPath '.\automation'
npm ci
$env:CYPRESS_BASE_URL = 'http://localhost:8080'
Invoke-RestMethod "$env:CYPRESS_BASE_URL/api/health"

# API
npx cypress run --spec "src/test/api/plants/plant-catalog.feature"

# UI
npx cypress run --spec "src/test/ui/plants/plant-catalog.feature"
```

Set `CYPRESS_BASE_URL` to the running app's URL. Run the two commands sequentially when they share a database. To omit tagged defect reproductions from a run, append `--env "TAGS=not @known-bug"`. To run one case, use its workbook tag in `TAGS`.

See the [Jenkins guide](../README.md#run-in-jenkins) for the group pipeline. Use these Cypress commands to run only your features.

`TC-CCD-UI-008` is tagged `@known-bug @BUG_018` and is expected to fail until the app is fixed. BUG_018 records that the UI does not match the public API for Basil Pot, which has zero stock. If the case fails, check that it is for this reason.
