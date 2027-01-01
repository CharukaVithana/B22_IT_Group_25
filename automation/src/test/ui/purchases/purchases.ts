import { Before, DataTable, Given, Then, When } from "@badeball/cypress-cucumber-preprocessor";
import { createPurchase, listPurchases, loginClientAccount } from "../../../main/api/purchases.client";
import { formatColomboDateTime } from "../../../main/support/date-format";
import { BuyPlantPage } from "../../../main/ui/pages/buy-plant.page";
import { MyPurchasesPage } from "../../../main/ui/pages/my-purchases.page";
import { PurchaseWorld } from "../../support/purchases";

const buyPlantPage = new BuyPlantPage();
const myPurchasesPage = new MyPurchasesPage();
let world: PurchaseWorld;

Before(() => {
  world = new PurchaseWorld();
});

afterEach(() => {
  world?.clean();
});

Given("a signed-in client for purchase UI tests", () => {
  return cy.registerClient().then((registered) =>
    loginClientAccount(registered.username, registered.password).then((token) => {
      world.client = { username: registered.username, token };
      return cy.loginToClientApp(registered);
    }),
  );
});

Given(
  "a UI purchase test plant {string} priced at {float} with stock {int}",
  (name: string, unitPrice: number, stock: number) => {
    return world.seedPlant(name, unitPrice, stock);
  },
);

When("the client opens Buy Plant from the seeded plant details page", () => {
  expect(world.plant, "Seeded plant must exist").to.not.be.undefined;
  buyPlantPage.openFromPlantDetails(world.plant!.id);
});

When("the client visits Buy Plant directly for the seeded plant", () => {
  expect(world.plant, "Seeded plant must exist").to.not.be.undefined;
  buyPlantPage.visitDirect(world.plant!.id);
});

When("the client visits Buy Plant directly for invalid plant ID {string}", (plantId: string) => {
  buyPlantPage.visitDirect(plantId, true);
});

When("the client enters quantity {string} on Buy Plant", (value: string) => {
  buyPlantPage.enterQuantity(value);
});

When(
  "the client enters quantity {string} on Buy Plant and attempts confirmation",
  (value: string) => {
    buyPlantPage.enterQuantity(value);
    buyPlantPage.submitIfEnabled();
  },
);

When("the client clicks Cancel on Buy Plant", () => {
  buyPlantPage.clickCancel();
});

When("the client clicks Back to Catalog", () => {
  buyPlantPage.clickBackToCatalog();
});

Then(
  "Buy Plant displays the seeded plant name, unit price {string}, stock {string}, quantity {string}, and total {string}",
  (expectedPrice: string, expectedStock: string, expectedQty: string, expectedTotal: string) => {
    return buyPlantPage.readFormSummary().then((summary) => {
      expect(summary.plantName, "plantName").to.equal(world.plant!.name);
      expect(summary.unitPrice, "unitPrice").to.equal(expectedPrice);
      expect(summary.availableStock, "availableStock").to.equal(expectedStock);
      expect(summary.quantity, "quantity").to.equal(expectedQty);
      expect(summary.totalPrice, "totalPrice").to.equal(expectedTotal);
    });
  },
);

Then("Buy Plant shows {string} with a visible Back to Catalog link", (expectedMessage: string) => {
  return buyPlantPage.readNotFoundState().then((state) => {
    expect(state.message, "not-found message").to.equal(expectedMessage);
    expect(state.backToCatalogVisible, "Back to Catalog visible").to.equal(true);
  });
});

Then("the browser navigates to {string}", (expectedPath: string) => {
  return buyPlantPage.currentPathname().then((pathname) => {
    expect(pathname, "pathname").to.equal(expectedPath);
  });
});

Then("Buy Plant total price updates to {string}", (expectedTotal: string) => {
  return buyPlantPage.readFormSummary().then((summary) => {
    expect(summary.totalPrice, "updated totalPrice").to.equal(expectedTotal);
  });
});

Then(
  "Buy Plant displays quantity error {string} and total price {string}",
  (expectedError: string, expectedTotal: string) => {
    return buyPlantPage.readQuantityValidation().then((validation) => {
      expect(validation.errorText, "quantity validation error").to.equal(expectedError);
      expect(validation.totalPrice, "invalid quantity totalPrice").to.equal(expectedTotal);
    });
  },
);

Then("the client remains on the Buy Plant page", () => {
  expect(world.plant, "Seeded plant must exist").to.not.be.undefined;
  return buyPlantPage.currentPathname().then((pathname) => {
    expect(pathname, "still on Buy Plant").to.equal(`/client/plants/${world.plant!.id}/buy`);
  });
});

