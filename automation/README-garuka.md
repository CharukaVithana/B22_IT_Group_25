# Garuka's Admin Dashboard and Sales tests

Student index: `224172F`. Covers TC-ASD-API-01 to 16 and TC-ASD-UI-01 to 16.

Start the app using the [shared setup](README.md#start-the-qa-training-app). The default `admin` and `user` accounts must be active. Each test creates its own plants and sales and deletes them afterwards.

Run from the `automation` folder:

```powershell
npm ci
npx cypress run --spec "src/test/api/dashboard/*.feature,src/test/api/sales/*.feature"
npx cypress run --spec "src/test/ui/dashboard/*.feature,src/test/ui/sales/*.feature"
```
