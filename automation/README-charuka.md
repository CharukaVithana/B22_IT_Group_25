# Charuka's Client Plant Catalog tests

Charuka Vithana is Member 5 (224204H). The [Plant Catalog feature](src/test/ui/plants/plant-catalog.feature) automates `TC-CCD-UI-001` through `TC-CCD-UI-015` for Client navigation, the Plant Catalog, and Plant Details. These IDs match the `New Charuka UI` tab in the group workbook `TestCaseDocument__Group25__v0.1.xlsx`.

The `Charuka API` tab documents `TC-CCD-API-001` through `TC-CCD-API-015`. Those cases can be run manually using the workbook's requests and expected results. There is no matching Cypress API feature in the current checkout.

## Prepare the catalog database

Start the QA Training App JAR with a dedicated MySQL test database containing the catalog fixture below. Use a separate database for Member 1's Category Management suite, which starts with zero categories. The catalog UI feature reads existing plant records and depends on exact pagination totals.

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
| Test Plant 01 through Test Plant 10 | Succulent | 1.00 through 10.00 (examples) | 5 each (example) |

Use exactly **16 plants**, with **14 under Indoor** and **2 under Outdoor**. Keep prices for Basil Pot, Mint Pot, and the ten numbered plants below 12.50 so the price-sort case has the expected top four. Keep plant ID `999999` unused for the missing-details case. Start with an active Client account named `user` because `TC-CCD-UI-002` currently checks that username in the header. If its seeded password was changed, set `CYPRESS_CLIENT_PASSWORD` in the terminal.

## Run the UI feature

From the repository root, open PowerShell and run:

```powershell
Set-Location -LiteralPath '.\automation'
npm ci
$env:CYPRESS_BASE_URL = 'http://localhost:8080'
Invoke-RestMethod "$env:CYPRESS_BASE_URL/api/health"
npx cypress run --spec "src/test/ui/plants/plant-catalog.feature"
```

Set `CYPRESS_BASE_URL` to the port reported by the running JAR. The `--spec` argument selects Charuka's feature only. Cypress loads the Gherkin scenarios through its Cucumber preprocessor.

To rerun one case, select its tag:

```powershell
npx cypress run --spec "src/test/ui/plants/plant-catalog.feature" --env "tags=@TC-CCD-UI-008"
```

Failure screenshots are saved under `cypress/screenshots/plant-catalog.feature/`. The group README records `BUG_018` for `TC-CCD-UI-008`. If that case fails, check that Basil Pot has zero stock in the Admin App, then compare its UI with the public plant response. The expected result is a red **Out of Stock** badge and a disabled **Buy** button.