Then(
  "Buy Plant shows a yellow out-of-stock banner {string} and Confirm Purchase is disabled",
  (expectedText: string) => {
    return buyPlantPage.readOutOfStockState().then((state) => {
      expect(state.bannerVisible, "banner visible").to.equal(true);
      expect(state.isWarningBanner, "yellow warning banner").to.equal(true);
      expect(state.bannerText, "banner text").to.equal(expectedText);
      expect(state.confirmDisabled, "Confirm Purchase disabled").to.equal(true);
    });
  },
);

Then("the browser returns to the seeded plant details page", () => {
  expect(world.plant, "Seeded plant must exist").to.not.be.undefined;
  return buyPlantPage.currentPathname().then((pathname) => {
    expect(pathname, "plant details pathname").to.equal(`/client/plants/${world.plant!.id}`);
  });
});

When(
  "another client purchases {int} units of the seeded plant in a separate session",
  (quantity: number) => {
    expect(world.plant, "Seeded plant must exist").to.not.be.undefined;
    return world.createSecondAuthenticatedClient().then((secondClient) =>
      createPurchase(secondClient.token, { plantId: world.plant!.id, quantity }).then((res) => {
        expect(res.status, "Second client purchase status").to.equal(201);
        world.trackSale(res.body.data?.id);
      }),
    );
  },
);

When("the client attempts confirmation on Buy Plant without refreshing", () => {
  buyPlantPage.submitIfEnabled();
});

When("the client opens My Purchases", () => {
  myPurchasesPage.visit();
});

When("the client clicks Browse plants on My Purchases", () => {
  myPurchasesPage.clickBrowsePlants();
});

Then(
  "Buy Plant remains open with error {string} and refreshed stock {string}",
  (expectedError: string, expectedStock: string) => {
    expect(world.plant, "Seeded plant must exist").to.not.be.undefined;
    return buyPlantPage.currentPathname().then((pathname) => {
      expect(pathname, "still on Buy Plant").to.equal(`/client/plants/${world.plant!.id}/buy`);
      return buyPlantPage.readQuantityValidation().then((validation) => {
        expect(validation.errorText, "stale-stock error").to.equal(expectedError);
        return buyPlantPage.readFormSummary().then((summary) => {
          expect(summary.availableStock, "refreshed stock").to.equal(expectedStock);
        });
      });
    });
  },
);

Then("My Purchases displays success message {string}", (expectedMessage: string) => {
  myPurchasesPage.waitUntilLoaded();
  return myPurchasesPage.readPageAlert().then((alertText) => {
    expect(alertText, "page alert").to.contain(expectedMessage);
  });
});

Then(
  "My Purchases lists the seeded plant with quantity {string}, unit price {string}, and total price {string}",
  (expectedQty: string, expectedUnitPrice: string, expectedTotalPrice: string) => {
    expect(world.plant, "Seeded plant must exist").to.not.be.undefined;
    return myPurchasesPage.readRows().then((rows) => {
      const match = rows.find((row) => row.plantName === world.plant!.name);
      expect(match, `Purchase row for ${world.plant!.name}`).to.not.be.undefined;
      expect(match?.quantity, "row quantity").to.equal(expectedQty);
      expect(match?.unitPrice, "row unitPrice").to.equal(expectedUnitPrice);
      expect(match?.totalPrice, "row totalPrice").to.equal(expectedTotalPrice);
      return listPurchases(world.client.token).then((res) => {
        const created = res.body.data?.content.find((r) => r.plantName === world.plant!.name);
        world.trackSale(created?.id);
      });
    });
  },
);

Then(
  "My Purchases shows empty message {string} and a Browse plants link",
  (expectedMessage: string) => {
    return myPurchasesPage.readEmptyState().then((state) => {
      expect(state.bodyText, "empty history text").to.contain(expectedMessage);
      expect(state.browsePlantsVisible, "Browse plants visible").to.equal(true);
    });
  },
);

Given("the signed-in UI client has purchased the following plants:", (table: DataTable) => {
  for (const row of table.hashes()) {
    const plantName = row.plant;
    const price = Number(row.price);
    const stock = Number(row.stock);
    const quantity = Number(row.quantity);
    world.seedPlant(plantName, price, stock).then((seeded) =>
      createPurchase(world.client.token, { plantId: seeded.id, quantity }).then((res) => {
        expect(res.status, `Seed UI purchase of ${plantName}`).to.equal(201);
        world.trackSale(res.body.data?.id);
      }),
    );
  }
});

