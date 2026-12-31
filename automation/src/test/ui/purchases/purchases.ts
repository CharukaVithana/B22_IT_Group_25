import { Before, Given, Then, When } from "@badeball/cypress-cucumber-preprocessor";
import { BuyPlantPage } from "../../../main/ui/pages/buy-plant.page";
import { PurchaseWorld } from "../../support/purchases";

const buyPlantPage = new BuyPlantPage();
let world: PurchaseWorld;

Before(() => {
  world = new PurchaseWorld();
});

afterEach(() => {
  world?.clean();
});

Given("a signed-in client for purchase UI tests", () => {
  return cy.registerClient().then((registered) =>
    cy.loginToClientApp(registered),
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

When("the client visits Buy Plant directly for nonexistent plant ID {int}", (plantId: number) => {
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
