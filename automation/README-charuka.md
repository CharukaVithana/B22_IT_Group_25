# Charuka's Client Plant Catalog and Details tests

Student index: `224204H`. Run Cypress with the Cucumber feature for the layer you want to test.

## Prepare the database

Start the QA Training App JAR with a dedicated MySQL test database containing the catalog fixture below. Use a separate database for Member 1's Category Management suite, which starts with zero categories. Both features read existing plant records and depends on exact pagination totals.

Create these category relationships in the Admin App:

- **Indoor** → **Ferns**, **Succulent**
- **Outdoor** → **Herbs**

Use Charuka's existing fixture if available. If setting it up from scratch, use the values below for the workbook's pagination, filtering, search, price, and stock checks. The example values can vary within the constraints below.

| Plant | Category | Price | Quantity |
| --- | --- | ---: | ---: |
| Aloe Vera | Succulent | 12.50 | 20 |
| Jade Plant | Succulent | 25.00 | 5 |
| Boston Fern | Ferns | 18.75 | 4 |
| Maidenhair Fern | Ferns | 30.00 | 5 (example) |
| Basil Pot | Herbs | 6.00 (example) | 0 |
| Mint Pot | Herbs | 7.00 (example) | 5 (example) |
| Test Plant 7 through Test Plant 16 | Succulent | 1.00 through 10.00 (examples) | 5 each (example) |

Use exactly **16 plants**, with **14 under Indoor** and **2 under Outdoor**. Keep prices for Basil Pot, Mint Pot, and the ten numbered plants below 12.50 so the price-sort case has the expected top four. Keep plant ID `999999` unused for the missing-details case. Start with an active Client account named `user` because `TC-CCD-UI-002` currently checks that username in the header. If its seeded password was changed, set `CYPRESS_CLIENT_PASSWORD` in the terminal.

Use the numbered names without leading zeros. The current API assertions expect these names, while the workbook lists Test Plant 01 through Test Plant 10.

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

If TC-CCD-UI-008 fails, verify Basil Pot has zero stock and compare the public API with the UI. BUG_018 records a mismatch between the two.