Given(
  "the signed-in UI client has purchased {int} units of {string} via API",
  (quantity: number, plantAlias: string) => {
    const plant = world.plants.get(plantAlias);
    expect(plant, `Seeded plant ${plantAlias}`).to.not.be.undefined;
    return createPurchase(world.client.token, { plantId: plant!.id, quantity }).then((res) => {
      expect(res.status, `Seed UI purchase of ${plantAlias}`).to.equal(201);
      world.trackSale(res.body.data?.id);
      world.lastPurchaseUtc = res.body.data?.purchaseDate ?? "";
    });
  },
);

Given(
  "the signed-in UI client has made {int} sequential purchases of {string} with quantities 1 to 11",
  (count: number, plantAlias: string) => {
    const plant = world.plants.get(plantAlias);
    expect(plant, `Seeded plant ${plantAlias}`).to.not.be.undefined;
    for (let qty = 1; qty <= count; qty += 1) {
      createPurchase(world.client.token, { plantId: plant!.id, quantity: qty }).then((res) => {
        expect(res.status, `Seed purchase qty ${qty}`).to.equal(201);
        world.trackSale(res.body.data?.id);
      });
    }
  },
);

When("the client sorts My Purchases by Quantity ascending", () => {
  myPurchasesPage.clickQuantitySort();
});

When("the client goes to the next page on My Purchases", () => {
  myPurchasesPage.clickNextPage();
});

Then(
  "My Purchases shows {string} with quantity {string}, unit price {string}, total price {string}, and Sri Lanka local time",
  (plantAlias: string, expectedQty: string, expectedUnitPrice: string, expectedTotalPrice: string) => {
    const plant = world.plants.get(plantAlias);
    expect(plant, `Seeded plant ${plantAlias}`).to.not.be.undefined;
    expect(world.lastPurchaseUtc, "UTC purchaseDate from API").to.match(/Z$/);
    const expectedColombo = formatColomboDateTime(world.lastPurchaseUtc);

    return myPurchasesPage.readRows().then((rows) => {
      const match = rows.find((row) => row.plantName === plant!.name);
      expect(match, `Row for ${plant!.name}`).to.not.be.undefined;
      expect(match?.quantity, "row quantity").to.equal(expectedQty);
      expect(match?.unitPrice, "row unitPrice").to.equal(expectedUnitPrice);
      expect(match?.totalPrice, "row totalPrice").to.equal(expectedTotalPrice);
      expect(match?.purchaseDate, "Sri Lanka local purchaseDate").to.equal(expectedColombo);
    });
  },
);

Then(
  "My Purchases displays {int} rows ordered by quantity {string} with an ascending sort indicator",
  (expectedCount: number, expectedOrder: string) => {
    const expectedQuantities = expectedOrder.split(", ");
    return myPurchasesPage.readRows().then((rows) => {
      expect(rows.length, "row count").to.equal(expectedCount);
      expect(rows.map((r) => r.quantity), "sorted quantities").to.deep.equal(expectedQuantities);
      return myPurchasesPage.readQuantitySortDirection().then((sortState) => {
        expect(sortState.toLowerCase(), "ascending sort indicator").to.satisfy(
          (value: string) => value.includes("asc") || value.includes("↑"),
        );
      });
    });
  },
);

Then(
  "My Purchases page 1 shows summary {string} and quantities {string}",
  (expectedSummary: string, expectedOrder: string) => {
    const expectedQuantities = expectedOrder.split(", ");
    return myPurchasesPage.readSummary().then((summary) => {
      expect(summary, "page 1 summary").to.equal(expectedSummary);
      return myPurchasesPage.readRows().then((rows) => {
        world.firstPageQuantities = rows.map((r) => r.quantity);
        expect(world.firstPageQuantities, "page 1 quantities").to.deep.equal(expectedQuantities);
      });
    });
  },
);

Then(
  "My Purchases page 2 shows summary {string} and only quantity {string} without duplicates",
  (expectedSummary: string, expectedQty: string) => {
    return myPurchasesPage.readSummary().then((summary) => {
      expect(summary, "page 2 summary").to.equal(expectedSummary);
      return myPurchasesPage.readRows().then((rows) => {
        const page2Quantities = rows.map((r) => r.quantity);
        expect(page2Quantities, "page 2 quantities").to.deep.equal([expectedQty]);
        expect(world.firstPageQuantities, "no duplicate from page 1").to.not.include(expectedQty);
      });
    });
  },
);
